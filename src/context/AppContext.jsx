import React, { createContext, useState, useEffect, useContext, useMemo, useRef } from "react";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  runTransaction,
  limit,
  orderBy,
  query,
  where,
} from "firebase/firestore";
import { signOut, onAuthStateChanged } from "firebase/auth";
import {
  auth,
  db as adminDb,
  impersonationAuth,
} from "../firebase/firebase";
import { seedInitialData } from "../firebase/firestoreHelpers";
import {
  ACTIVE_SHIPMENT_STATUSES,
  ARRIVAL_SCANNABLE_STATUSES,
  DELIVERY_ASSIGNABLE_STATUSES,
  DELIVERY_SHEET_OUTCOME_STATUSES,
  FAILED_DELIVERY_STATUSES,
  PICKUP_WAITING_STATUSES,
  RETURN_SHIPMENT_STATUSES,
  RETURN_SHEET_ASSIGNABLE_STATUSES,
  RETURN_SHEET_FINAL_STATUSES,
  RETURN_SHEET_OUTCOME_STATUSES,
  SHEET_IN_PROGRESS_STATUSES,
  SHIPMENT_STATUS_OPTIONS,
  getShipmentProgress,
  getShipmentStatusProgress,
} from "../lib/constants";
import { buildTrackingBinding, findAliasClash, findShipmentByTrackingId } from "../lib/trackingBind";
import { showAppToast } from "../lib/appToast";

export const AppContext = createContext();
export const useApp = () => useContext(AppContext);

const ADMIN_EMAILS = new Set(["ops@flaxcouriers.com", "admin@flaxcouriers.com"]);
const isAdminEmail = (email) => ADMIN_EMAILS.has(String(email || "").toLowerCase());

// ── Helpers ───────────────────────────────────────────────────────────────────

const getFormattedDate = (dateObj = new Date()) => {
  const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  return `${months[dateObj.getMonth()]} ${String(dateObj.getDate()).padStart(2, "0")}`;
};

const formatRupees = (val) => {
  if (val >= 1000000) return `Rs ${(val / 1000000).toFixed(2)}M`;
  if (val >= 1000) return `Rs ${(val / 1000).toFixed(0)}K`;
  return `Rs ${val.toLocaleString()}`;
};

const formatFullRupees = (val) => {
  return `Rs ${val.toLocaleString()}`;
};

const parseAmount = (value) => Number(String(value || 0).replace(/[^\d.-]/g, "")) || 0;
const isPostedPayment = (payment) =>
  !["pending", "cancelled", "canceled", "void", "reversed", "rejected"]
    .includes(String(payment?.status || "Posted").trim().toLowerCase());

const isIssuedInvoice = (invoice) => {
  const status = String(invoice.status || "").trim().toLowerCase();
  if (["cancelled", "canceled", "void", "voided", "draft"].includes(status)) return false;
  return status === "issued" || Boolean(invoice.issuedAt);
};

const getBillingOwnerFields = (source, customers) => {
  const sourceId = String(source.shipperId || source.customerId || "");
  const sourceAccount = String(source.shipperAccount || source.shipperAccNum || source.accountNumber || "");
  const sourceEmail = String(source.shipperEmail || source.senderEmail || source.customerEmail || source.email || "")
    .trim()
    .toLowerCase();
  const sourceName = String(source.customerName || source.cust || "").trim().toLowerCase();
  const customer = (customers || []).find((item) =>
    (sourceId && item._docId === sourceId) ||
    (sourceAccount && String(item.accNum || "") === sourceAccount) ||
    (sourceEmail && String(item.email || "").toLowerCase() === sourceEmail) ||
    (sourceName && [item.name, item.company].some((name) => String(name || "").trim().toLowerCase() === sourceName))
  );
  const shipperId = sourceId || String(customer?._docId || "");
  const shipperAccount = sourceAccount || String(customer?.accNum || "");
  const shipperEmail = sourceEmail || String(customer?.email || "").trim().toLowerCase();
  if (!shipperId && !shipperAccount && !shipperEmail) return null;
  return {
    shipperId,
    shipperAccount,
    shipperEmail,
    shipperUid: String(source.shipperUid || source.customerUid || customer?.uid || ""),
  };
};

const createInvoiceLedgerEntry = (invoice, invoiceId, customers, includeUnissued = false) => {
  const owner = getBillingOwnerFields(invoice, customers);
  if (!owner) return null;
  const posted = isIssuedInvoice(invoice);
  if (!posted && !includeUnissued) return null;
  return {
    sourceType: "invoice",
    sourceId: invoiceId,
    reference: String(invoice.invoiceNo || invoice.id || invoiceId),
    description: "Issued invoice",
    delta: posted ? parseAmount(invoice.netPayable ?? invoice.netTotal ?? invoice.amount) : 0,
    codAmount: parseAmount(invoice.totalCODAmount ?? invoice.deliveredCOD),
    deliveryCharges: parseAmount(invoice.deliveryCharges ?? invoice.totalDelivery),
    status: posted ? "Posted" : "Voided",
    occurredAt: invoice.issuedAt || invoice.invoiceDate || invoice.date || invoice.createdAt || Date.now(),
    updatedAt: Date.now(),
    ...owner,
  };
};

const createPaymentLedgerEntry = (payment, paymentId, customers) => {
  const owner = getBillingOwnerFields(payment, customers);
  if (!owner) return null;
  const posted = isPostedPayment(payment);
  const amount = Math.abs(parseAmount(payment.amount));
  const direction = payment.direction || "shipper_to_courier";
  return {
    sourceType: "payment",
    sourceId: paymentId,
    reference: String(payment.id || paymentId),
    description: direction === "courier_to_shipper" ? "COD / account payout" : "Payment received",
    amount,
    delta: posted ? (direction === "courier_to_shipper" ? -amount : amount) : 0,
    codAmount: 0,
    deliveryCharges: 0,
    direction,
    paymentMethod: String(payment.paymentMethod || "Bank Transfer"),
    status: posted ? "Posted" : "Voided",
    occurredAt: payment.paymentDate || payment.createdAt || Date.now(),
    updatedAt: Date.now(),
    ...owner,
  };
};

// Shipper customers are the accounts that own shipments (role client/shipper
// or an account number). Receiver-only customers are excluded.
export const isShipperCustomer = (customer) =>
  Boolean(customer) &&
  (customer.role === "client" || customer.role === "shipper" || Boolean(customer.accNum));

const findShipperCustomer = (customers, shipperId) =>
  (customers || []).find(
    (customer) =>
      isShipperCustomer(customer) &&
      String(customer._docId || "") === String(shipperId || "")
  ) || null;

const createInvoiceSettlementPayment = (invoice, customers, payments) => {
  const invoiceValue = parseAmount(invoice.netPayable ?? invoice.netTotal ?? invoice.amount);
  const direction = invoiceValue >= 0 ? "courier_to_shipper" : "shipper_to_courier";
  const invoiceIds = new Set(
    [invoice._docId, invoice.id, invoice.invoiceNo].filter(Boolean).map(String)
  );
  const alreadyAllocated = (payments || []).reduce((total, payment) => {
    if (!isPostedPayment(payment) || (payment.direction || "shipper_to_courier") !== direction) return total;
    return total + (payment.invoiceAllocations || [])
      .filter((allocation) => invoiceIds.has(String(allocation.invoiceId)))
      .reduce((sum, allocation) => sum + Math.abs(parseAmount(allocation.amount)), 0);
  }, 0);
  const amount = Math.max(0, Math.abs(invoiceValue) - alreadyAllocated);
  if (!amount) return null;

  const customer = (customers || []).find((item) =>
    item._docId === (invoice.shipperId || invoice.customerId) ||
    (invoice.shipperAccount && item.accNum === invoice.shipperAccount) ||
    (invoice.accountNumber && item.accNum === invoice.accountNumber)
  );
  const customerId = String(invoice.customerId || invoice.shipperId || customer?._docId || "");
  const createdAt = Date.now();

  return {
    id: `PAY-${Math.floor(1000 + Math.random() * 8999)}`,
    customerId,
    customerName: invoice.customerName || invoice.cust || customer?.name || customer?.company || "Shipper",
    amount,
    paymentMethod: "Bank Transfer",
    paymentDate: new Date().toISOString().split("T")[0],
    reference: `Invoice ${invoice.invoiceNo || invoice.id || invoice._docId} marked paid`,
    invoiceAllocations: [{
      invoiceId: String(invoice._docId || invoice.id || invoice.invoiceNo),
      amount,
    }],
    direction,
    status: "Posted",
    createdAt,
    shipperId: String(invoice.shipperId || invoice.customerId || customer?._docId || ""),
    shipperAccount: String(invoice.shipperAccount || invoice.accountNumber || customer?.accNum || ""),
    shipperEmail: String(invoice.shipperEmail || customer?.email || "").toLowerCase(),
  };
};

// A parcel belongs to a shipper when the shipment's sender account/email/name
// matches the shipper customer record.
const shipmentMatchesShipper = (shipment, shipper) => {
  if (!shipment || !shipper) return false;
  const shipmentAccount = String(shipment.shipperAccNum || "").trim().toLowerCase();
  const shipperAccount = String(shipper.accNum || "").trim().toLowerCase();
  if (shipmentAccount && shipperAccount && shipmentAccount === shipperAccount) return true;

  const shipmentEmail = String(shipment.senderEmail || "").trim().toLowerCase();
  const shipperEmail = String(shipper.email || "").trim().toLowerCase();
  if (shipmentEmail && shipperEmail && shipmentEmail === shipperEmail) return true;

  if (shipmentAccount || shipmentEmail) return false;
  const sender = String(shipment.sender || "").trim().toLowerCase();
  return Boolean(
    sender &&
    [shipper.name, shipper.company]
      .map((name) => String(name || "").trim().toLowerCase())
      .filter(Boolean)
      .includes(sender)
  );
};
const DELIVERY_ATTEMPT_RESULT_STATUSES = new Set([
  ...FAILED_DELIVERY_STATUSES,
  "Delivered",
  "Partial Delivery",
]);

// Helper: syncSheetParcelStatuses is defined below before first use

// Attempt/failure outcomes can recur (Re-attempt → fail → Re-attempt → fail),
// and parcels can be re-dispatched, so each occurrence must be appended as its
// own timestamped timeline entry instead of overwriting the previous one.
// Delivered is a terminal state and should not repeat (use update instead of push).
const REPEATABLE_DELIVERY_TIMELINE_STATUSES = new Set([
  ...FAILED_DELIVERY_STATUSES,
  "Out for Delivery",
  "Delivery in Progress",
]);

const RETURN_SHEET_STATUS_ORDER = {
  "Return Initiated": 0,
  "Return in Transit": 1,
  "Return to Origin (RTO)": 2,
  "Returned to Shipper": 3,
  "Return Delivered": 3,
  Returned: 3,
};

const applyStatusToTimeline = (timeline, status, date, note = "", ts = null) => {
  const tsFields = ts ? { ts } : {};
  // Only stamp events that are still pending — never falsify the timestamp of
  // an event that already happened.
  const stampIfPending = (event) => (event.done ? event : { ...event, d: date, done: true, ...tsFields });
  let events = (Array.isArray(timeline) ? timeline : []).map((event) => {
    if (status === "In Transit" && event.t === "Picked Up") return stampIfPending(event);
    if (status === "Out for Delivery" && event.t !== status && ["Picked Up", "Received at Origin Hub", "Dispatched", "Out for Delivery"].includes(event.t)) return stampIfPending(event);
    // For Delivered, don't stamp existing Delivered entries at all — we'll handle below
    if (status === "Delivered" && event.t === status) return null; // Remove existing Delivered entries
    if (status === "Delivered" && event.t !== "Returned") return stampIfPending(event);
    return event;
  }).filter(Boolean);
  const event = { t: status, d: date, done: true, ...(note ? { note } : {}), ...tsFields };
  if (REPEATABLE_DELIVERY_TIMELINE_STATUSES.has(status)) {
    const last = events[events.length - 1];
    if (last && last.t === status && last.done) return events;
    events.push(event);
    return events;
  }
  // For non-repeatable statuses like Delivered, update existing entry or add one.
  // Since we removed all existing Delivered entries above, just add the new one.
  const index = events.findIndex((item) => item.t === status);
  if (index >= 0) {
    events[index] = { ...events[index], ...event };
  } else {
    events.push(event);
  }
  return events;
};

export function AppProvider({ children }) {
  // ── Firestore Collections State ───────────────────────────────────────────
  const [shipments, setShipments] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [thirdPartyRiders, setThirdPartyRiders] = useState([]);
  const [deliverySheets, setDeliverySheets] = useState([]);
  const [returnSheets, setReturnSheets] = useState([]);
  const [pickups, setPickups] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [invoiceParcels, setInvoiceParcels] = useState([]);
  const [invoiceAttachments, setInvoiceAttachments] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [areas, setAreas] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [activityLogs, setActivityLogs] = useState([]);
  const [settings, setSettings] = useState({
    companyName: "Flax Couriers",
    primaryColor: "#0A2342",
    accentColor: "#F4C430",
    emailNotif: true,
    smsNotif: true,
    whatsappNotif: true,
    webhookUrl: "",
    rates: {
      expressOvernightKarachi: 200,
      expressOvernightOutCity: 350,
      expressDetainKarachi: 150,
      expressDetainOutCity: 220,
      logisticsOverlandKarachi: 120,
      logisticsOverlandOutCity: 180,
      weightPerKgSurcharge: 60,
      codFeePercent: 1.5,
      codFeeMin: 30,
    },
    // Finance settings
    fuelSurchargePercent: 5,
    packagingFee: 10,
    declaredValueFeePercent: 0.5,
    taxRate: 0,
    defaultPaymentTerms: 15,
    // Dashboard configuration
    dashboard: {
      tplCouriers: [
        { id: "self", name: "Self / Own Fleet", logo: null, active: true },
        { id: "tcs", name: "TCS Courier", logo: "/logos/tcs.png", active: true },
        { id: "leopard", name: "Leopard", logo: "/logos/leopard.png", active: true },
        { id: "postex", name: "PostEx", logo: "/logos/postex.png", active: true },
        { id: "trax", name: "Trax Sonic", logo: "/logos/trax.png", active: true },
      ],
      statusConfig: [],
      agingBuckets: [
        { key: "0", label: "0-DAY", minDays: 0, maxDays: 0 },
        { key: "1-2", label: "1-2-DAYS", minDays: 1, maxDays: 2 },
        { key: "3-4", label: "3-4-DAYS", minDays: 3, maxDays: 4 },
        { key: "5-6", label: "5-6-DAYS", minDays: 5, maxDays: 6 },
        { key: "7-8", label: "7-8-DAYS", minDays: 7, maxDays: 8 },
        { key: "9+", label: "9+-DAYS", minDays: 9, maxDays: 999 },
      ],
      finalStatuses: [],
      slaWeights: {
        delivery: 0.6,
        return: 0.25,
        aging: 0.15,
      },
    },
  });
  const [rateCards, setRateCards] = useState([]);
  const [shipmentCharges, setShipmentCharges] = useState([]);
  const [payments, setPayments] = useState([]);
  const [billingLedger, setBillingLedger] = useState([]);
  const [billingRequests, setBillingRequests] = useState([]);
  const [parcelAdviceRequests, setParcelAdviceRequests] = useState([]);
  const [creditNotes, setCreditNotes] = useState([]);
  const [debitNotes, setDebitNotes] = useState([]);
  const [codSettlements, setCodSettlements] = useState([]);
  const [riderSettlements, setRiderSettlements] = useState([]);
  const [profile, setProfile] = useState({
    name: "Operations Admin",
    email: "flaxcouriers@gmail.com",
    phone: "+92 31-1234-8744 · +92 341-790117",
    address: "Office # 431 / C, P.E.C.H.S Block 2, Tariq Road, Karachi",
    photoUrl: "",
  });
  const [baseUserRole, setBaseUserRole] = useState("client");
  const setUserRole = () => {
    const role = isAdminEmail(auth.currentUser?.email) ? "admin" : "client";
    localStorage.setItem("fcs_role", role);
    setBaseUserRole(role);
  };
  const [firestoreError, setFirestoreError] = useState(null);
  const [shipmentsLoading, setShipmentsLoading] = useState(true);
  const shipmentsOwnerKey = useRef("");

  const [adminUser, setAdminUser] = useState(null);
  const [adminAuthReady, setAdminAuthReady] = useState(false);
  const userRole = baseUserRole;
  const currentUser = adminUser;
  const db = adminDb;

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setAdminUser(user);
      setBaseUserRole(user && isAdminEmail(user.email) ? "admin" : "client");
      setAdminAuthReady(true);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    signOut(impersonationAuth).catch((error) => {
      console.error("Could not clear a saved shipper sign-in session:", error);
    });
  }, []);

  // ── Matching Shipper Profile for Logged-In User ────────────────────────────
  const currentShipper = useMemo(() => {
    if (!currentUser?.email) return null;
    const emailLower = currentUser.email.toLowerCase();
    return customers.find(
      (c) => (c.email && c.email.toLowerCase() === emailLower) || (c.accNum && currentUser.email.includes(c.accNum))
    );
  }, [currentUser, customers]);

  // ── Isolated User Shipments Filter (Strict Shipper Isolation) ──────────────
  const userShipments = useMemo(() => {
    if (userRole === "admin") return shipments;

    const userEmail = (currentUser?.email || "").toLowerCase().trim();
    const userAcc = (currentShipper?.accNum || "").trim();
    const userUid = String(currentUser?.uid || "").trim();
    const userShipperId = String(currentShipper?._docId || "").trim();
    const userName = (currentShipper?.name || "").toLowerCase().trim();
    const userCompany = (currentShipper?.company || "").toLowerCase().trim();

    return shipments.filter((s) => {
      const sEmail = (s.senderEmail || "").toLowerCase().trim();
      const sAcc = String(s.shipperAccNum || "").trim();
      const sUid = String(s.shipperUid || s.uid || "").trim();
      const sShipperId = String(s.shipperId || s.customerId || "").trim();
      const sSender = (s.sender || "").toLowerCase().trim();

      if (userEmail && sEmail === userEmail) return true;
      if (userAcc && sAcc === userAcc) return true;
      if (userUid && sUid === userUid) return true;
      if (userShipperId && sShipperId === userShipperId) return true;

      // Do not use a sender-name fallback when the shipment has an explicit
      // owner identifier that belongs to a different account.
      if (sEmail || sAcc || sUid || sShipperId) return false;

      // Legacy shipments without owner identifiers can still match by sender.
      if (sSender) {
        if (userName && (sSender === userName || sSender.includes(userName) || userName.includes(sSender))) {
          return true;
        }
        if (userCompany && (sSender === userCompany || sSender.includes(userCompany) || userCompany.includes(sSender))) {
          return true;
        }
        const emailPrefix = userEmail ? userEmail.split("@")[0] : "";
        if (emailPrefix.length > 2 && (sSender.includes(emailPrefix) || emailPrefix.includes(sSender))) {
          return true;
        }
      }

      // Do NOT fall back to showing other shippers' parcels
      return false;
    });
  }, [shipments, userRole, currentUser, currentShipper]);

  // ── Subscribe to Firestore on mount ────────────────────────────────────────
  useEffect(() => {
    if (!adminAuthReady || !currentUser) return undefined;
    let unsubs = [];
    let cancelled = false;
    const ownerKey = `${userRole}:${currentUser.uid}`;
    if (shipmentsOwnerKey.current !== ownerKey) {
      shipmentsOwnerKey.current = ownerKey;
      setShipments([]);
      setCustomers([]);
    }
    setShipmentsLoading(true);

    const init = async () => {
      const onError = (err) => {
        console.error("Firestore Listener Error:", err);
        setFirestoreError(err.message);
      };

      try {
        setFirestoreError(null);
        if (userRole === "admin") {
          await seedInitialData();
        }
        if (cancelled) return;

        if (userRole !== "admin") {
          setPickups([]);
          setInvoices([]);
          setInvoiceParcels([]);
          setInvoiceAttachments([]);
          setTickets([]);
          setAreas([]);
          setCodSettlements([]);
          setThirdPartyRiders([]);
          setDeliverySheets([]);
          setReturnSheets([]);
          setNotifications([]);
          setActivityLogs([]);
          setRateCards([]);
          setShipmentCharges([]);
          setPayments([]);
          setBillingLedger([]);
          setBillingRequests([]);
          setParcelAdviceRequests([]);
          setCreditNotes([]);
          setDebitNotes([]);
          setRiderSettlements([]);
          setSettings((previous) => ({
            ...previous,
            webhookUrl: "",
            emailNotif: false,
            smsNotif: false,
            whatsappNotif: false,
          }));
          setProfile({
            name: currentUser?.displayName || currentUser?.email || "Shipper",
            email: currentUser?.email || "",
            phone: "",
            address: "",
            photoUrl: "",
          });

          const email = String(currentUser?.email || "").toLowerCase();
          const uid = currentUser?.uid || "";
          const accountNumber = String(currentShipper?.accNum || "");
          const shipperDocId = String(currentShipper?._docId || "");
          const tokenClaims = (await currentUser.getIdTokenResult()).claims;
          if (cancelled) return;
          const hasShipperAccountClaim =
            accountNumber && String(tokenClaims.shipperAccNum || "") === accountNumber;
          const subscribeOwnedCollection = (collectionName, criteria, setter, onInitialSnapshots) => {
            const snapshotsByQuery = new Map();
            const activeCriteria = [];
            const seen = new Set();
            criteria.forEach(({ field, value }) => {
              if (!value) return;
              const key = `${field}:${value}`;
              if (seen.has(key)) return;
              seen.add(key);
              activeCriteria.push({ field, value, key });
            });
            const pendingSnapshots = new Set(activeCriteria.map(({ key }) => key));
            let initialSnapshotsReady = false;
            const markSnapshotReady = (key) => {
              pendingSnapshots.delete(key);
              if (!initialSnapshotsReady && pendingSnapshots.size === 0) {
                initialSnapshotsReady = true;
                onInitialSnapshots?.();
              }
            };
            if (pendingSnapshots.size === 0) markSnapshotReady("");

            const publish = () => {
              const rows = new Map();
              snapshotsByQuery.forEach((snapshotRows) => {
                snapshotRows.forEach((row) => rows.set(row._docId, row));
              });
              setter([...rows.values()]);
            };
            activeCriteria.forEach(({ field, value, key }) => {
              unsubs.push(onSnapshot(
                query(collection(db, collectionName), where(field, "==", value)),
                (snap) => {
                  markSnapshotReady(key);
                  snapshotsByQuery.set(key, snap.docs.map((d) => ({ _docId: d.id, ...d.data() })));
                  publish();
                },
                (error) => {
                  markSnapshotReady(key);
                  onError(error);
                }
              ));
            });
          };

          const ownerCriteria = (emailField, uidField, accountField, idField) => [
            { field: emailField, value: email },
            { field: uidField, value: uid },
            ...(hasShipperAccountClaim ? [{ field: accountField, value: accountNumber }] : []),
            ...(shipperDocId ? [{ field: idField, value: shipperDocId }] : []),
          ];

          subscribeOwnedCollection("shipments", [
            ...ownerCriteria("senderEmail", "shipperUid", "shipperAccNum", "shipperId"),
          ], setShipments, () => setShipmentsLoading(false));
          subscribeOwnedCollection("customers", [
            { field: "email", value: email },
          ], setCustomers);
          subscribeOwnedCollection("pickups", [
            { field: "customerEmail", value: email },
            { field: "customerUid", value: uid },
            ...(hasShipperAccountClaim
              ? [{ field: "customerAccNum", value: accountNumber }]
              : []),
          ], setPickups);
          subscribeOwnedCollection("invoices", [
            ...ownerCriteria("shipperEmail", "shipperUid", "shipperAccount", "shipperId"),
            ...(shipperDocId ? [{ field: "customerId", value: shipperDocId }] : []),
            ...(hasShipperAccountClaim ? [{ field: "accountNumber", value: accountNumber }] : []),
          ], setInvoices);
          subscribeOwnedCollection("billingLedger", [
            ...ownerCriteria("shipperEmail", "shipperUid", "shipperAccount", "shipperId"),
          ], setBillingLedger);
          subscribeOwnedCollection("billingRequests", [
            ...ownerCriteria("shipperEmail", "shipperUid", "shipperAccount", "shipperId"),
          ], setBillingRequests);
          subscribeOwnedCollection("parcelAdviceRequests", [
            ...ownerCriteria("shipperEmail", "shipperUid", "shipperAccount", "shipperId"),
          ], setParcelAdviceRequests);
          subscribeOwnedCollection("shipmentCharges", [
            ...ownerCriteria("shipperEmail", "shipperUid", "shipperAccount", "shipperId"),
          ], setShipmentCharges);
          subscribeOwnedCollection("tickets", [
            { field: "customerEmail", value: email },
            { field: "customerUid", value: uid },
            ...(hasShipperAccountClaim
              ? [{ field: "customerAccNum", value: accountNumber }]
              : []),
          ], setTickets);
          subscribeOwnedCollection("codSettlements", [
            ...ownerCriteria("shipperEmail", "shipperUid", "shipperAccount", "shipperId"),
            ...(shipperDocId ? [{ field: "customerId", value: shipperDocId }] : []),
            ...(hasShipperAccountClaim ? [{ field: "accountNumber", value: accountNumber }] : []),
          ], setCodSettlements);

          unsubs.push(onSnapshot(
            collection(db, "areas"),
            (snap) => setAreas(snap.docs.map((d) => ({ _docId: d.id, ...d.data() }))),
            onError
          ));
          return;
        }

        unsubs.push(
          onSnapshot(
            collection(db, "shipments"),
            (snap) => {
              const docs = snap.docs.map((d) => ({ _docId: d.id, ...d.data() }));
              setShipments(docs);
              setShipmentsLoading(false);
            },
            (error) => {
              setShipmentsLoading(false);
              onError(error);
            }
          )
        );

        unsubs.push(
          onSnapshot(
            collection(db, "customers"),
            (snap) => {
              setCustomers(snap.docs.map((d) => ({ _docId: d.id, ...d.data() })));
            },
            onError
          )
        );

        unsubs.push(
          onSnapshot(
            collection(db, "thirdPartyRiders"),
            (snap) => {
              setThirdPartyRiders(snap.docs.map((d) => ({ _docId: d.id, ...d.data() })));
            },
            onError
          )
        );

        unsubs.push(
          onSnapshot(
            collection(db, "deliverySheets"),
            (snap) => {
              setDeliverySheets(snap.docs.map((d) => ({ _docId: d.id, ...d.data() })));
            },
            onError
          )
        );

        unsubs.push(
          onSnapshot(
            collection(db, "returnSheets"),
            (snap) => {
              setReturnSheets(snap.docs.map((d) => ({ _docId: d.id, ...d.data() })));
            },
            onError
          )
        );

        unsubs.push(
          onSnapshot(
            collection(db, "pickups"),
            (snap) => {
              setPickups(snap.docs.map((d) => ({ _docId: d.id, ...d.data() })));
            },
            onError
          )
        );

        unsubs.push(
          onSnapshot(
            collection(db, "invoices"),
            (snap) => {
              setInvoices(snap.docs.map((d) => ({ _docId: d.id, ...d.data() })));
            },
            onError
          )
        );

        unsubs.push(
          onSnapshot(
            collection(db, "invoiceParcels"),
            (snap) => {
              setInvoiceParcels(snap.docs.map((d) => ({ _docId: d.id, ...d.data() })));
            },
            onError
          )
        );

        unsubs.push(
          onSnapshot(
            collection(db, "invoiceAttachments"),
            (snap) => {
              setInvoiceAttachments(snap.docs.map((d) => ({ _docId: d.id, ...d.data() })));
            },
            onError
          )
        );

        unsubs.push(
          onSnapshot(
            collection(db, "tickets"),
            (snap) => {
              setTickets(snap.docs.map((d) => ({ _docId: d.id, ...d.data() })));
            },
            onError
          )
        );

        unsubs.push(
          onSnapshot(
            collection(db, "areas"),
            (snap) => {
              setAreas(snap.docs.map((d) => ({ _docId: d.id, ...d.data() })));
            },
            () => {} // optional fallback
          )
        );

        unsubs.push(
          onSnapshot(
            collection(db, "notifications"),
            (snap) => {
              const notifs = snap.docs
                .map((d) => ({ _docId: d.id, ...d.data() }))
                .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
                .slice(0, 20);
              setNotifications(notifs);
            },
            onError
          )
        );

        unsubs.push(
          onSnapshot(
            query(collection(db, "activityLogs"), orderBy("createdAt", "desc"), limit(1000)),
            (snap) => {
              setActivityLogs(snap.docs.map((d) => ({ _docId: d.id, ...d.data() })));
            },
            onError
          )
        );

        unsubs.push(
          onSnapshot(
            doc(db, "settings", "global"),
            (d) => {
              if (d.exists()) {
                const data = d.data();
                // Merge dashboard config with defaults if not present
                const mergedDashboard = {
                  ...settings.dashboard,
                  ...(data.dashboard || {}),
                  tplCouriers: data.dashboard?.tplCouriers || settings.dashboard.tplCouriers,
                  statusConfig: data.dashboard?.statusConfig || settings.dashboard.statusConfig,
                  agingBuckets: data.dashboard?.agingBuckets || settings.dashboard.agingBuckets,
                  finalStatuses: data.dashboard?.finalStatuses || settings.dashboard.finalStatuses,
                  slaWeights: data.dashboard?.slaWeights || settings.dashboard.slaWeights,
                };
                setSettings((prev) => ({ ...prev, ...data, dashboard: mergedDashboard }));
              }
            },
            onError
          )
        );

        unsubs.push(
          onSnapshot(
            doc(db, "profile", "admin"),
            (d) => {
              if (d.exists()) setProfile((prev) => ({ ...prev, ...d.data() }));
            },
            onError
          )
        );

        // Finance collections
        unsubs.push(
          onSnapshot(
            collection(db, "rateCards"),
            (snap) => {
              setRateCards(snap.docs.map((d) => ({ _docId: d.id, ...d.data() })));
            },
            onError
          )
        );

        unsubs.push(
          onSnapshot(
            collection(db, "shipmentCharges"),
            (snap) => {
              setShipmentCharges(snap.docs.map((d) => ({ _docId: d.id, ...d.data() })));
            },
            onError
          )
        );

        unsubs.push(
          onSnapshot(
            collection(db, "payments"),
            (snap) => {
              setPayments(snap.docs.map((d) => ({ _docId: d.id, ...d.data() })));
            },
            onError
          )
        );

        unsubs.push(
          onSnapshot(
            collection(db, "billingLedger"),
            (snap) => {
              setBillingLedger(snap.docs.map((d) => ({ _docId: d.id, ...d.data() })));
            },
            onError
          )
        );

        unsubs.push(
          onSnapshot(
            collection(db, "billingRequests"),
            (snap) => {
              setBillingRequests(snap.docs.map((d) => ({ _docId: d.id, ...d.data() })));
            },
            onError
          )
        );

        unsubs.push(
          onSnapshot(
            collection(db, "parcelAdviceRequests"),
            (snap) => {
              setParcelAdviceRequests(snap.docs.map((d) => ({ _docId: d.id, ...d.data() })));
            },
            onError
          )
        );

        unsubs.push(
          onSnapshot(
            collection(db, "creditNotes"),
            (snap) => {
              setCreditNotes(snap.docs.map((d) => ({ _docId: d.id, ...d.data() })));
            },
            onError
          )
        );

        unsubs.push(
          onSnapshot(
            collection(db, "debitNotes"),
            (snap) => {
              setDebitNotes(snap.docs.map((d) => ({ _docId: d.id, ...d.data() })));
            },
            onError
          )
        );

        unsubs.push(
          onSnapshot(
            collection(db, "codSettlements"),
            (snap) => {
              setCodSettlements(snap.docs.map((d) => ({ _docId: d.id, ...d.data() })));
            },
            onError
          )
        );

        unsubs.push(
          onSnapshot(
            collection(db, "riderSettlements"),
            (snap) => {
              setRiderSettlements(snap.docs.map((d) => ({ _docId: d.id, ...d.data() })));
            },
            onError
          )
        );
      } catch (e) {
        console.error("Firestore Init Error:", e);
        if (!cancelled) setShipmentsLoading(false);
      }
    };

    init();
    return () => {
      cancelled = true;
      unsubs.forEach((u) => u && u());
    };
  }, [db, userRole, adminAuthReady, currentUser?.uid, currentUser?.email, currentShipper?._docId, currentShipper?.accNum]);

  useEffect(() => {
    if (userRole === "admin" || !adminAuthReady) return undefined;
    const invoiceIds = [...new Set(invoices.flatMap((invoice) =>
      [invoice._docId, invoice.id].filter(Boolean).map(String)
    ))];
    if (invoiceIds.length === 0) {
      setInvoiceParcels([]);
      setInvoiceAttachments([]);
      return undefined;
    }

    const parcelRows = new Map();
    const attachmentRows = new Map();
    const unsubs = [];
    const publish = () => {
      setInvoiceParcels([...parcelRows.values()].flat());
      setInvoiceAttachments([...attachmentRows.values()].flat());
    };
    invoiceIds.forEach((invoiceId) => {
      unsubs.push(onSnapshot(
        query(collection(db, "invoiceParcels"), where("invoiceId", "==", invoiceId)),
        (snap) => {
          parcelRows.set(invoiceId, snap.docs.map((d) => ({ _docId: d.id, ...d.data() })));
          publish();
        },
        (error) => {
          console.error("Could not load shipper invoice parcels:", error);
          setFirestoreError(error.message);
        }
      ));
      unsubs.push(onSnapshot(
        query(collection(db, "invoiceAttachments"), where("invoiceId", "==", invoiceId)),
        (snap) => {
          attachmentRows.set(invoiceId, snap.docs.map((d) => ({ _docId: d.id, ...d.data() })));
          publish();
        },
        (error) => {
          console.error("Could not load shipper invoice attachments:", error);
          setFirestoreError(error.message);
        }
      ));
    });
    return () => unsubs.forEach((unsubscribe) => unsubscribe());
  }, [db, userRole, adminAuthReady, invoices]);

  // ── Apply CSS variables on settings change ────────────────────────────────
  useEffect(() => {
    if (settings.primaryColor) {
      document.documentElement.style.setProperty("--color-primary", settings.primaryColor);
    }
    if (settings.accentColor) {
      document.documentElement.style.setProperty("--color-accent", settings.accentColor);
    }
  }, [settings]);

  // ── Notifications ─────────────────────────────────────────────────────────
  const addNotification = async (text) => {
    if (userRole !== "admin") return;
    try {
      await addDoc(collection(db, "notifications"), {
        text,
        time: "Just now",
        createdAt: Date.now(),
      });
    } catch (e) {
      console.error("Notification write error:", e);
    }
  };

  const logActivity = async ({
    actionType,
    objectType,
    objectId,
    objectRepr,
    details = {},
    method = "WEB",
    ipAddress = "",
  }) => {
    try {
      const actor =
        userRole === "admin"
          ? currentUser?.displayName || currentUser?.email || "admin"
          : currentShipper?.company || currentShipper?.name || currentUser?.email || "client";
      await addDoc(collection(db, "activityLogs"), {
        createdAt: Date.now(),
        createdAtISO: new Date().toISOString(),
        user: actor,
        userRole,
        ...(userRole === "client" ? {
          customerUid: currentUser?.uid || "",
          customerEmail: currentUser?.email?.toLowerCase() || "",
          customerAccNum: currentShipper?.accNum || "",
        } : {}),
        actionType: String(actionType || "UPDATE").toUpperCase(),
        objectType: String(objectType || "Unknown"),
        objectId: String(objectId ?? ""),
        objectRepr: String(objectRepr ?? objectId ?? ""),
        ipAddress,
        method,
        details: JSON.parse(JSON.stringify(details || {})),
      });
    } catch (e) {
      console.error("Activity log write error:", e);
    }
  };

  // ── 1. SHIPMENTS MUTATIONS ────────────────────────────────────────────────

  const assertAliasesAvailable = (binding, ignoreId = "") => {
    const clash = findAliasClash(shipments, binding, ignoreId);
    if (!clash) return;
    const alias = binding.shopifyTrackingId || binding.orderId || binding.trackingAliases[0];
    throw new Error(`Tracking ID ${alias} is already bound to parcel ${clash.id}.`);
  };

  const generateFlxTrackingId = () => `FLX${Math.floor(10000000 + Math.random() * 89999999)}`;

  const buildUniqueTrackingBinding = (input, existingShipments = shipments) => {
    let binding = buildTrackingBinding(input);
    for (
      let attempt = 0;
      attempt < 100 && findShipmentByTrackingId(existingShipments, binding.id);
      attempt++
    ) {
      binding = buildTrackingBinding({ ...input, id: generateFlxTrackingId() });
    }
    if (findShipmentByTrackingId(existingShipments, binding.id)) {
      throw new Error("Unable to generate a unique FLX tracking ID.");
    }
    return binding;
  };

  const addShipment = async (shipmentData) => {
    const trackingId = shipmentData.id || generateFlxTrackingId();
    const binding = buildUniqueTrackingBinding({ ...shipmentData, id: trackingId });
    assertAliasesAvailable(binding, binding.id);
    const dateStr = getFormattedDate();

    const newShipment = {
      id: binding.id,
      externalRef: binding.externalRef,
      shopifyId: binding.shopifyId,
      shopifyTrackingId: binding.shopifyTrackingId,
      orderId: binding.orderId,
      apiTrackingNo: binding.apiTrackingNo,
      trackingAliases: binding.trackingAliases,
      cust: shipmentData.receiverName,
      city: shipmentData.city,
      status: "Booked",
      statusProgress: 0,
      cod: shipmentData.codAmount > 0 ? `Rs ${Number(shipmentData.codAmount).toLocaleString()}` : "Rs 0",
      deliveryCharges: Number(shipmentData.deliveryCharges) || 0,
      deliveryAttempt: Number(shipmentData.deliveryAttempt) || 0,
      date: dateStr,
      sender: shipmentData.senderName || currentShipper?.name || (userRole === "admin" ? "" : currentUser?.displayName || ""),
      senderEmail: shipmentData.senderEmail || currentShipper?.email || (userRole === "admin" ? "" : currentUser?.email || ""),
      shipperUid: userRole === "admin" ? "" : currentUser?.uid || "",
      shipperId: userRole === "admin" ? "" : currentShipper?._docId || "",
      shipperAccNum: shipmentData.shipperAccNum || currentShipper?.accNum || "",
      senderPhone: shipmentData.senderPhone || currentShipper?.phone || (userRole === "admin" ? "" : ""),
      senderAddress: shipmentData.senderAddress || currentShipper?.address || (userRole === "admin" ? "" : ""),
      receiverPhone: shipmentData.receiverPhone || "",
      receiverAddress: shipmentData.receiverAddress || "",
      weight: parseFloat(shipmentData.weight) || 1.0,
      originCity: shipmentData.originCity || "",
      pieces: parseInt(shipmentData.pieces) || 1,
      parcelType: shipmentData.parcelType || "Parcel",
      serviceType: shipmentData.serviceType || "Standard",
      instructions: shipmentData.instructions || "",
      codStatus: "Pending",
      timeline: [
        { t: "Booked", d: `${dateStr}, ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`, done: true },
        { t: "Picked Up", d: "Pending", done: false },
        { t: "Received at Origin Hub", d: "Pending", done: false },
        { t: "Dispatched", d: "Pending", done: false },
        { t: "Out for Delivery", d: "Pending", done: false },
        { t: "Delivered", d: "Pending", done: false },
      ],
      createdAt: Date.now(),
      createdByUid: currentUser?.uid || "",
    };

    await addDoc(collection(db, "shipments"), newShipment);

    // Calculate and store shipment charges
    try {
      const charges = await calculateShipmentCharges({
        weight: newShipment.weight,
        city: newShipment.city,
        serviceType: newShipment.serviceType,
        codAmount: shipmentData.codAmount || 0,
      });
      await createShipmentCharge(newShipment.id, charges);
    } catch (error) {
      console.error("Charge calculation error:", error);
    }

    await addNotification(`New shipment created: ${binding.id} for ${newShipment.cust}`);
    await logActivity({
      actionType: "CREATE",
      objectType: "Shipment",
      objectId: binding.id,
      objectRepr: binding.id,
      details: { receiver: newShipment.cust, city: newShipment.city, cod: newShipment.cod, shopifyTrackingId: binding.shopifyTrackingId, orderId: binding.orderId },
    });

    // Update customer stats or create new customer
    const existingCustomer = customers.find(
      (c) => c.name.toLowerCase() === newShipment.cust.toLowerCase()
    );
    if (existingCustomer && existingCustomer._docId) {
      const currentCodNum = parseInt(existingCustomer.cod.replace(/[^\d]/g, "")) || 0;
      const newCodNum = parseInt(shipmentData.codAmount) || 0;
      await updateDoc(doc(db, "customers", existingCustomer._docId), {
        orders: (existingCustomer.orders || 0) + 1,
        cod: `Rs ${(currentCodNum + newCodNum).toLocaleString()}`,
        type: existingCustomer.type || "customer", // Preserve existing type
      });
    } else {
      await addDoc(collection(db, "customers"), {
        name: newShipment.cust,
        phone: newShipment.receiverPhone || "03xx-xxxxxxx",
        city: newShipment.city,
        orders: 1,
        cod: newShipment.cod,
        type: "customer", // Mark as receiver customer, not shipper
      });
    }

    return newShipment;
  };

  const addBulkShipments = async (shipmentList) => {
    const dateStr = getFormattedDate();
    const reserved = [];
    for (let index = 0; index < shipmentList.length; index++) {
      const s = shipmentList[index];
      const autoId = generateFlxTrackingId();
      const binding = buildUniqueTrackingBinding({ ...s, id: autoId }, [...shipments, ...reserved]);
      const clash = findAliasClash([...shipments, ...reserved], binding, binding.id);
      if (clash) {
        const alias = binding.shopifyTrackingId || binding.orderId || binding.trackingAliases[0];
        throw new Error(`Tracking ID ${alias} is already bound to parcel ${clash.id}.`);
      }
      const codVal = parseInt(s.codAmount) || 0;
      const newItem = {
        id: binding.id,
        externalRef: binding.externalRef,
        shopifyId: binding.shopifyId,
        shopifyTrackingId: binding.shopifyTrackingId,
        orderId: binding.orderId,
        apiTrackingNo: binding.apiTrackingNo,
        trackingAliases: binding.trackingAliases,
        cust: s.receiverName || "",
        city: s.city || "Karachi",
        status: "Booked",
        statusProgress: 0,
        cod: codVal > 0 ? `Rs ${codVal.toLocaleString()}` : "Rs 0",
        deliveryCharges: Number(s.deliveryCharges) || 0,
        deliveryAttempt: Number(s.deliveryAttempt) || 0,
        date: dateStr,
        sender: s.senderName || currentShipper?.name || "",
        senderEmail: currentUser?.email || s.senderEmail || "",
        shipperUid: userRole === "admin" ? "" : currentUser?.uid || "",
        shipperId: userRole === "admin" ? "" : currentShipper?._docId || "",
        shipperAccNum: currentShipper?.accNum || s.shipperAccNum || "",
        createdByUid: currentUser?.uid || "",
        senderPhone: s.senderPhone || "",
        senderAddress: s.senderAddress || "",
        receiverPhone: s.receiverPhone || "",
        receiverAddress: s.receiverAddress || "",
        receiverArea: s.area || "",
        weight: parseFloat(s.weight) || 1.0,
        pieces: parseInt(s.pieces) || 1,
        parcelType: s.parcelType || "Parcel",
        serviceType: s.serviceType || "Standard",
        instructions: s.instructions || "",
        codStatus: "Pending",
        timeline: [
          { t: "Booked", d: `${dateStr}, Bulk Import`, done: true },
          { t: "Picked Up", d: "Pending", done: false },
          { t: "Received at Origin Hub", d: "Pending", done: false },
          { t: "Dispatched", d: "Pending", done: false },
          { t: "Out for Delivery", d: "Pending", done: false },
          { t: "Delivered", d: "Pending", done: false },
        ],
        createdAt: Date.now() + index,
      };
      reserved.push(newItem);
      await addDoc(collection(db, "shipments"), newItem);
    }
    await addNotification(`Bulk imported ${shipmentList.length} shipments.`);
    await logActivity({
      actionType: "CREATE",
      objectType: "Shipment",
      objectId: "bulk",
      objectRepr: `${shipmentList.length} shipments`,
      details: { count: shipmentList.length, ids: reserved.map((item) => item.id) },
    });
  };

  const updateShipmentDetails = async (shipmentId, updates = {}) => {
    const shipment = shipments.find((item) => item.id === shipmentId);
    if (!shipment || !shipment._docId) {
      throw new Error(`Shipment ${shipmentId} could not be found.`);
    }

    const hasUpdate = (key) => Object.prototype.hasOwnProperty.call(updates, key);
    const binding = buildTrackingBinding({
      id: shipment.id,
      externalRef: hasUpdate("externalRef") ? updates.externalRef : shipment.externalRef,
      shopifyId: hasUpdate("shopifyId") ? updates.shopifyId : shipment.shopifyId,
      shopifyTrackingId: hasUpdate("shopifyTrackingId")
        ? updates.shopifyTrackingId
        : shipment.shopifyTrackingId || shipment.externalRef || shipment.shopifyId,
      shopifyOrderId: hasUpdate("shopifyOrderId") ? updates.shopifyOrderId : shipment.shopifyOrderId,
      shopifyTrackingNumber: hasUpdate("shopifyTrackingNumber")
        ? updates.shopifyTrackingNumber
        : shipment.shopifyTrackingNumber,
      orderId: hasUpdate("orderId") ? updates.orderId : shipment.orderId,
      apiTrackingNo: hasUpdate("apiTrackingNo") ? updates.apiTrackingNo : shipment.apiTrackingNo,
      trackingNumber: hasUpdate("trackingNumber") ? updates.trackingNumber : shipment.trackingNumber,
      trackingNo: hasUpdate("trackingNo") ? updates.trackingNo : shipment.trackingNo,
      consignmentNo: hasUpdate("consignmentNo") ? updates.consignmentNo : shipment.consignmentNo,
      cn: hasUpdate("cn") ? updates.cn : shipment.cn,
      trackingAliases: [
        ...(Array.isArray(shipment.trackingAliases) ? shipment.trackingAliases : []),
        ...(Array.isArray(updates.trackingAliases) ? updates.trackingAliases : []),
      ],
    }, { rewriteMergedId: false });
    assertAliasesAvailable(binding, shipment.id);

    const payload = { ...updates };
    delete payload.id;
    delete payload._docId;
    payload.externalRef = binding.externalRef;
    payload.shopifyId = binding.shopifyId;
    payload.shopifyTrackingId = binding.shopifyTrackingId;
    payload.orderId = binding.orderId;
    payload.apiTrackingNo = binding.apiTrackingNo;
    payload.trackingAliases = binding.trackingAliases;

    await updateDoc(doc(db, "shipments", shipment._docId), payload);
    await addNotification(`Shipment ${shipment.id} details updated`);
    await logActivity({
      actionType: "UPDATE",
      objectType: "Shipment",
      objectId: shipment.id,
      objectRepr: shipment.id,
      details: { fields: Object.keys(payload) },
    });
  };

  // Keep parcel rows on delivery/return sheets in sync when a shipment's
  // status is changed outside the sheet editor (bulk updates, dashboard,
  // admin override). Without this, a sheet parcel can stay "Out for Delivery"
  // forever and block the sheet from being closed even though the parcel was
  // already marked e.g. "Customer Not Available" (re-attempt tomorrow).
  const syncSheetParcelStatuses = async (shipmentIds, newStatus) => {
    const ids = new Set((shipmentIds || []).filter(Boolean));
    if (ids.size === 0) return;
    const now = Date.now();
    const dateTime = new Date(now).toLocaleString();
    const syncCollection = async (sheets, collectionName, allowedStatuses) => {
      if (!allowedStatuses.includes(newStatus)) return;
      const writes = [];
      sheets.forEach((sheet) => {
        if (!sheet._docId || !(sheet.parcels || []).some((parcel) => ids.has(parcel.shipmentId))) return;
        const parcels = sheet.parcels.map((parcel) =>
          ids.has(parcel.shipmentId) ? { ...parcel, status: newStatus } : parcel
        );
        writes.push(updateDoc(doc(db, collectionName, sheet._docId), {
          parcels,
          updatedAt: now,
          history: [
            ...(sheet.history || []),
            { action: `Shipment status → ${newStatus}`, dateTime, status: sheet.status },
          ],
        }));
      });
      await Promise.all(writes);
    };
    await Promise.all([
      syncCollection(deliverySheets, "deliverySheets", DELIVERY_SHEET_OUTCOME_STATUSES),
      syncCollection(returnSheets, "returnSheets", RETURN_SHEET_OUTCOME_STATUSES),
    ]);
  };

  const updateShipmentStatus = async (id, newStatus) => {
    if (userRole !== "admin") {
      throw new Error("Only an admin can update shipment status.");
    }
    const shipment = shipments.find((s) => s.id === id);
    if (!shipment || !shipment._docId) {
      throw new Error(`Shipment ${id} could not be found.`);
    }

    const currentProgress = getShipmentProgress(shipment);
    const newProgress = getShipmentStatusProgress(newStatus);
    if (newProgress !== null && newProgress < currentProgress) {
      throw new Error("Shipment status cannot be moved back to an earlier stage.");
    }

    const nowStr = `${getFormattedDate()}, ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
    const timelineCopy = applyStatusToTimeline(shipment.timeline, newStatus, nowStr, "", Date.now());

    await updateDoc(doc(db, "shipments", shipment._docId), {
      status: newStatus,
      statusProgress: Math.max(currentProgress, newProgress ?? currentProgress),
      timeline: timelineCopy,
      deliveryAttempt: Math.max(0, Number(shipment.deliveryAttempt) || 0) +
        (newStatus !== shipment.status && DELIVERY_ATTEMPT_RESULT_STATUSES.has(newStatus) ? 1 : 0),
    });
    await syncSheetParcelStatuses([id], newStatus);
    await addNotification(`Shipment ${id} status updated to ${newStatus}`);
    await logActivity({
      actionType: "UPDATE",
      objectType: "Shipment",
      objectId: id,
      objectRepr: id,
      details: { status: { old: shipment.status, new: newStatus } },
    });
  };

  const updateShipmentsStatus = async (shipmentIds = [], newStatus) => {
    if (userRole !== "admin") {
      throw new Error("Only an admin can update shipment status.");
    }
    if (!SHIPMENT_STATUS_OPTIONS.includes(newStatus)) {
      throw new Error("Select a valid shipment status.");
    }

    const uniqueIds = [...new Set((shipmentIds || []).filter(Boolean))];
    if (uniqueIds.length === 0) return { updated: 0, skipped: [] };

    const selectedShipments = uniqueIds.map((id) => {
      const shipment =
        shipments.find((item) => item.id === id) ||
        findShipmentByTrackingId(shipments, id);
      if (!shipment || !shipment._docId) {
        throw new Error(`Shipment ${id} could not be found.`);
      }
      return shipment;
    });

    const nowStr = `${getFormattedDate()}, ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
    const timestamp = Date.now();
    const newProgress = getShipmentStatusProgress(newStatus);
    const updates = [];
    const skipped = [];

    selectedShipments.forEach((shipment) => {
      const currentProgress = getShipmentProgress(shipment);
      if (shipment.status === newStatus) {
        skipped.push({ id: shipment.id, reason: "already set" });
        return;
      }
      if (newProgress !== null && newProgress < currentProgress) {
        skipped.push({ id: shipment.id, reason: "already ahead" });
        return;
      }

      const timelineCopy = applyStatusToTimeline(shipment.timeline, newStatus, nowStr, "", timestamp);
      updates.push({
        shipment,
        payload: {
          status: newStatus,
          statusProgress: Math.max(currentProgress, newProgress ?? currentProgress),
          timeline: timelineCopy,
          deliveryAttempt:
            Math.max(0, Number(shipment.deliveryAttempt) || 0) +
            (DELIVERY_ATTEMPT_RESULT_STATUSES.has(newStatus) ? 1 : 0),
        },
      });
    });

    if (updates.length === 0) {
      throw new Error(`No parcels could be moved to ${newStatus}.`);
    }

    for (let index = 0; index < updates.length; index += 400) {
      const chunk = updates.slice(index, index + 400);
      const batch = writeBatch(db);
      chunk.forEach(({ shipment, payload }) => {
        batch.update(doc(db, "shipments", shipment._docId), payload);
      });
      await batch.commit();
    }

    const updatedIds = updates.map(({ shipment }) => shipment.id);
    await syncSheetParcelStatuses(updatedIds, newStatus);
    await addNotification(
      `Updated ${updatedIds.length} parcel${updatedIds.length === 1 ? "" : "s"} to ${newStatus}` +
        (skipped.length ? ` (${skipped.length} skipped)` : "")
    );
    await logActivity({
      actionType: "UPDATE",
      objectType: "Shipment",
      objectId: "bulk",
      objectRepr: `${updatedIds.length} parcels`,
      details: {
        status: newStatus,
        ids: updatedIds,
        skipped,
      },
    });
    return { updated: updatedIds.length, skipped };
  };

  const markShipmentsPickedUp = async (shipmentIds = []) => {
    const uniqueIds = [...new Set(shipmentIds)];
    if (uniqueIds.length === 0) return 0;

    const selectedShipments = uniqueIds.map((id) => {
      const shipment = shipments.find((item) => item.id === id);
      if (!shipment || !shipment._docId) {
        throw new Error(`Shipment ${id} could not be found.`);
      }
      if (!PICKUP_WAITING_STATUSES.includes(shipment.status) || shipment.pickupStatus === "Picked Up") {
        throw new Error(`Shipment ${id} is no longer waiting for pickup.`);
      }
      return shipment;
    });

    const nowStr = `${getFormattedDate()}, ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
    const batch = writeBatch(db);

    selectedShipments.forEach((shipment) => {
      let foundPickupEvent = false;
      const timeline = (shipment.timeline || []).map((event) => {
        if (event.t === "Picked Up") {
          foundPickupEvent = true;
          return { ...event, d: nowStr, done: true };
        }
        return event;
      });

      if (!foundPickupEvent) {
        timeline.push({ t: "Picked Up", d: nowStr, done: true });
      }

      batch.update(doc(db, "shipments", shipment._docId), {
        status: "Picked Up",
        statusProgress: Math.max(getShipmentProgress(shipment), getShipmentStatusProgress("Picked Up")),
        pickupStatus: "Picked Up",
        pickedUpAt: Date.now(),
        timeline,
      });
    });

    await batch.commit();
    await addNotification(`Marked ${selectedShipments.length} parcel${selectedShipments.length === 1 ? "" : "s"} as picked up.`);
    await logActivity({
      actionType: "UPDATE",
      objectType: "Shipment",
      objectId: "bulk",
      objectRepr: `${selectedShipments.length} parcels`,
      details: { status: "Picked Up", ids: selectedShipments.map((item) => item.id) },
    });
    return selectedShipments.length;
  };

  const markShipmentsArrived = async (shipmentIds = []) => {
    const uniqueIds = [...new Set(shipmentIds)];
    if (uniqueIds.length === 0) return 0;

    const selectedShipments = uniqueIds.map((id) => {
      const shipment = shipments.find((item) => item.id === id);
      if (!shipment || !shipment._docId) {
        throw new Error(`Shipment ${id} could not be found.`);
      }
      if (!ARRIVAL_SCANNABLE_STATUSES.includes(shipment.status) || shipment.arrivalStatus === "Arrived at Destination Hub" || shipment.arrivedAt) {
        throw new Error(`Shipment ${id} is not eligible for arrival.`);
      }
      return shipment;
    });

    const nowStr = `${getFormattedDate()}, ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
    const batch = writeBatch(db);

    selectedShipments.forEach((shipment) => {
      let foundArrivalEvent = false;
      const timeline = (shipment.timeline || []).map((event) => {
        if (event.t === "Arrived at Destination Hub") {
          foundArrivalEvent = true;
          return { ...event, d: nowStr, done: true };
        }
        return event;
      });

      if (!foundArrivalEvent) {
        timeline.push({ t: "Arrived at Destination Hub", d: nowStr, done: true });
      }

      batch.update(doc(db, "shipments", shipment._docId), {
        status: "Arrived at Destination Hub",
        statusProgress: Math.max(getShipmentProgress(shipment), getShipmentStatusProgress("Arrived at Destination Hub")),
        arrivalStatus: "Arrived at Destination Hub",
        arrivedAt: Date.now(),
        timeline,
      });
    });

    await batch.commit();
    await addNotification(`Marked ${selectedShipments.length} parcel${selectedShipments.length === 1 ? "" : "s"} as arrived at station.`);
    await logActivity({
      actionType: "UPDATE",
      objectType: "Shipment",
      objectId: "bulk",
      objectRepr: `${selectedShipments.length} parcels`,
      details: { status: "Arrived at Destination Hub", ids: selectedShipments.map((item) => item.id) },
    });
    return selectedShipments.length;
  };

  const deleteShipment = async (id) => {
    const shipment = shipments.find((s) => s.id === id);
    if (!shipment || !shipment._docId) {
      throw new Error(`Shipment ${id} could not be found.`);
    }
    if (userRole !== "admin") {
      const belongsToCurrentShipper = userShipments.some((item) => item.id === id);
      if (!belongsToCurrentShipper) {
        throw new Error("You can only delete your own shipments.");
      }
      if (shipment.status !== "Booked") {
        throw new Error("Only booked shipments can be deleted.");
      }
    }
    await deleteDoc(doc(db, "shipments", shipment._docId));
    await addNotification(`Deleted shipment ${id}`);
    await logActivity({
      actionType: "DELETE",
      objectType: "Shipment",
      objectId: id,
      objectRepr: id,
      details: { receiver: shipment.cust, city: shipment.city },
    });
  };

  const addThirdPartyRider = async (riderData) => {
    if (userRole !== "admin") throw new Error("Only an admin can create third-party riders.");
    const name = String(riderData.name || "").trim();
    const phone = String(riderData.phone || "").trim();
    if (!name || !phone) throw new Error("Rider name and phone are required.");

    const rider = {
      riderCode: `RDR-${Date.now().toString().slice(-6)}${Math.floor(10 + Math.random() * 90)}`,
      name,
      phone,
      cnic: String(riderData.cnic || "").trim(),
      vehicleType: String(riderData.vehicleType || "").trim(),
      vehicleNumber: String(riderData.vehicleNumber || "").trim(),
      branch: String(riderData.branch || "").trim(),
      active: riderData.active !== false,
      createdAt: Date.now(),
    };
    const riderRef = await addDoc(collection(db, "thirdPartyRiders"), rider);
    const createdRider = { ...rider, _docId: riderRef.id };
    setThirdPartyRiders((current) => [createdRider, ...current.filter((item) => item._docId !== riderRef.id)]);
    await addNotification(`Third-party rider created: ${rider.name}`);
    await logActivity({
      actionType: "CREATE",
      objectType: "ThirdPartyRider",
      objectId: rider.riderCode,
      objectRepr: rider.name,
      details: { phone: rider.phone, branch: rider.branch, vehicle: rider.vehicleNumber },
    });
    return createdRider;
  };

  const updateThirdPartyRider = async (docId, updates) => {
    if (userRole !== "admin") throw new Error("Only an admin can update third-party riders.");
    if (!docId) throw new Error("Rider record could not be found.");
    const riderUpdates = {
      name: String(updates.name || "").trim(),
      phone: String(updates.phone || "").trim(),
      cnic: String(updates.cnic || "").trim(),
      vehicleType: String(updates.vehicleType || "").trim(),
      vehicleNumber: String(updates.vehicleNumber || "").trim(),
      branch: String(updates.branch || "").trim(),
      active: updates.active !== false,
      updatedAt: Date.now(),
    };
    if (!riderUpdates.name || !riderUpdates.phone) {
      throw new Error("Rider name and phone are required.");
    }
    await updateDoc(doc(db, "thirdPartyRiders", docId), riderUpdates);
    await addNotification(`Third-party rider updated: ${riderUpdates.name}`);
    await logActivity({
      actionType: "UPDATE",
      objectType: "ThirdPartyRider",
      objectId: docId,
      objectRepr: riderUpdates.name,
      details: { fields: Object.keys(riderUpdates) },
    });
  };

  const createDeliverySheet = async (sheetData) => {
    if (userRole !== "admin") throw new Error("Only an admin can create delivery sheets.");
    const rider = thirdPartyRiders.find(
      (item) => item._docId === sheetData.riderId && item.active !== false
    );
    if (!rider) throw new Error("Select an active third-party rider.");

    const requestedIds = [...new Set((sheetData.parcels || []).map((parcel) => parcel.shipmentId))];
    if (requestedIds.length === 0) throw new Error("Add at least one parcel to the delivery sheet.");

    const assignedIds = new Set(
      deliverySheets
        .filter((sheet) => sheet.status === "Open")
        .flatMap((sheet) => (sheet.parcels || []).map((parcel) => parcel.shipmentId))
    );
    const sheetShipments = requestedIds.map((shipmentId) => {
      const shipment = shipments.find((item) => item.id === shipmentId);
      if (!shipment || !shipment._docId) throw new Error(`Parcel ${shipmentId} could not be found.`);
      if (!DELIVERY_ASSIGNABLE_STATUSES.includes(shipment.status)) {
        throw new Error(`Parcel ${shipmentId} is not ready for delivery assignment.`);
      }
      if (assignedIds.has(shipmentId)) throw new Error(`Parcel ${shipmentId} is already on an open delivery sheet.`);
      return shipment;
    });

    const proposedParcels = new Map((sheetData.parcels || []).map((parcel) => [parcel.shipmentId, parcel]));
    const now = Date.now();
    const dateTime = new Date(now).toLocaleString();
    const sheetId = sheetData.id || `DS-${Date.now().toString().slice(-8)}-${Math.floor(100 + Math.random() * 900)}`;
    const parcels = sheetShipments.map((shipment) => {
      const proposed = proposedParcels.get(shipment.id) || {};
      const parcelStatus = proposed.status || "Out for Delivery";
      if (!DELIVERY_SHEET_OUTCOME_STATUSES.includes(parcelStatus)) {
        throw new Error(`Status ${parcelStatus} is not valid for delivery sheet parcels.`);
      }
      const currentProgress = getShipmentProgress(shipment);
      const nextProgress = getShipmentStatusProgress(parcelStatus);
      // Re-attempts must be allowed: getShipmentProgress can stay high from a
      // previous attempt's timeline/statusProgress even after the status was
      // moved back. Only block parcels whose CURRENT status is final.
      const FINAL_SHIPMENT_STATUSES = new Set([
        "Delivered", "Return Delivered", "Returned to Shipper", "Returned",
        "Self-Picked Up", "Exchange Delivered", "Shipment Closed", "Cancelled",
      ]);
      if (
        nextProgress !== null &&
        nextProgress < currentProgress &&
        FINAL_SHIPMENT_STATUSES.has(shipment.status)
      ) {
        throw new Error(`Parcel ${shipment.id} cannot be moved back to an earlier status.`);
      }
      return {
        shipmentId: shipment.id,
        trackingId: shipment.id,
        shopifyTrackingId:
          shipment.shopifyTrackingId ||
          shipment.externalRef ||
          shipment.shopifyId ||
          shipment.apiTrackingNo ||
          "",
        cust: shipment.cust || "Consignee",
        receiverPhone: shipment.receiverPhone || "",
        receiverAddress: shipment.receiverAddress || "",
        city: shipment.city || "",
        shipper: shipment.sender || "",
        shipperPhone: String(proposed.shipperPhone || shipment.senderPhone || ""),
        codAmount: parseAmount(shipment.cod),
        deliveryCharges: parseAmount(proposed.deliveryCharges || shipment.deliveryCharges || shipment.deliveryCharge),
        shipmentDate: String(proposed.shipmentDate || shipment.date || ""),
        deliveryAttempt: Math.max(Number(shipment.deliveryAttempt) || 0, Number(proposed.deliveryAttempt) || 0),
        weight: Number(shipment.weight) || 0,
        pieces: Number(shipment.pieces) || 1,
        status: parcelStatus,
        paymentStatus: proposed.paymentStatus || "Unpaid",
        receivedAmount: Number(proposed.receivedAmount) || 0,
        reason: String(proposed.reason || ""),
        proofUrl: String(proposed.proofUrl || ""),
      };
    });

    const sheet = {
      id: sheetId,
      riderId: rider._docId,
      riderName: rider.name,
      riderPhone: rider.phone,
      branch: String(sheetData.branch || rider.branch || ""),
      origin: String(sheetData.origin || ""),
      area: String(sheetData.area || ""),
      date: String(sheetData.date || new Date().toISOString().slice(0, 10)),
      time: String(sheetData.time || "00:00"),
      status: "Open",
      parcels,
      totalParcels: parcels.length,
      totalCOD: parcels.reduce((sum, parcel) => sum + parcel.codAmount, 0),
      totalFuelCharges: Number(sheetData.totalFuelCharges) || 0,
      totalReceivedAmount: Number(sheetData.totalReceivedAmount) || 0,
      createdBy: currentUser?.displayName || currentUser?.email || "Admin",
      createdByUid: currentUser?.uid || "",
      history: [{ action: "Delivery sheet created", dateTime, status: "Open" }],
      createdAt: now,
      updatedAt: now,
    };

    const sheetRef = doc(collection(db, "deliverySheets"));
    const batch = writeBatch(db);
    batch.set(sheetRef, sheet);
    const parcelsByShipmentId = new Map(parcels.map((parcel) => [parcel.shipmentId, parcel]));
    sheetShipments.forEach((shipment) => {
      const parcel = parcelsByShipmentId.get(shipment.id);
      batch.update(doc(db, "shipments", shipment._docId), {
        status: parcel.status,
        statusProgress: Math.max(
          getShipmentProgress(shipment),
          getShipmentStatusProgress(parcel.status) ?? getShipmentProgress(shipment)
        ),
        deliverySheetId: sheetId,
        deliveryAttempt: Number(parcel.deliveryAttempt) || 0,
        timeline: applyStatusToTimeline(shipment.timeline, parcel.status, dateTime, parcel.reason, now),
      });
    });
    await batch.commit();
    const createdSheet = { ...sheet, _docId: sheetRef.id };
    setDeliverySheets((current) => [createdSheet, ...current.filter((item) => item._docId !== sheetRef.id)]);
    await addNotification(`Delivery sheet ${sheetId} opened for ${rider.name}.`);
    await logActivity({
      actionType: "CREATE",
      objectType: "DeliverySheet",
      objectId: sheetId,
      objectRepr: sheetId,
      details: { rider: rider.name, parcels: parcels.length, totalCOD: sheet.totalCOD },
    });
    return createdSheet;
  };

  const updateDeliverySheet = async (sheetDocId, updates) => {
    if (userRole !== "admin") throw new Error("Only an admin can update delivery sheets.");
    const sheet = deliverySheets.find((item) => item._docId === sheetDocId);
    if (!sheet) throw new Error("Delivery sheet could not be found.");
    if (sheet.status === "Close") {
      throw new Error("Closed delivery sheets are read-only and cannot be reopened or edited.");
    }

    const nextStatus = updates.status || sheet.status;
    if (!["Open", "Close"].includes(nextStatus)) throw new Error("Choose Open or Close for the sheet status.");

    const parcels = (updates.parcels || sheet.parcels || []).map((parcel) => {
      const next = { ...parcel };
      const shipment = shipments.find((item) => item.id === parcel.shipmentId);
      // Adopt the live shipment outcome when the sheet parcel is still marked
      // in-progress, empty, or invalid — covers sheets saved before parcel sync
      // existed, and any status changed through a path that doesn't touch the
      // sheet. Outcomes like "Customer Not Available" / "Re-attempt" mean the
      // parcel comes back tomorrow, so they must never block closing the sheet.
      const shipmentHasOutcome =
        shipment &&
        DELIVERY_SHEET_OUTCOME_STATUSES.includes(shipment.status) &&
        !SHEET_IN_PROGRESS_STATUSES.includes(shipment.status);
      const parcelNeedsOutcome =
        !next.status ||
        !DELIVERY_SHEET_OUTCOME_STATUSES.includes(next.status) ||
        SHEET_IN_PROGRESS_STATUSES.includes(next.status);
      if (shipmentHasOutcome && parcelNeedsOutcome) {
        console.log(`[Sheet close] Reconciling parcel ${parcel.shipmentId}: "${next.status}" → "${shipment.status}"`);
        next.status = shipment.status;
      }
      return next;
    });
    const parcelIds = parcels.map((parcel) => parcel.shipmentId);
    if (new Set(parcelIds).size !== parcelIds.length) throw new Error("A parcel can appear only once on a delivery sheet.");
    if (parcels.length === 0) throw new Error("A delivery sheet must contain at least one parcel.");
    const inProgress = parcels.filter((parcel) => SHEET_IN_PROGRESS_STATUSES.includes(parcel.status));
    if (nextStatus === "Close" && inProgress.length > 0) {
      console.error("[Sheet close] Blocked by in-progress parcels:", inProgress.map((p) => ({ id: p.shipmentId, status: p.status })));
      throw new Error(`Update every in-progress parcel before closing this delivery sheet. Found ${inProgress.length} in-progress: ${inProgress.map((p) => p.status).join(", ")}`);
    }

    const otherOpenAssignments = new Set(
      deliverySheets
        .filter((item) => item._docId !== sheetDocId && item.status === "Open")
        .flatMap((item) => (item.parcels || []).map((parcel) => parcel.shipmentId))
    );
    if (nextStatus === "Open" && parcelIds.some((id) => otherOpenAssignments.has(id))) {
      throw new Error("A parcel cannot be assigned to more than one open delivery sheet.");
    }

    const shipmentUpdates = parcels.map((parcel) => {
      const shipment = shipments.find((item) => item.id === parcel.shipmentId);
      if (!shipment || !shipment._docId) throw new Error(`Parcel ${parcel.shipmentId} could not be found.`);
      if (!DELIVERY_SHEET_OUTCOME_STATUSES.includes(parcel.status)) {
        throw new Error(`Status ${parcel.status} is not valid for delivery sheet parcels.`);
      }
      const nextProgress = getShipmentStatusProgress(parcel.status);
      const currentProgress = getShipmentProgress(shipment);
      const bothDeliveryOutcomes =
        DELIVERY_SHEET_OUTCOME_STATUSES.includes(parcel.status) &&
        DELIVERY_SHEET_OUTCOME_STATUSES.includes(shipment.status);
      if (nextProgress !== null && nextProgress < currentProgress && !bothDeliveryOutcomes) {
        throw new Error(`Parcel ${parcel.shipmentId} cannot be moved back to an earlier status.`);
      }
      const deliveryAttempt = Math.max(Number(parcel.deliveryAttempt) || 0, Number(shipment.deliveryAttempt) || 0) +
        (SHEET_IN_PROGRESS_STATUSES.includes(shipment.status) &&
          DELIVERY_ATTEMPT_RESULT_STATUSES.has(parcel.status) ? 1 : 0);
      return {
        parcel: { ...parcel, deliveryAttempt },
        shipment,
        nextProgress,
        currentProgress,
        deliveryAttempt,
        statusChanged: parcel.status !== shipment.status,
      };
    });

    const now = Date.now();
    const dateTime = new Date(now).toLocaleString();
    const statusChanged = nextStatus !== sheet.status;
    const historyEntry = {
      action: statusChanged
        ? `Delivery sheet ${nextStatus === "Close" ? "closed" : "reopened"}`
        : "Delivery sheet updated",
      dateTime,
      status: nextStatus,
    };
    const savedParcels = parcels.map((parcel) => ({ ...parcel }));
    const updatedSheet = {
      ...sheet,
      ...updates,
      parcels: savedParcels,
      status: nextStatus,
      totalParcels: savedParcels.length,
      totalCOD: savedParcels.reduce((sum, parcel) => sum + (Number(parcel.codAmount) || 0), 0),
      history: [...(sheet.history || []), historyEntry],
      updatedAt: now,
      ...(nextStatus === "Close" ? { closedAt: now } : { closedAt: null }),
    };
    delete updatedSheet._docId;

    const batch = writeBatch(db);
    batch.update(doc(db, "deliverySheets", sheetDocId), updatedSheet);
    shipmentUpdates.forEach(({ parcel, shipment, nextProgress, currentProgress, deliveryAttempt, statusChanged }) => {
      batch.update(doc(db, "shipments", shipment._docId), {
        status: parcel.status,
        statusProgress: Math.max(currentProgress, nextProgress ?? currentProgress),
        deliverySheetId: nextStatus === "Open" || parcel.status === "Delivered" ? sheet.id : null,
        deliveryAttempt,
        ...(statusChanged
          ? { timeline: applyStatusToTimeline(shipment.timeline, parcel.status, dateTime, parcel.reason, now) }
          : {}),
      });
    });
    await batch.commit();
    await addNotification(`Delivery sheet ${sheet.id} ${nextStatus === "Close" ? "closed" : "saved"}.`);
    await logActivity({
      actionType: "UPDATE",
      objectType: "DeliverySheet",
      objectId: sheet.id,
      objectRepr: sheet.id,
      details: { status: nextStatus, parcels: savedParcels.length },
    });
  };

  const createReturnSheet = async (sheetData) => {
    if (userRole !== "admin") throw new Error("Only an admin can create return sheets.");

    // Return sheets are assigned to a shipper (customer account). Legacy sheets
    // may still carry a third-party rider id — accept those for compatibility.
    const shipper = findShipperCustomer(customers, sheetData.shipperId);
    const legacyRider = shipper
      ? null
      : thirdPartyRiders.find(
          (item) => item._docId === (sheetData.shipperId || sheetData.riderId) && item.active !== false
        );
    if (!shipper && !legacyRider) {
      throw new Error("Select a valid shipper for this return sheet.");
    }
    const assigneeIsShipper = Boolean(shipper);

    const requestedIds = [...new Set((sheetData.parcels || []).map((parcel) => parcel.shipmentId))];
    if (requestedIds.length === 0) throw new Error("Add at least one parcel to the return sheet.");

    const assignedIds = new Set([
      ...deliverySheets
        .filter((sheet) => sheet.status === "Open")
        .flatMap((sheet) => (sheet.parcels || []).map((parcel) => parcel.shipmentId)),
      ...returnSheets
        .filter((sheet) => sheet.status === "Open")
        .flatMap((sheet) => (sheet.parcels || []).map((parcel) => parcel.shipmentId)),
    ]);

    const sheetShipments = requestedIds.map((shipmentId) => {
      const shipment = shipments.find((item) => item.id === shipmentId);
      if (!shipment || !shipment._docId) throw new Error(`Parcel ${shipmentId} could not be found.`);
      if (!RETURN_SHEET_ASSIGNABLE_STATUSES.includes(shipment.status)) {
        throw new Error(`Parcel ${shipmentId} is not eligible for return (${shipment.status}).`);
      }
      if (assignedIds.has(shipmentId)) throw new Error(`Parcel ${shipmentId} is already assigned to an open sheet.`);
      if (assigneeIsShipper && !shipmentMatchesShipper(shipment, shipper)) {
        throw new Error(
          `Parcel ${shipmentId} does not belong to ${shipper.company || shipper.name || "the selected shipper"}.`
        );
      }
      return shipment;
    });

    const proposedParcels = new Map((sheetData.parcels || []).map((parcel) => [parcel.shipmentId, parcel]));
    const now = Date.now();
    const dateTime = new Date(now).toLocaleString();
    const sheetId = sheetData.id || `RS-${Date.now().toString().slice(-8)}-${Math.floor(100 + Math.random() * 900)}`;
    const parcels = sheetShipments.map((shipment) => {
      const proposed = proposedParcels.get(shipment.id) || {};
      const parcelStatus = proposed.status || "Return Initiated";
      if (!RETURN_SHEET_OUTCOME_STATUSES.includes(parcelStatus)) {
        throw new Error(`Status ${parcelStatus} is not valid for return sheet parcels.`);
      }
      const currentProgress = getShipmentProgress(shipment);
      const nextProgress = getShipmentStatusProgress(parcelStatus);
      const shipmentOrder = RETURN_SHEET_STATUS_ORDER[shipment.status];
      const parcelOrder = RETURN_SHEET_STATUS_ORDER[parcelStatus];
      if (nextProgress !== null && nextProgress < currentProgress) {
        throw new Error(`Parcel ${shipment.id} cannot be moved back to an earlier status.`);
      }
      if (shipmentOrder !== undefined && parcelOrder !== undefined && parcelOrder < shipmentOrder) {
        throw new Error(`Parcel ${shipment.id} cannot be moved back in the return flow.`);
      }
      return {
        shipmentId: shipment.id,
        trackingId: shipment.id,
        shopifyTrackingId:
          shipment.shopifyTrackingId ||
          shipment.externalRef ||
          shipment.shopifyId ||
          shipment.apiTrackingNo ||
          "",
        cust: shipment.cust || "Consignee",
        receiverPhone: shipment.receiverPhone || "",
        receiverAddress: shipment.receiverAddress || "",
        city: shipment.city || "",
        shipper: shipment.sender || "",
        shipperPhone: shipment.senderPhone || "",
        senderAddress: shipment.senderAddress || shipment.returnAddress || "",
        codAmount: parseAmount(shipment.cod),
        deliveryCharges: parseAmount(shipment.deliveryCharges || shipment.deliveryCharge),
        shipmentDate: String(shipment.date || ""),
        weight: Number(shipment.weight) || 0,
        pieces: Number(shipment.pieces) || 1,
        status: parcelStatus,
        reason: String(proposed.reason || shipment.returnReason || ""),
        proofUrl: String(proposed.proofUrl || ""),
      };
    });

    const sheet = {
      id: sheetId,
      shipperId: assigneeIsShipper ? String(shipper._docId || "") : "",
      shipperName: assigneeIsShipper ? String(shipper.company || shipper.name || "") : "",
      shipperPhone: assigneeIsShipper ? String(shipper.phone || "") : "",
      riderId: assigneeIsShipper ? "" : legacyRider._docId,
      riderName: assigneeIsShipper ? "" : legacyRider.name,
      riderPhone: assigneeIsShipper ? "" : legacyRider.phone,
      branch: String(sheetData.branch || (assigneeIsShipper ? shipper.branch : legacyRider.branch) || ""),
      origin: String(sheetData.origin || ""),
      area: String(sheetData.area || ""),
      date: String(sheetData.date || new Date().toISOString().slice(0, 10)),
      time: String(sheetData.time || "00:00"),
      status: "Open",
      parcels,
      totalParcels: parcels.length,
      totalCOD: parcels.reduce((sum, parcel) => sum + parcel.codAmount, 0),
      createdBy: currentUser?.displayName || currentUser?.email || "Admin",
      createdByUid: currentUser?.uid || "",
      history: [{ action: "Return sheet created", dateTime, status: "Open" }],
      createdAt: now,
      updatedAt: now,
    };

    const sheetRef = doc(collection(db, "returnSheets"));
    const batch = writeBatch(db);
    batch.set(sheetRef, sheet);
    const parcelsByShipmentId = new Map(parcels.map((parcel) => [parcel.shipmentId, parcel]));
    sheetShipments.forEach((shipment) => {
      const parcel = parcelsByShipmentId.get(shipment.id);
      batch.update(doc(db, "shipments", shipment._docId), {
        status: parcel.status,
        statusProgress: Math.max(
          getShipmentProgress(shipment),
          getShipmentStatusProgress(parcel.status) ?? getShipmentProgress(shipment)
        ),
        returnSheetId: sheetId,
        timeline: applyStatusToTimeline(shipment.timeline, parcel.status, dateTime, parcel.reason, now),
      });
    });
    await batch.commit();
    const createdSheet = { ...sheet, _docId: sheetRef.id };
    setReturnSheets((current) => [createdSheet, ...current.filter((item) => item._docId !== sheetRef.id)]);
    await addNotification(`Return sheet ${sheetId} opened for ${assigneeIsShipper ? (shipper.company || shipper.name) : legacyRider.name}.`);
    await logActivity({
      actionType: "CREATE",
      objectType: "ReturnSheet",
      objectId: sheetId,
      objectRepr: sheetId,
      details: { assignee: assigneeIsShipper ? (shipper.company || shipper.name) : legacyRider.name, parcels: parcels.length, totalCOD: sheet.totalCOD },
    });
    return createdSheet;
  };

  const updateReturnSheet = async (sheetDocId, updates) => {
    if (userRole !== "admin") throw new Error("Only an admin can update return sheets.");
    const sheet = returnSheets.find((item) => item._docId === sheetDocId);
    if (!sheet) throw new Error("Return sheet could not be found.");
    if (sheet.status === "Close") {
      throw new Error("Closed return sheets are read-only and cannot be reopened or edited.");
    }

    const nextStatus = updates.status || sheet.status;
    if (!["Open", "Close"].includes(nextStatus)) throw new Error("Choose Open or Close for the sheet status.");

    const parcels = (updates.parcels || sheet.parcels || []).map((parcel) => ({ ...parcel }));
    const parcelIds = parcels.map((parcel) => parcel.shipmentId);
    if (new Set(parcelIds).size !== parcelIds.length) throw new Error("A parcel can appear only once on a return sheet.");
    if (parcels.length === 0) throw new Error("A return sheet must contain at least one parcel.");
    if (nextStatus === "Close" && parcels.some((parcel) => !RETURN_SHEET_FINAL_STATUSES.includes(parcel.status))) {
      throw new Error("Every return parcel must reach Returned to Shipper, Return Delivered, or Returned before closing this sheet.");
    }

    const otherOpenAssignments = new Set([
      ...deliverySheets
        .filter((item) => item.status === "Open")
        .flatMap((item) => (item.parcels || []).map((parcel) => parcel.shipmentId)),
      ...returnSheets
        .filter((item) => item._docId !== sheetDocId && item.status === "Open")
        .flatMap((item) => (item.parcels || []).map((parcel) => parcel.shipmentId)),
    ]);
    if (nextStatus === "Open" && parcelIds.some((id) => otherOpenAssignments.has(id))) {
      throw new Error("A parcel cannot be assigned to more than one open sheet.");
    }

    const shipmentUpdates = parcels.map((parcel) => {
      const shipment = shipments.find((item) => item.id === parcel.shipmentId);
      if (!shipment || !shipment._docId) throw new Error(`Parcel ${parcel.shipmentId} could not be found.`);
      if (
        !RETURN_SHEET_OUTCOME_STATUSES.includes(shipment.status) &&
        !RETURN_SHEET_ASSIGNABLE_STATUSES.includes(shipment.status)
      ) {
        throw new Error(`Parcel ${parcel.shipmentId} is not eligible for return (${shipment.status}).`);
      }
      if (!RETURN_SHEET_OUTCOME_STATUSES.includes(parcel.status)) {
        throw new Error(`Status ${parcel.status} is not valid for return sheet parcels.`);
      }
      const nextProgress = getShipmentStatusProgress(parcel.status);
      const currentProgress = getShipmentProgress(shipment);
      const bothReturnOutcomes =
        RETURN_SHEET_OUTCOME_STATUSES.includes(parcel.status) &&
        RETURN_SHEET_OUTCOME_STATUSES.includes(shipment.status);
      if (nextProgress !== null && nextProgress < currentProgress && !bothReturnOutcomes) {
        throw new Error(`Parcel ${parcel.shipmentId} cannot be moved back to an earlier status.`);
      }
      const shipmentOrder = RETURN_SHEET_STATUS_ORDER[shipment.status];
      const parcelOrder = RETURN_SHEET_STATUS_ORDER[parcel.status];
      if (shipmentOrder !== undefined && parcelOrder !== undefined && parcelOrder < shipmentOrder) {
        throw new Error(`Parcel ${parcel.shipmentId} cannot be moved back in the return flow.`);
      }
      return {
        parcel: { ...parcel },
        shipment,
        nextProgress,
        currentProgress,
        statusChanged: parcel.status !== shipment.status,
      };
    });

    const previousIds = new Set((sheet.parcels || []).map((parcel) => parcel.shipmentId));
    const nextIds = new Set(parcelIds);
    const removedIds = [...previousIds].filter((id) => !nextIds.has(id));

    // Return sheets are assigned to a shipper customer; legacy sheets may still
    // reference a third-party rider, which remains supported for compatibility.
    const nextShipperId = updates.shipperId !== undefined ? updates.shipperId : sheet.shipperId;
    const nextRiderId = updates.riderId !== undefined ? updates.riderId : sheet.riderId;
    const nextShipper = nextShipperId ? findShipperCustomer(customers, nextShipperId) : null;
    const nextRider = nextShipper
      ? null
      : thirdPartyRiders.find(
          (item) => item._docId === (nextShipperId || nextRiderId) && item.active !== false
        );
    if (!nextShipper && !nextRider) {
      throw new Error("Select a valid shipper for this return sheet.");
    }
    const assigneeIsShipper = Boolean(nextShipper);

    // Strict policy: every parcel on the sheet must belong to the selected shipper.
    if (assigneeIsShipper) {
      parcels.forEach((parcel) => {
        const parcelShipment = shipments.find((item) => item.id === parcel.shipmentId);
        if (parcelShipment && !shipmentMatchesShipper(parcelShipment, nextShipper)) {
          throw new Error(
            `Parcel ${parcel.shipmentId} does not belong to ${nextShipper.company || nextShipper.name || "the selected shipper"}.`
          );
        }
      });
    }

    const now = Date.now();
    const dateTime = new Date(now).toLocaleString();
    const statusChanged = nextStatus !== sheet.status;
    const historyEntry = {
      action: statusChanged
        ? `Return sheet ${nextStatus === "Close" ? "closed" : "reopened"}`
        : "Return sheet updated",
      dateTime,
      status: nextStatus,
    };
    const savedParcels = parcels.map((parcel) => ({ ...parcel }));
    const updatedSheet = {
      ...sheet,
      ...updates,
      shipperId: assigneeIsShipper ? String(nextShipper._docId || "") : "",
      shipperName: assigneeIsShipper ? String(nextShipper.company || nextShipper.name || "") : "",
      shipperPhone: assigneeIsShipper ? String(nextShipper.phone || "") : "",
      riderId: assigneeIsShipper ? "" : nextRider._docId,
      riderName: assigneeIsShipper ? "" : nextRider.name,
      riderPhone: assigneeIsShipper ? "" : nextRider.phone,
      branch: updates.branch !== undefined ? String(updates.branch) : (sheet.branch || (assigneeIsShipper ? nextShipper.branch : nextRider.branch) || ""),
      parcels: savedParcels,
      status: nextStatus,
      totalParcels: savedParcels.length,
      totalCOD: savedParcels.reduce((sum, parcel) => sum + (Number(parcel.codAmount) || 0), 0),
      history: [...(sheet.history || []), historyEntry],
      updatedAt: now,
      ...(nextStatus === "Close" ? { closedAt: now } : { closedAt: null }),
    };
    delete updatedSheet._docId;

    const batch = writeBatch(db);
    batch.update(doc(db, "returnSheets", sheetDocId), updatedSheet);
    shipmentUpdates.forEach(({ parcel, shipment, nextProgress, currentProgress, statusChanged }) => {
      batch.update(doc(db, "shipments", shipment._docId), {
        status: parcel.status,
        statusProgress: Math.max(currentProgress, nextProgress ?? currentProgress),
        returnSheetId: sheet.id,
        ...(statusChanged
          ? { timeline: applyStatusToTimeline(shipment.timeline, parcel.status, dateTime, parcel.reason, now) }
          : {}),
      });
    });
    removedIds.forEach((shipmentId) => {
      const shipment = shipments.find((item) => item.id === shipmentId);
      if (shipment?._docId) {
        batch.update(doc(db, "shipments", shipment._docId), { returnSheetId: null });
      }
    });
    await batch.commit();
    await addNotification(`Return sheet ${sheet.id} ${nextStatus === "Close" ? "closed" : "saved"}.`);
    await logActivity({
      actionType: "UPDATE",
      objectType: "ReturnSheet",
      objectId: sheet.id,
      objectRepr: sheet.id,
      details: { status: nextStatus, parcels: savedParcels.length },
    });
  };

  const updateReturnSheetParcelStatus = async (sheetDocId, shipmentId, status) => {
    if (userRole !== "admin") throw new Error("Only an admin can update return sheets.");
    const sheet = returnSheets.find((item) => item._docId === sheetDocId);
    if (!sheet) throw new Error("Return sheet could not be found.");
    if (sheet.status === "Close") throw new Error("Closed return sheets are read-only.");
    if (!RETURN_SHEET_OUTCOME_STATUSES.includes(status)) {
      throw new Error(`Status ${status} is not valid for return sheet parcels.`);
    }
    const parcel = (sheet.parcels || []).find((item) => item.shipmentId === shipmentId);
    if (!parcel) throw new Error(`Parcel ${shipmentId} is not on this return sheet.`);

    const shipment = shipments.find((item) => item.id === shipmentId);
    if (!shipment || !shipment._docId) throw new Error(`Parcel ${shipmentId} could not be found.`);
    const timelineHasStatus = (shipment.timeline || []).some(
      (event) => event.t === status && event.done
    );
    if (parcel.status === status && shipment.status === status && timelineHasStatus) return;

    const nextProgress = getShipmentStatusProgress(status);
    const currentProgress = getShipmentProgress(shipment);
    const bothReturnOutcomes =
      RETURN_SHEET_OUTCOME_STATUSES.includes(parcel.status) &&
      RETURN_SHEET_OUTCOME_STATUSES.includes(shipment.status);
    if (nextProgress !== null && nextProgress < currentProgress && !bothReturnOutcomes) {
      throw new Error(`Parcel ${shipmentId} cannot be moved back to an earlier status.`);
    }
    const shipmentOrder = RETURN_SHEET_STATUS_ORDER[shipment.status];
    const statusOrder = RETURN_SHEET_STATUS_ORDER[status];
    if (shipmentOrder !== undefined && statusOrder !== undefined && statusOrder < shipmentOrder) {
      throw new Error(`Parcel ${shipmentId} cannot be moved back in the return flow.`);
    }

    const now = Date.now();
    const dateTime = new Date(now).toLocaleString();
    const updatedParcels = (sheet.parcels || []).map((item) =>
      item.shipmentId === shipmentId ? { ...item, status } : item
    );

    const batch = writeBatch(db);
    batch.update(doc(db, "returnSheets", sheetDocId), {
      parcels: updatedParcels,
      updatedAt: now,
      history: [
        ...(sheet.history || []),
        { action: `Parcel ${shipmentId} marked ${status}`, dateTime, status },
      ],
    });
    batch.update(doc(db, "shipments", shipment._docId), {
      status,
      statusProgress: Math.max(currentProgress, nextProgress ?? currentProgress),
      returnSheetId: sheet.id,
      timeline: applyStatusToTimeline(shipment.timeline, status, dateTime, parcel.reason, now),
    });
    await batch.commit();
    await addNotification(`Parcel ${shipmentId} marked ${status}.`);
    await logActivity({
      actionType: "UPDATE",
      objectType: "ReturnSheet",
      objectId: sheet.id,
      objectRepr: `${sheet.id} / ${shipmentId}`,
      details: { parcel: shipmentId, status },
    });
  };

  const releaseCOD = async (id) => {
    const shipment = shipments.find((s) => s.id === id);
    if (!shipment || !shipment._docId) return;
    await updateDoc(doc(db, "shipments", shipment._docId), { codStatus: "Released" });
    await addNotification(`COD amount for shipment ${id} released.`);
    await logActivity({
      actionType: "UPDATE",
      objectType: "Shipment",
      objectId: id,
      objectRepr: id,
      details: { codStatus: "Released" },
    });
  };

  // Admin override: change a shipment's delivery status and/or COD payment
  // state at any time — including parcels sitting on closed delivery/return
  // sheets. Matching sheet parcels are kept in sync so reconciliation stays
  // accurate.
  const adminUpdateShipment = async (shipmentId, { status, paymentStatus } = {}) => {
    if (userRole !== "admin") {
      throw new Error("Only an admin can update shipment status and payment.");
    }
    const shipment = shipments.find((s) => s.id === shipmentId);
    if (!shipment || !shipment._docId) {
      throw new Error(`Shipment ${shipmentId} could not be found.`);
    }

    const nextStatus = status && status !== shipment.status ? status : null;
    const nextPayment = ["Paid", "Unpaid"].includes(paymentStatus) ? paymentStatus : null;
    if (!nextStatus && !nextPayment) return;
    if (nextStatus && !SHIPMENT_STATUS_OPTIONS.includes(nextStatus)) {
      throw new Error(`Status ${nextStatus} is not valid.`);
    }

    const now = Date.now();
    const dateTime = new Date(now).toLocaleString();
    const batch = writeBatch(db);
    const shipmentUpdate = {};

    if (nextStatus) {
      const currentProgress = getShipmentProgress(shipment);
      const nextProgress = getShipmentStatusProgress(nextStatus);
      shipmentUpdate.status = nextStatus;
      shipmentUpdate.statusProgress = Math.max(currentProgress, nextProgress ?? currentProgress);
      shipmentUpdate.timeline = applyStatusToTimeline(shipment.timeline, nextStatus, dateTime, "", now);
      shipmentUpdate.deliveryAttempt = Math.max(0, Number(shipment.deliveryAttempt) || 0) +
        (DELIVERY_ATTEMPT_RESULT_STATUSES.has(nextStatus) ? 1 : 0);
    }
    if (nextPayment) {
      shipmentUpdate.codStatus = nextPayment === "Paid" ? "Released" : "Pending";
      shipmentUpdate.codReleased = nextPayment === "Paid";
    }
    batch.update(doc(db, "shipments", shipment._docId), shipmentUpdate);

    const parcelCodAmount = parseAmount(shipment.cod);
    const historyNote = [
      nextStatus ? `status → ${nextStatus}` : "",
      nextPayment ? `payment → ${nextPayment}` : "",
    ].filter(Boolean).join(", ");
    const syncSheet = (sheet, collectionName, allowedStatuses) => {
      if (!sheet._docId || !(sheet.parcels || []).some((parcel) => parcel.shipmentId === shipmentId)) return;
      const parcels = sheet.parcels.map((parcel) => {
        if (parcel.shipmentId !== shipmentId) return parcel;
        return {
          ...parcel,
          ...(nextStatus && allowedStatuses.includes(nextStatus) ? { status: nextStatus } : {}),
          ...(nextPayment
            ? {
                paymentStatus: nextPayment,
                receivedAmount: nextPayment === "Paid"
                  ? Number(parcel.codAmount) || parcelCodAmount
                  : 0,
              }
            : {}),
        };
      });
      batch.update(doc(db, collectionName, sheet._docId), {
        parcels,
        updatedAt: now,
        history: [
          ...(sheet.history || []),
          { action: `Admin override: ${historyNote}`, dateTime, status: sheet.status },
        ],
      });
    };
    deliverySheets.forEach((sheet) => syncSheet(sheet, "deliverySheets", DELIVERY_SHEET_OUTCOME_STATUSES));
    returnSheets.forEach((sheet) => syncSheet(sheet, "returnSheets", RETURN_SHEET_OUTCOME_STATUSES));

    await batch.commit();
    await addNotification(`Shipment ${shipmentId} updated by admin.`);
    await logActivity({
      actionType: "UPDATE",
      objectType: "Shipment",
      objectId: shipmentId,
      objectRepr: shipmentId,
      details: { status: nextStatus, paymentStatus: nextPayment, override: true },
    });
  };

  // ── 2. PICKUPS MUTATIONS ──────────────────────────────────────────────────

  const addPickup = async (pickupData) => {
    const id = "PK-" + Math.floor(2200 + Math.random() * 799);
    const newPickup = {
      id,
      contact: pickupData.contact,
      parcels: parseInt(pickupData.parcels) || 1,
      date: pickupData.date,
      time: pickupData.time || "12:00-14:00",
      status: "Scheduled",
      address: pickupData.address || "",
      customerUid: userRole === "admin" ? "" : currentUser?.uid || "",
      customerEmail: userRole === "admin" ? "" : currentUser?.email?.toLowerCase() || "",
      customerAccNum: userRole === "admin" ? "" : currentShipper?.accNum || "",
    };
    await addDoc(collection(db, "pickups"), newPickup);
    await addNotification(`Scheduled new pickup request ${id}`);
    await logActivity({
      actionType: "CREATE",
      objectType: "Pickup",
      objectId: id,
      objectRepr: id,
      details: { contact: pickupData.contact, parcels: newPickup.parcels, date: pickupData.date },
    });
    return newPickup;
  };

  const updatePickupStatus = async (id, status) => {
    const pickup = pickups.find((p) => p.id === id);
    if (!pickup || !pickup._docId) return;
    await updateDoc(doc(db, "pickups", pickup._docId), { status });
    await addNotification(`Pickup ${id} status updated to ${status}`);
    await logActivity({
      actionType: "UPDATE",
      objectType: "Pickup",
      objectId: id,
      objectRepr: id,
      details: { status },
    });
  };

  const deletePickup = async (id) => {
    const pickup = pickups.find((p) => p.id === id);
    if (pickup && pickup._docId) {
      await deleteDoc(doc(db, "pickups", pickup._docId));
      await addNotification(`Deleted pickup request ${id}`);
      await logActivity({
        actionType: "DELETE",
        objectType: "Pickup",
        objectId: id,
        objectRepr: id,
      });
    }
  };

  // ── 3. CUSTOMERS MUTATIONS ────────────────────────────────────────────────

  const addCustomer = async (customerData) => {
    const newCust = {
      name: customerData.name,
      phone: customerData.phone,
      city: customerData.city,
      orders: 0,
      cod: "Rs 0",
    };
    await addDoc(collection(db, "customers"), newCust);
    await addNotification(`Added new customer ${newCust.name}`);
    await logActivity({
      actionType: "CREATE",
      objectType: "Customer",
      objectId: newCust.name,
      objectRepr: newCust.name,
      details: { phone: newCust.phone, city: newCust.city },
    });
    return newCust;
  };

  // ── Create Shipper Account (admin only) ───────────────────────────────────
  const addShipper = async (shipperData) => {
    // accNum is the User ID shippers use to log in (e.g. "575181")
    const newShipper = {
      name:       shipperData.name,
      accNum:     shipperData.accNum,
      email:      shipperData.email,
      phone:      shipperData.phone || "",
      city:       shipperData.city  || "",
      company:    shipperData.company || "",
      orders:     0,
      cod:        "Rs 0",
      role:       "client",
      type:       "shipper", // Mark as shipper, not receiver customer
      createdAt:  Date.now(),
    };
    await addDoc(collection(db, "customers"), newShipper);
    await addNotification(`Shipper account created: ${newShipper.name} (ID: ${newShipper.accNum})`);
    await logActivity({
      actionType: "CREATE",
      objectType: "Shipper",
      objectId: newShipper.accNum,
      objectRepr: newShipper.name,
      details: { email: newShipper.email, phone: newShipper.phone, city: newShipper.city },
    });
    return newShipper;
  };

  const updateCustomer = async (docId, updatedData) => {
    await updateDoc(doc(db, "customers", docId), updatedData);
    await addNotification(`Updated customer details`);
    await logActivity({
      actionType: "UPDATE",
      objectType: "Customer",
      objectId: docId,
      objectRepr: updatedData.name || docId,
      details: { fields: Object.keys(updatedData) },
    });
  };

  const deleteCustomer = async (docId) => {
    await deleteDoc(doc(db, "customers", docId));
    await addNotification(`Deleted customer record`);
    await logActivity({
      actionType: "DELETE",
      objectType: "Customer",
      objectId: docId,
      objectRepr: docId,
    });
  };

  // ── 4. INVOICES MUTATIONS ─────────────────────────────────────────────────

  const generateInvoice = async (invoiceData) => {
    if (userRole !== "admin") throw new Error("Only an admin can generate invoices.");
    const id = "INV-" + Math.floor(8800 + Math.random() * 1199);
    const amountVal = parseFloat(invoiceData.amount) || 0;

    // Get charges for all shipments in this invoice
    let totalCharges = 0;
    let chargeBreakdown = [];
    if (invoiceData.shipmentIds && Array.isArray(invoiceData.shipmentIds)) {
      const relevantCharges = shipmentCharges.filter((sc) =>
        invoiceData.shipmentIds.includes(sc.shipmentId)
      );
      relevantCharges.forEach((charge) => {
        totalCharges += charge.total || 0;
        chargeBreakdown.push({
          shipmentId: charge.shipmentId,
          total: charge.total,
          lineItems: charge.lineItems,
        });
      });
    }

    const invoiceShipper = customers.find((customer) =>
      customer._docId === invoiceData.shipperId || customer.accNum === invoiceData.shipperAccount
    );
    const newInvoice = {
      id,
      cust: invoiceData.cust,
      amount: `Rs ${amountVal.toLocaleString()}`,
      status: invoiceData.status || "Draft",
      approvalStatus: "Draft",
      date: getFormattedDate(),
      ...(invoiceData.shipperId ? {
        shipperId: invoiceData.shipperId,
        shipperAccount: invoiceData.shipperAccount || "",
        shipperEmail: invoiceShipper?.email?.toLowerCase() || "",
        shipperUid: invoiceShipper?.uid || "",
        deliveredParcelCount: Number(invoiceData.deliveredParcelCount) || 0,
        totalDeliveredParcelCount: Number(invoiceData.totalDeliveredParcelCount) || 0,
        totalCODAmount: Number(invoiceData.totalCODAmount) || 0,
        deliveryCharges: Number(invoiceData.deliveryCharges) || 0,
        netPayable: Number(invoiceData.netPayable) || 0,
        shipmentIds: Array.isArray(invoiceData.shipmentIds) ? invoiceData.shipmentIds : [],
        parcelSummary: invoiceData.parcelSummary || {},
        periodFrom: invoiceData.periodFrom || "",
        periodTo: invoiceData.periodTo || "",
        // Finance fields
        totalCharges,
        chargeBreakdown,
        paymentTerms: settings.defaultPaymentTerms || 15,
        dueDate: new Date(Date.now() + (settings.defaultPaymentTerms || 15) * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
      } : {}),
    };
    const invoiceRef = doc(collection(db, "invoices"));
    const batch = writeBatch(db);
    batch.set(invoiceRef, newInvoice);
    const ledgerEntry = createInvoiceLedgerEntry(newInvoice, invoiceRef.id, customers);
    if (ledgerEntry) batch.set(doc(db, "billingLedger", `invoice_${invoiceRef.id}`), ledgerEntry);
    await batch.commit();
    await addNotification(`Generated Invoice ${id} for ${invoiceData.cust}`);
    await logActivity({
      actionType: "CREATE",
      objectType: "Invoice",
      objectId: id,
      objectRepr: id,
      details: { customer: invoiceData.cust, amount: newInvoice.amount, status: newInvoice.status },
    });
    return newInvoice;
  };

  const updateInvoiceStatus = async (id, status) => {
    if (userRole !== "admin") throw new Error("Only an admin can update invoice status.");
    const invoice = invoices.find((i) => i.id === id);
    if (!invoice || !invoice._docId) return;
    const updatedInvoice = { ...invoice, status };
    const batch = writeBatch(db);
    batch.update(doc(db, "invoices", invoice._docId), { status });
    const ledgerEntry = createInvoiceLedgerEntry(
      updatedInvoice,
      invoice._docId,
      customers,
      isIssuedInvoice(invoice) || isIssuedInvoice(updatedInvoice)
    );
    if (ledgerEntry) batch.set(doc(db, "billingLedger", `invoice_${invoice._docId}`), ledgerEntry);
    await batch.commit();
    await addNotification(`Invoice ${id} updated to ${status}`);
    await logActivity({
      actionType: "UPDATE",
      objectType: "Invoice",
      objectId: id,
      objectRepr: id,
      details: { status: { old: invoice.status, new: status } },
    });
  };

  const approveInvoice = async (id) => {
    if (userRole !== "admin") throw new Error("Only an admin can approve invoices.");
    const invoice = invoices.find((i) => i.id === id);
    if (!invoice || !invoice._docId) return;
    const updatedInvoice = { ...invoice, approvalStatus: "Approved", status: "Posted" };
    const batch = writeBatch(db);
    batch.update(doc(db, "invoices", invoice._docId), {
      approvalStatus: "Approved",
      approvedBy: currentUser?.email || "admin",
      approvedAt: Date.now(),
      status: "Posted",
    });
    const ledgerEntry = createInvoiceLedgerEntry(
      updatedInvoice,
      invoice._docId,
      customers,
      isIssuedInvoice(invoice) || isIssuedInvoice(updatedInvoice)
    );
    if (ledgerEntry) batch.set(doc(db, "billingLedger", `invoice_${invoice._docId}`), ledgerEntry);
    await batch.commit();
    await addNotification(`Invoice ${id} approved and posted`);
    await logActivity({
      actionType: "APPROVE",
      objectType: "Invoice",
      objectId: id,
      objectRepr: id,
      details: { approvedBy: currentUser?.email },
    });
  };

  const issueInvoice = async (id) => {
    if (userRole !== "admin") throw new Error("Only an admin can issue invoices.");
    const invoice = invoices.find((i) => i.id === id);
    if (!invoice || !invoice._docId) return;
    if (invoice.approvalStatus !== "Approved") {
      throw new Error("Invoice must be approved before issuing");
    }
    const updatedInvoice = { ...invoice, status: "Issued", issuedAt: Date.now() };
    const batch = writeBatch(db);
    batch.update(doc(db, "invoices", invoice._docId), {
      status: "Issued",
      issuedAt: updatedInvoice.issuedAt,
      issuedBy: currentUser?.email || "admin",
    });
    const ledgerEntry = createInvoiceLedgerEntry(updatedInvoice, invoice._docId, customers, true);
    if (ledgerEntry) batch.set(doc(db, "billingLedger", `invoice_${invoice._docId}`), ledgerEntry);
    await batch.commit();
    await addNotification(`Invoice ${id} issued`);
    await logActivity({
      actionType: "ISSUE",
      objectType: "Invoice",
      objectId: id,
      objectRepr: id,
      details: { issuedBy: currentUser?.email },
    });
  };

  const deleteInvoice = async (id) => {
    if (userRole !== "admin") throw new Error("Only an admin can delete invoices.");
    const invoice = invoices.find((i) => i.id === id || i._docId === id);
    if (invoice && invoice._docId) {
      const batch = writeBatch(db);
      batch.delete(doc(db, "invoices", invoice._docId));
      const ledgerEntry = createInvoiceLedgerEntry(
        { ...invoice, status: "Voided" },
        invoice._docId,
        customers,
        true
      );
      if (ledgerEntry) batch.set(doc(db, "billingLedger", `invoice_${invoice._docId}`), ledgerEntry);
      invoiceParcels
        .filter((link) => link.invoiceId === invoice._docId || link.invoiceId === invoice.id)
        .forEach((link) => {
          if (link._docId) batch.delete(doc(db, "invoiceParcels", link._docId));
        });
      await batch.commit();
      await addNotification(`Deleted invoice ${invoice.invoiceNo || id}`);
      await logActivity({
        actionType: "DELETE",
        objectType: "Invoice",
        objectId: id,
        objectRepr: invoice.invoiceNo || id,
      });
    }
  };

  // ── NEW INVOICE FUNCTIONS (for detailed invoice system) ─────────────────────

  const createInvoice = async (invoiceData, selectedParcels) => {
    if (userRole !== "admin") throw new Error("Only an admin can create invoices.");
    const batch = writeBatch(db);
    const invoiceRef = doc(collection(db, "invoices"));
    const invoiceShipper = customers.find((customer) =>
      customer._docId === invoiceData.shipperId || customer.accNum === invoiceData.shipperAccount
    );
    const shipperOwnerFields = {
      shipperId: invoiceData.shipperId || invoiceShipper?._docId || "",
      shipperAccount: invoiceData.shipperAccount || invoiceShipper?.accNum || "",
      shipperEmail: invoiceShipper?.email?.toLowerCase() || "",
    };
    const parcelIds = [...new Set(
      (selectedParcels || []).flatMap((parcel) => [parcel?._docId, parcel?.id, parcel?.trackingNo].filter(Boolean).map(String))
    )];

    const newInvoice = Object.fromEntries(
      Object.entries({
        ...invoiceData,
        ...shipperOwnerFields,
        status: invoiceData.status || "Issued",
        issuedAt: invoiceData.issuedAt || Date.now(),
        invoiceNo: invoiceData.invoiceNo,
        parcelIds,
        totalParcels: selectedParcels.length,
        parcelCount: selectedParcels.length,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        createdBy: currentUser?.email || "",
      }).filter(([, value]) => value !== undefined)
    );

    batch.set(invoiceRef, newInvoice);
    const ledgerEntry = createInvoiceLedgerEntry(newInvoice, invoiceRef.id, customers);
    if (ledgerEntry) batch.set(doc(db, "billingLedger", `invoice_${invoiceRef.id}`), ledgerEntry);

    // Link parcels to invoice so they are excluded from the next invoice
    selectedParcels.forEach((parcel) => {
      const parcelId = parcel.id || parcel._docId;
      if (!parcelId) return;
      const parcelRef = doc(collection(db, "invoiceParcels"));
      batch.set(parcelRef, {
        invoiceId: invoiceRef.id,
        ...shipperOwnerFields,
        parcelId: String(parcelId),
        parcelDocId: parcel._docId ? String(parcel._docId) : "",
        trackingNo: String(parcel.id || parcel.trackingNo || ""),
        createdAt: new Date().toISOString(),
      });
    });

    await batch.commit();
    await addNotification(`Invoice ${invoiceData.invoiceNo} created`);
    await logActivity({
      actionType: "CREATE",
      objectType: "Invoice",
      objectId: invoiceRef.id,
      objectRepr: invoiceData.invoiceNo,
      details: { customer: invoiceData.customerId, parcels: selectedParcels.length },
    });

    return invoiceRef.id;
  };

  const updateInvoice = async (invoiceId, invoiceData, selectedParcels) => {
    if (userRole !== "admin") throw new Error("Only an admin can update invoices.");
    const invoice = invoices.find((inv) => inv._docId === invoiceId || inv.id === invoiceId);
    const docId = invoice?._docId || invoiceId;
    const invoiceRef = doc(db, "invoices", docId);
    const latestInvoiceSnapshot = await getDoc(invoiceRef);
    if (!latestInvoiceSnapshot.exists()) throw new Error("Invoice no longer exists.");
    const latestInvoice = latestInvoiceSnapshot.data();
    if ([latestInvoice.paymentStatus, latestInvoice.status]
      .some((status) => String(status || "").trim().toLowerCase() === "paid")) {
      throw new Error("Paid invoices cannot be edited.");
    }

    const batch = writeBatch(db);
    const invoiceShipper = customers.find((customer) =>
      customer._docId === (invoiceData.shipperId || invoice?.shipperId) ||
      customer.accNum === (invoiceData.shipperAccount || invoice?.shipperAccount)
    );
    const shipperOwnerFields = {
      shipperId: invoiceData.shipperId || invoice?.shipperId || invoiceShipper?._docId || "",
      shipperAccount: invoiceData.shipperAccount || invoice?.shipperAccount || invoiceShipper?.accNum || "",
      shipperEmail: invoiceShipper?.email?.toLowerCase() || invoice?.shipperEmail || "",
    };
    const parcelIds = [...new Set(
      (selectedParcels || []).flatMap((parcel) => [parcel?._docId, parcel?.id, parcel?.trackingNo].filter(Boolean).map(String))
    )];

    batch.update(invoiceRef, Object.fromEntries(
      Object.entries({
        ...invoiceData,
        ...shipperOwnerFields,
        parcelIds,
        totalParcels: selectedParcels.length,
        parcelCount: selectedParcels.length,
        updatedAt: new Date().toISOString(),
      }).filter(([, value]) => value !== undefined)
    ));
    const updatedInvoice = {
      ...latestInvoice,
      ...invoiceData,
      ...shipperOwnerFields,
      parcelIds,
      totalParcels: selectedParcels.length,
      parcelCount: selectedParcels.length,
    };
    const ledgerEntry = createInvoiceLedgerEntry(
      updatedInvoice,
      docId,
      customers,
      isIssuedInvoice(latestInvoice) || isIssuedInvoice(updatedInvoice)
    );
    if (ledgerEntry) batch.set(doc(db, "billingLedger", `invoice_${docId}`), ledgerEntry);

    const existingLinks = invoiceParcels.filter((ip) => ip.invoiceId === docId || ip.invoiceId === invoiceId || ip.invoiceId === invoice?.id);
    existingLinks.forEach((link) => {
      if (link._docId) {
        batch.delete(doc(db, "invoiceParcels", link._docId));
      }
    });

    selectedParcels.forEach((parcel) => {
      const parcelId = parcel.id || parcel._docId;
      if (!parcelId) return;
      const parcelRef = doc(collection(db, "invoiceParcels"));
      batch.set(parcelRef, {
        invoiceId: docId,
        ...shipperOwnerFields,
        parcelId: String(parcelId),
        parcelDocId: parcel._docId ? String(parcel._docId) : "",
        trackingNo: String(parcel.id || parcel.trackingNo || ""),
        createdAt: new Date().toISOString(),
      });
    });

    await batch.commit();
    await addNotification(`Invoice ${invoiceData.invoiceNo} updated`);
    await logActivity({
      actionType: "UPDATE",
      objectType: "Invoice",
      objectId: invoiceId,
      objectRepr: invoiceData.invoiceNo,
      details: { parcels: selectedParcels.length },
    });
  };

  const updateInvoicePaymentStatus = async (invoiceId, paymentStatus) => {
    if (userRole !== "admin") throw new Error("Only an admin can update invoice payment status.");
    const invoice = invoices.find((inv) => inv._docId === invoiceId || inv.id === invoiceId);
    if (!invoice) return;

    const previousStatus = String(invoice.paymentStatus || invoice.status || "").toLowerCase();
    if (previousStatus === "paid" && String(paymentStatus).toLowerCase() !== "paid") {
      throw new Error("Paid invoices cannot be reopened; use a credit or debit note for adjustments.");
    }
    if (String(paymentStatus).toLowerCase() === "paid" && !isIssuedInvoice(invoice)) {
      throw new Error("Issue the invoice before marking it paid.");
    }

    const batch = writeBatch(db);
    if (String(paymentStatus).toLowerCase() === "paid" && previousStatus !== "paid") {
      const settlementPayment = createInvoiceSettlementPayment(invoice, customers, payments);
      if (settlementPayment) {
        const paymentDocId = `invoice_settlement_${invoice._docId || invoice.id}`;
        const paymentRef = doc(db, "payments", paymentDocId);
        batch.set(paymentRef, settlementPayment);
        const ledgerEntry = createPaymentLedgerEntry(settlementPayment, paymentDocId, customers);
        if (ledgerEntry) batch.set(doc(db, "billingLedger", `payment_${paymentDocId}`), ledgerEntry);
      }
    }
    batch.update(doc(db, "invoices", invoice._docId || invoice.id), {
      paymentStatus,
      updatedAt: new Date().toISOString(),
    });
    await batch.commit();
    await addNotification(`Invoice ${invoice.invoiceNo} marked as ${paymentStatus}`);
  };

  const bulkInvoiceAction = async (invoiceIds, action) => {
    if (userRole !== "admin") throw new Error("Only an admin can perform bulk invoice actions.");
    if (action === "mark_paid") {
      const uniqueIds = [...new Set(invoiceIds)];
      const selectedInvoices = uniqueIds
        .map((id) => invoices.find((inv) => inv._docId === id || inv.id === id))
        .filter((invoice) => invoice && String(invoice.paymentStatus || invoice.status || "").toLowerCase() !== "paid");
      if (selectedInvoices.some((invoice) => !isIssuedInvoice(invoice))) {
        throw new Error("Issue all selected invoices before marking them paid.");
      }
      let updatedCount = 0;
      for (let start = 0; start < uniqueIds.length; start += 100) {
        const batch = writeBatch(db);
        let batchCount = 0;
        uniqueIds.slice(start, start + 100).forEach((id) => {
          const invoice = invoices.find((inv) => inv._docId === id || inv.id === id);
          if (!invoice) return;
          const previousStatus = String(invoice.paymentStatus || invoice.status || "").toLowerCase();
          if (previousStatus === "paid") return;
          const settlementPayment = createInvoiceSettlementPayment(invoice, customers, payments);
          if (settlementPayment) {
            const paymentDocId = `invoice_settlement_${invoice._docId || invoice.id}`;
            const paymentRef = doc(db, "payments", paymentDocId);
            batch.set(paymentRef, settlementPayment);
            const ledgerEntry = createPaymentLedgerEntry(settlementPayment, paymentDocId, customers);
            if (ledgerEntry) batch.set(doc(db, "billingLedger", `payment_${paymentDocId}`), ledgerEntry);
          }
          batch.update(doc(db, "invoices", invoice._docId || invoice.id), {
            paymentStatus: "Paid",
            updatedAt: new Date().toISOString(),
          });
          batchCount++;
        });
        if (batchCount > 0) {
          await batch.commit();
          updatedCount += batchCount;
        }
      }
      if (updatedCount > 0) await addNotification(`${updatedCount} invoice(s) updated`);
      return;
    }

    const batch = writeBatch(db);
    let count = 0;

    invoiceIds.forEach((id) => {
      const invoice = invoices.find((inv) => inv._docId === id || inv.id === id);
      if (!invoice) return;

      if (action === "delete") {
        batch.delete(doc(db, "invoices", invoice._docId || invoice.id));
        const ledgerEntry = createInvoiceLedgerEntry(
          { ...invoice, status: "Voided" },
          invoice._docId || invoice.id,
          customers,
          true
        );
        if (ledgerEntry) {
          batch.set(doc(db, "billingLedger", `invoice_${invoice._docId || invoice.id}`), ledgerEntry);
        }
        invoiceParcels
          .filter((link) => link.invoiceId === invoice._docId || link.invoiceId === invoice.id)
          .forEach((link) => {
            if (link._docId) batch.delete(doc(db, "invoiceParcels", link._docId));
          });
        count++;
      }
    });

    if (count > 0) {
      await batch.commit();
      await addNotification(`${count} invoice(s) updated`);
    }
  };

  const addInvoiceAttachment = async (invoiceId, file) => {
    const attachmentRef = doc(collection(db, "invoiceAttachments"));
    const invoice = invoices.find((item) => item._docId === invoiceId || item.id === invoiceId);
    await setDoc(attachmentRef, {
      invoiceId,
      shipperId: invoice?.shipperId || "",
      shipperAccount: invoice?.shipperAccount || "",
      shipperEmail: invoice?.shipperEmail || "",
      fileName: file.name,
      fileSize: file.size,
      fileType: file.type,
      uploadedAt: new Date().toISOString(),
      uploadedBy: currentUser?.email,
    });
    return attachmentRef.id;
  };

  // ── 5. FINANCE MUTATIONS ──────────────────────────────────────────────────

  // Rate Cards
  const addRateCard = async (rateCardData) => {
    const newRateCard = {
      name: rateCardData.name,
      zone: rateCardData.zone,
      minWeight: parseFloat(rateCardData.minWeight) || 0,
      maxWeight: parseFloat(rateCardData.maxWeight) || 999,
      serviceType: rateCardData.serviceType,
      baseRate: parseFloat(rateCardData.baseRate) || 0,
      weightPerKgRate: parseFloat(rateCardData.weightPerKgRate) || 0,
      codFeePercent: parseFloat(rateCardData.codFeePercent) || 0,
      codFeeMin: parseFloat(rateCardData.codFeeMin) || 0,
      returnCharge: parseFloat(rateCardData.returnCharge) || 0,
      reattemptCharge: parseFloat(rateCardData.reattemptCharge) || 0,
      active: rateCardData.active !== false,
      createdAt: Date.now(),
    };
    await addDoc(collection(db, "rateCards"), newRateCard);
    await logActivity({
      actionType: "CREATE",
      objectType: "RateCard",
      objectId: newRateCard.name,
      objectRepr: newRateCard.name,
      details: newRateCard,
    });
    return newRateCard;
  };

  const updateRateCard = async (docId, updatedData) => {
    await updateDoc(doc(db, "rateCards", docId), updatedData);
    await logActivity({
      actionType: "UPDATE",
      objectType: "RateCard",
      objectId: docId,
      objectRepr: updatedData.name || docId,
      details: { fields: Object.keys(updatedData) },
    });
  };

  const deleteRateCard = async (docId) => {
    await deleteDoc(doc(db, "rateCards", docId));
    await logActivity({
      actionType: "DELETE",
      objectType: "RateCard",
      objectId: docId,
      objectRepr: docId,
    });
  };

  // Calculate shipment charges
  const calculateShipmentCharges = async (shipmentData) => {
    const { weight, city, serviceType, codAmount } = shipmentData;
    const weightNum = parseFloat(weight) || 0;
    const codNum = parseFloat(codAmount) || 0;

    // Find matching rate card
    const matchingRateCards = rateCards.filter((rc) => {
      if (!rc.active) return false;
      if (rc.zone && rc.zone.toLowerCase() !== city.toLowerCase()) return false;
      if (rc.serviceType && rc.serviceType !== serviceType) return false;
      if (weightNum < rc.minWeight || weightNum > rc.maxWeight) return false;
      return true;
    });

    const rateCard = matchingRateCards[0] || rateCards.find((rc) => rc.active) || null;

    if (!rateCard) {
      // Use settings default rates
      const baseRate = settings.rates?.expressOvernightKarachi || 200;
      const weightSurcharge = weightNum > 1 ? (weightNum - 1) * (settings.rates?.weightPerKgSurcharge || 60) : 0;
      const baseFreight = baseRate + weightSurcharge;
      const fuelSurcharge = (baseFreight * (settings.fuelSurchargePercent || 5)) / 100;
      const packagingFee = settings.packagingFee || 10;
      const codFee = codNum > 0 ? Math.max(codNum * ((rateCard?.codFeePercent || settings.rates?.codFeePercent || 1.5) / 100), rateCard?.codFeeMin || settings.rates?.codFeeMin || 30) : 0;
      const tax = ((baseFreight + fuelSurcharge + packagingFee + codFee) * (settings.taxRate || 0)) / 100;
      const total = baseFreight + fuelSurcharge + packagingFee + codFee + tax;

      return {
        baseFreight,
        fuelSurcharge,
        packagingFee,
        codFee,
        tax,
        total,
        rateCardId: null,
        lineItems: [
          { type: "Base Freight", amount: baseFreight },
          { type: "Fuel Surcharge", amount: fuelSurcharge },
          { type: "Packaging Fee", amount: packagingFee },
          { type: "COD Fee", amount: codFee },
          { type: "Tax", amount: tax },
        ],
      };
    }

    // Use rate card
    const baseFreight = rateCard.baseRate + (weightNum > rateCard.minWeight ? (weightNum - rateCard.minWeight) * rateCard.weightPerKgRate : 0);
    const fuelSurcharge = (baseFreight * (settings.fuelSurchargePercent || 5)) / 100;
    const packagingFee = settings.packagingFee || 10;
    const codFee = codNum > 0 ? Math.max(codNum * ((rateCard.codFeePercent || settings.rates?.codFeePercent || 1.5) / 100), rateCard.codFeeMin || settings.rates?.codFeeMin || 30) : 0;
    const tax = ((baseFreight + fuelSurcharge + packagingFee + codFee) * (settings.taxRate || 0)) / 100;
    const total = baseFreight + fuelSurcharge + packagingFee + codFee + tax;

    return {
      baseFreight,
      fuelSurcharge,
      packagingFee,
      codFee,
      tax,
      total,
      rateCardId: rateCard._docId,
      lineItems: [
        { type: "Base Freight", amount: baseFreight },
        { type: "Fuel Surcharge", amount: fuelSurcharge },
        { type: "Packaging Fee", amount: packagingFee },
        { type: "COD Fee", amount: codFee },
        { type: "Tax", amount: tax },
      ],
    };
  };

  // Create shipment charge record
  const createShipmentCharge = async (shipmentId, chargeData) => {
    const shipment = shipments.find((item) => item.id === shipmentId);
    const newCharge = {
      ...chargeData,
      shipmentId,
      shipperId: shipment?.shipperId || currentShipper?._docId || "",
      shipperAccount: shipment?.shipperAccNum || currentShipper?.accNum || "",
      shipperEmail: shipment?.senderEmail?.toLowerCase() || currentShipper?.email?.toLowerCase() || currentUser?.email?.toLowerCase() || "",
      shipperUid: shipment?.shipperUid || (userRole === "admin" ? "" : currentUser?.uid || ""),
      createdAt: Date.now(),
      status: "Calculated",
    };
    await addDoc(collection(db, "shipmentCharges"), newCharge);
    await logActivity({
      actionType: "CREATE",
      objectType: "ShipmentCharge",
      objectId: shipmentId,
      objectRepr: shipmentId,
      details: chargeData,
    });
    return newCharge;
  };

  // Update shipment charge
  const updateShipmentCharge = async (docId, updatedData) => {
    await updateDoc(doc(db, "shipmentCharges", docId), updatedData);
    await logActivity({
      actionType: "UPDATE",
      objectType: "ShipmentCharge",
      objectId: docId,
      objectRepr: docId,
      details: { fields: Object.keys(updatedData) },
    });
  };

  // Payments
  const addPayment = async (paymentData) => {
    if (userRole !== "admin") throw new Error("Only an admin can record a finance payment.");
    const customer = customers.find((item) => item._docId === paymentData.customerId);
    if (!customer) throw new Error("Select a valid shipper account.");
    const amount = Math.abs(parseFloat(paymentData.amount) || 0);
    if (!amount) throw new Error("Payment amount must be greater than zero.");
    const direction = paymentData.direction === "courier_to_shipper"
      ? "courier_to_shipper"
      : "shipper_to_courier";
    const newPayment = {
      id: "PAY-" + Math.floor(1000 + Math.random() * 8999),
      customerId: paymentData.customerId,
      customerName: paymentData.customerName,
      amount,
      paymentMethod: paymentData.paymentMethod || "Bank Transfer",
      paymentDate: paymentData.paymentDate || new Date().toISOString().split("T")[0],
      reference: paymentData.reference || "",
      invoiceAllocations: paymentData.invoiceAllocations || [],
      direction,
      status: "Posted",
      createdAt: Date.now(),
      shipperId: customer._docId,
      shipperAccount: String(customer.accNum || ""),
      shipperEmail: String(customer.email || "").toLowerCase(),
    };
    const paymentRef = doc(collection(db, "payments"));
    const batch = writeBatch(db);
    batch.set(paymentRef, newPayment);
    const ledgerEntry = createPaymentLedgerEntry(newPayment, paymentRef.id, customers);
    if (ledgerEntry) batch.set(doc(db, "billingLedger", `payment_${paymentRef.id}`), ledgerEntry);
    await batch.commit();
    await logActivity({
      actionType: "CREATE",
      objectType: "Payment",
      objectId: newPayment.id,
      objectRepr: newPayment.id,
      details: newPayment,
    });
    return newPayment;
  };

  const submitBillingRequest = async (requestData) => {
    if (userRole !== "client") throw new Error("Only shipper accounts can submit billing requests.");
    if (!currentShipper?._docId || !currentUser?.uid || !currentUser?.email) {
      throw new Error("Your shipper account could not be verified. Please sign in again.");
    }
    const amount = Number(requestData.amount);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000000) {
      throw new Error("Enter an amount greater than zero.");
    }
    if (!["shipper_payment", "payout_request"].includes(requestData.requestType)) {
      throw new Error("Select a valid request type.");
    }
    const allowedMethods = ["Bank Transfer", "Cash", "Cheque", "Online Payment", "Wallet"];
    if (!allowedMethods.includes(requestData.paymentMethod)) {
      throw new Error("Select a valid payment method.");
    }
    const requestRef = doc(collection(db, "billingRequests"));
    await setDoc(requestRef, {
      shipperId: currentShipper._docId,
      shipperAccount: String(currentShipper.accNum || ""),
      shipperEmail: String(currentShipper.email || currentUser.email).trim(),
      shipperUid: currentUser.uid,
      customerName: String(currentShipper.company || currentShipper.name || "Shipper"),
      requestType: requestData.requestType,
      amount: Math.round(amount * 100) / 100,
      paymentMethod: requestData.paymentMethod,
      reference: String(requestData.reference || "").trim().slice(0, 120),
      note: String(requestData.note || "").trim().slice(0, 500),
      status: "Pending",
      requestedAt: Date.now(),
    });
    return { requestId: requestRef.id };
  };

  const reviewBillingRequest = async (requestId, decision) => {
    if (userRole !== "admin") throw new Error("Only an admin can review billing requests.");
    if (!["Approved", "Rejected"].includes(decision)) {
      throw new Error("Decision must be Approved or Rejected.");
    }
    const requestRef = doc(db, "billingRequests", requestId);
    const paymentRef = doc(db, "payments", `billing_request_${requestId}`);
    await runTransaction(db, async (transaction) => {
      const requestSnapshot = await transaction.get(requestRef);
      if (!requestSnapshot.exists()) throw new Error("Billing request was not found.");
      const billingRequest = requestSnapshot.data();
      if (billingRequest.status !== "Pending") {
        throw new Error("This billing request has already been reviewed.");
      }

      const reviewedAt = Date.now();
      transaction.update(requestRef, {
        status: decision,
        reviewedAt,
        reviewedBy: currentUser?.email || "",
        paymentId: decision === "Approved" ? paymentRef.id : "",
      });

      if (decision === "Approved") {
        const direction = billingRequest.requestType === "payout_request"
          ? "courier_to_shipper"
          : "shipper_to_courier";
        const payment = {
          id: paymentRef.id,
          customerId: billingRequest.shipperId,
          customerName: billingRequest.customerName,
          amount: billingRequest.amount,
          paymentMethod: billingRequest.paymentMethod,
          paymentDate: new Date().toISOString().slice(0, 10),
          reference: billingRequest.reference || `Billing request ${requestId}`,
          invoiceAllocations: [],
          direction,
          source: "billing_request",
          billingRequestId: requestId,
          status: "Posted",
          createdAt: reviewedAt,
          createdBy: currentUser?.email || "",
          shipperId: billingRequest.shipperId,
          shipperAccount: billingRequest.shipperAccount || "",
          shipperEmail: billingRequest.shipperEmail || "",
          shipperUid: billingRequest.shipperUid || "",
        };
        transaction.set(paymentRef, payment);
        const ledgerEntry = createPaymentLedgerEntry(payment, paymentRef.id, customers);
        if (ledgerEntry) {
          transaction.set(doc(db, "billingLedger", `payment_${paymentRef.id}`), ledgerEntry);
        }
      }
    });
    return { requestId, decision };
  };

  const submitParcelAdviceRequest = async (requestData) => {
    if (userRole !== "client") throw new Error("Only shipper accounts can submit parcel advice.");
    if (!currentShipper?._docId || !currentUser?.uid || !currentUser?.email) {
      throw new Error("Your shipper account could not be verified. Please sign in again.");
    }

    const submittedTrackingIds = (Array.isArray(requestData.trackingIds) ? requestData.trackingIds : [])
      .map((trackingId) => String(trackingId || "").trim())
      .filter(Boolean);
    if (submittedTrackingIds.some((trackingId) => trackingId.length > 64)) {
      throw new Error("Each tracking ID must be 64 characters or fewer.");
    }
    const uniqueTrackingIds = new Map();
    submittedTrackingIds.forEach((trackingId) => {
      const key = trackingId.toUpperCase();
      if (!uniqueTrackingIds.has(key)) uniqueTrackingIds.set(key, trackingId);
    });
    const trackingIds = [...uniqueTrackingIds.values()];
    if (trackingIds.length < 1 || trackingIds.length > 50) {
      throw new Error("Enter between 1 and 50 tracking IDs.");
    }
    const allowedActions = ["Redeliver", "Return to sender", "Hold at branch", "Change delivery address", "Other"];
    if (!allowedActions.includes(requestData.requestedAction)) {
      throw new Error("Select a valid parcel action.");
    }
    const instructions = String(requestData.instructions || "").trim();
    if (!instructions || instructions.length > 1000) {
      throw new Error("Enter instructions for the admin (up to 1,000 characters).");
    }

    const requestRef = doc(collection(db, "parcelAdviceRequests"));
    await setDoc(requestRef, {
      shipperId: currentShipper._docId,
      shipperAccount: String(currentShipper.accNum || ""),
      shipperEmail: String(currentShipper.email || currentUser.email).trim(),
      shipperUid: currentUser.uid,
      customerName: String(currentShipper.company || currentShipper.name || "Shipper"),
      trackingIds,
      requestedAction: requestData.requestedAction,
      instructions,
      status: "Pending",
      requestedAt: Date.now(),
    });
    return { requestId: requestRef.id };
  };

  const reviewParcelAdviceRequest = async (requestId, status, adminNote = "") => {
    if (userRole !== "admin") throw new Error("Only an admin can review parcel advice.");
    if (!["In Progress", "Completed", "Rejected"].includes(status)) {
      throw new Error("Select a valid parcel advice status.");
    }
    const note = String(adminNote || "").trim();
    if (note.length > 500) throw new Error("Admin note must be 500 characters or fewer.");

    const requestRef = doc(db, "parcelAdviceRequests", requestId);
    await runTransaction(db, async (transaction) => {
      const requestSnapshot = await transaction.get(requestRef);
      if (!requestSnapshot.exists()) throw new Error("Parcel advice request was not found.");
      const parcelAdviceRequest = requestSnapshot.data();
      if (!["Pending", "In Progress"].includes(parcelAdviceRequest.status)) {
        throw new Error("This parcel advice request is already closed.");
      }

      transaction.update(requestRef, {
        status,
        adminNote: note,
        reviewedAt: Date.now(),
        reviewedBy: currentUser?.email || "",
      });
    });
    return { requestId, status };
  };

  const backfillBillingLedger = async () => {
    if (userRole !== "admin") throw new Error("Only an admin can sync the billing ledger.");
    const entries = [];
    let skippedInvoiceCount = 0;
    let skippedPaymentCount = 0;
    const [invoiceSnapshot, paymentSnapshot, customerSnapshot, ledgerSnapshot] = await Promise.all([
      getDocs(collection(db, "invoices")),
      getDocs(collection(db, "payments")),
      getDocs(collection(db, "customers")),
      getDocs(collection(db, "billingLedger")),
    ]);
    const sourceInvoices = invoiceSnapshot.docs.map((snapshot) => ({
      _docId: snapshot.id,
      ...snapshot.data(),
    }));
    const sourcePayments = paymentSnapshot.docs.map((snapshot) => ({
      _docId: snapshot.id,
      ...snapshot.data(),
    }));
    const sourceCustomers = customerSnapshot.docs.map((snapshot) => ({
      _docId: snapshot.id,
      ...snapshot.data(),
    }));
    const existingEntries = ledgerSnapshot.docs.map((snapshot) => ({
      _docId: snapshot.id,
      ...snapshot.data(),
    }));

    sourceInvoices.forEach((invoice) => {
      const invoiceId = invoice._docId || invoice.id;
      if (!invoiceId) {
        skippedInvoiceCount++;
        return;
      }
      const hasExistingEntry = existingEntries.some(
        (entry) => entry.sourceType === "invoice" && String(entry.sourceId) === String(invoiceId)
      );
      if (!isIssuedInvoice(invoice) && !hasExistingEntry) return;
      const ledgerEntry = createInvoiceLedgerEntry(invoice, invoiceId, sourceCustomers, hasExistingEntry);
      if (ledgerEntry) entries.push([`invoice_${invoiceId}`, ledgerEntry]);
      else if (isIssuedInvoice(invoice)) skippedInvoiceCount++;
    });
    sourcePayments.forEach((payment) => {
      const paymentId = payment._docId || payment.id;
      if (!paymentId) {
        skippedPaymentCount++;
        return;
      }
      const hasExistingEntry = existingEntries.some(
        (entry) => entry.sourceType === "payment" && String(entry.sourceId) === String(paymentId)
      );
      if (!isPostedPayment(payment) && !hasExistingEntry) return;
      const ledgerEntry = createPaymentLedgerEntry(payment, paymentId, sourceCustomers);
      if (ledgerEntry) entries.push([`payment_${paymentId}`, ledgerEntry]);
      else if (isPostedPayment(payment)) skippedPaymentCount++;
    });

    for (let start = 0; start < entries.length; start += 200) {
      const batch = writeBatch(db);
      entries.slice(start, start + 200).forEach(([entryId, entry]) => {
        batch.set(doc(db, "billingLedger", entryId), entry);
      });
      await batch.commit();
    }

    return {
      invoiceCount: sourceInvoices.length,
      paymentCount: sourcePayments.length,
      skippedInvoiceCount,
      skippedPaymentCount,
    };
  };

  // Credit Notes
  const addCreditNote = async (creditNoteData) => {
    const newCreditNote = {
      id: "CN-" + Math.floor(1000 + Math.random() * 8999),
      invoiceId: creditNoteData.invoiceId,
      customerId: creditNoteData.customerId,
      customerName: creditNoteData.customerName,
      amount: parseFloat(creditNoteData.amount) || 0,
      reason: creditNoteData.reason,
      status: "Draft",
      createdAt: Date.now(),
      createdBy: currentUser?.email || "admin",
    };
    await addDoc(collection(db, "creditNotes"), newCreditNote);
    await logActivity({
      actionType: "CREATE",
      objectType: "CreditNote",
      objectId: newCreditNote.id,
      objectRepr: newCreditNote.id,
      details: newCreditNote,
    });
    return newCreditNote;
  };

  // Debit Notes
  const addDebitNote = async (debitNoteData) => {
    const newDebitNote = {
      id: "DN-" + Math.floor(1000 + Math.random() * 8999),
      invoiceId: debitNoteData.invoiceId,
      customerId: debitNoteData.customerId,
      customerName: debitNoteData.customerName,
      amount: parseFloat(debitNoteData.amount) || 0,
      reason: debitNoteData.reason,
      status: "Draft",
      createdAt: Date.now(),
      createdBy: currentUser?.email || "admin",
    };
    await addDoc(collection(db, "debitNotes"), newDebitNote);
    await logActivity({
      actionType: "CREATE",
      objectType: "DebitNote",
      objectId: newDebitNote.id,
      objectRepr: newDebitNote.id,
      details: newDebitNote,
    });
    return newDebitNote;
  };

  // COD Settlements
  const createCodSettlement = async (settlementData) => {
    const settlementShipper = customers.find((customer) =>
      customer._docId === settlementData.shipperId ||
      customer.accNum === settlementData.shipperAccount
    );
    const newSettlement = {
      id: "COD-" + Math.floor(1000 + Math.random() * 8999),
      shipperId: settlementData.shipperId,
      shipperAccount: settlementData.shipperAccount || settlementShipper?.accNum || "",
      shipperEmail: settlementData.shipperEmail || settlementShipper?.email?.toLowerCase() || "",
      shipperName: settlementData.shipperName,
      periodFrom: settlementData.periodFrom,
      periodTo: settlementData.periodTo,
      totalCOD: parseFloat(settlementData.totalCOD) || 0,
      totalCharges: parseFloat(settlementData.totalCharges) || 0,
      netPayable: parseFloat(settlementData.netPayable) || 0,
      shipmentCount: settlementData.shipmentCount || 0,
      status: "Pending",
      createdAt: Date.now(),
      createdBy: currentUser?.email || "admin",
    };
    await addDoc(collection(db, "codSettlements"), newSettlement);
    await logActivity({
      actionType: "CREATE",
      objectType: "CODSettlement",
      objectId: newSettlement.id,
      objectRepr: newSettlement.id,
      details: newSettlement,
    });
    return newSettlement;
  };

  const updateCodSettlement = async (docId, updatedData) => {
    await updateDoc(doc(db, "codSettlements", docId), updatedData);
    await logActivity({
      actionType: "UPDATE",
      objectType: "CODSettlement",
      objectId: docId,
      objectRepr: docId,
      details: { fields: Object.keys(updatedData) },
    });
  };

  // ── Credit / Debit Note status updates ────────────────────────────────────
  const updateCreditNoteStatus = async (docId, status) => {
    await updateDoc(doc(db, "creditNotes", docId), { status });
    await logActivity({
      actionType: "UPDATE",
      objectType: "CreditNote",
      objectId: docId,
      objectRepr: docId,
      details: { status },
    });
  };

  const updateDebitNoteStatus = async (docId, status) => {
    await updateDoc(doc(db, "debitNotes", docId), { status });
    await logActivity({
      actionType: "UPDATE",
      objectType: "DebitNote",
      objectId: docId,
      objectRepr: docId,
      details: { status },
    });
  };

  // ── Manual timeline event (admin adds a tracking update without status change) ──
  const addTimelineEvent = async (shipmentId, { title, note = "" } = {}) => {
    if (userRole !== "admin") {
      throw new Error("Only an admin can add tracking events.");
    }
    const shipment = shipments.find((s) => s.id === shipmentId) ||
      findShipmentByTrackingId(shipments, shipmentId);
    if (!shipment || !shipment._docId) {
      throw new Error(`Shipment ${shipmentId} could not be found.`);
    }
    const nowStr = `${getFormattedDate()}, ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
    const event = {
      t: title || "Tracking Update",
      d: nowStr,
      done: true,
      note: note || "",
      ts: Date.now(),
      manual: true,
    };
    const timeline = [...(Array.isArray(shipment.timeline) ? shipment.timeline : []), event];
    await updateDoc(doc(db, "shipments", shipment._docId), { timeline });
    await logActivity({
      actionType: "UPDATE",
      objectType: "Shipment",
      objectId: shipment.id,
      objectRepr: shipment.id,
      details: { timelineEvent: event },
    });
    return event;
  };

  // ── Rider Cash Settlements ────────────────────────────────────────────────
  const createRiderSettlement = async (settlementData) => {
    const newSettlement = {
      id: "RS-" + Math.floor(1000 + Math.random() * 8999),
      riderName: settlementData.riderName,
      riderPhone: settlementData.riderPhone || "",
      date: settlementData.date || getFormattedDate(),
      expectedCOD: parseFloat(settlementData.expectedCOD) || 0,
      submittedCash: parseFloat(settlementData.submittedCash) || 0,
      shortage: parseFloat(settlementData.shortage) || 0,
      parcelCount: settlementData.parcelCount || 0,
      shipmentIds: settlementData.shipmentIds || [],
      status: "Pending",
      depositRef: settlementData.depositRef || "",
      notes: settlementData.notes || "",
      createdAt: Date.now(),
      createdBy: currentUser?.email || "admin",
    };
    await addDoc(collection(db, "riderSettlements"), newSettlement);
    await logActivity({
      actionType: "CREATE",
      objectType: "RiderSettlement",
      objectId: newSettlement.id,
      objectRepr: newSettlement.id,
      details: newSettlement,
    });
    return newSettlement;
  };

  const updateRiderSettlement = async (docId, updatedData) => {
    await updateDoc(doc(db, "riderSettlements", docId), updatedData);
    await logActivity({
      actionType: "UPDATE",
      objectType: "RiderSettlement",
      objectId: docId,
      objectRepr: docId,
      details: { fields: Object.keys(updatedData) },
    });
  };

  // ── 6. TICKETS MUTATIONS ──────────────────────────────────────────────────

  const addTicket = async (ticketData) => {
    const id = "TCK-" + Math.floor(400 + Math.random() * 99);
    const newTicket = {
      id,
      subj: ticketData.subj,
      status: "Pending",
      date: getFormattedDate(),
      replies: [],
      createdByRole: userRole,
      customerUid: currentUser?.uid || "",
      customerEmail: currentUser?.email?.toLowerCase() || "",
      customerAccNum: currentShipper?.accNum || "",
      customerName: currentShipper?.company || currentShipper?.name || currentUser?.displayName || "",
    };
    await addDoc(collection(db, "tickets"), newTicket);
    await addNotification(`Opened support ticket ${id}`);
    await logActivity({
      actionType: "CREATE",
      objectType: "Ticket",
      objectId: id,
      objectRepr: newTicket.subj,
      details: { subject: newTicket.subj },
    });
    return newTicket;
  };

  const updateTicketStatus = async (id, status, replyText = null) => {
    const ticket = tickets.find((t) => t.id === id);
    if (!ticket || !ticket._docId) return;

    const updates = userRole === "admin" ? { status } : {};
    if (replyText) {
      const existingReplies = ticket.replies || [];
      updates.replies = [
        ...existingReplies,
        {
          text: replyText,
          sender: userRole === "admin" ? "Support Agent" : "Customer Agent",
          time: new Date().toLocaleTimeString(),
          senderUid: currentUser?.uid || "",
        },
      ];
    }
    if (Object.keys(updates).length === 0) return;
    await updateDoc(doc(db, "tickets", ticket._docId), updates);
    await addNotification(`Support ticket ${id} updated to ${status}`);
    await logActivity({
      actionType: "UPDATE",
      objectType: "Ticket",
      objectId: id,
      objectRepr: ticket.subj,
      details: { status, replied: Boolean(replyText) },
    });
  };

  // ── 6. SETTINGS & PROFILE ─────────────────────────────────────────────────

  const updateSettings = async (newSettings) => {
    await setDoc(doc(db, "settings", "global"), { ...settings, ...newSettings }, { merge: true });
    await addNotification("Branding and workspace settings saved.");
    await logActivity({
      actionType: "UPDATE",
      objectType: "Settings",
      objectId: "global",
      objectRepr: settings.companyName || "Workspace",
      details: { fields: Object.keys(newSettings) },
    });
  };

  const updateProfile = async (newProfile) => {
    await setDoc(doc(db, "profile", "admin"), { ...profile, ...newProfile }, { merge: true });
    await addNotification("Operations profile updated.");
    await logActivity({
      actionType: "UPDATE",
      objectType: "Profile",
      objectId: "admin",
      objectRepr: "Admin Profile",
      details: { fields: Object.keys(newProfile) },
    });
  };

  // ── 7. COMPUTED LIVE STATS ────────────────────────────────────────────────

  const activeShipments = userRole === "admin" ? shipments : userShipments;

  const stats = (() => {
    const totalOrders = activeShipments.length;
    const deliveredCount = activeShipments.filter((s) => s.status === "Delivered").length;
    const inTransitCount = activeShipments.filter(
      (s) => ACTIVE_SHIPMENT_STATUSES.includes(s.status) && !RETURN_SHIPMENT_STATUSES.includes(s.status)
    ).length;
    const returnedCount = activeShipments.filter(
      (s) => RETURN_SHIPMENT_STATUSES.includes(s.status)
    ).length;
    const pendingPickupCount = pickups.filter(
      (p) => p.status === "Scheduled" || p.status === "Assigned"
    ).length;

    let codPendingVal = 0;
    let codCollectedVal = 0;
    activeShipments.forEach((s) => {
      const amt = parseInt((s.cod || "0").replace(/[^\d]/g, "")) || 0;
      if (s.status === "Delivered") codCollectedVal += amt;
      else if (
        !RETURN_SHIPMENT_STATUSES.includes(s.status) &&
        !["Cancelled", "Cancellation Requested", "Parcel Lost", "Shipment Closed"].includes(s.status)
      ) codPendingVal += amt;
    });

    const baseFarePerShipment = 180;
    const totalRevenueVal = activeShipments.length * baseFarePerShipment + codCollectedVal * 0.02;
    const onTimeRate = totalOrders > 0 ? Math.round(((deliveredCount + inTransitCount) / totalOrders) * 100) : 0;
    const codTotalSettlements = invoices.filter((i) => i.status === "Paid").length;

    return {
      totalOrders: totalOrders.toLocaleString(),
      delivered: deliveredCount.toLocaleString(),
      inTransit: inTransitCount.toLocaleString(),
      pendingPickups: pendingPickupCount.toLocaleString(),
      returned: returnedCount.toLocaleString(),
      codPending: formatFullRupees(codPendingVal),
      codCollected: formatFullRupees(codCollectedVal),
      totalRevenue: formatRupees(Math.round(totalRevenueVal)),
      onTimeRate,
      codPendingRaw: codPendingVal,
      codCollectedRaw: codCollectedVal,
      codTotalSettlements,
    };
  })();

  // ── 8. PURE DYNAMIC CHART DATA (NO MOCK NUMBERS) ──────────────────────────

  const chartData = (() => {
    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const currentMonthIdx = new Date().getMonth();
    const last7Months = [];

    for (let i = 6; i >= 0; i--) {
      const idx = (currentMonthIdx - i + 12) % 12;
      last7Months.push(monthNames[idx]);
    }

    const monthlyShipments = last7Months.map((m) => {
      const monthShipments = activeShipments.filter((s) => s.date && s.date.includes(m));
      return {
        m,
        shipments: monthShipments.length,
        delivered: monthShipments.filter((s) => s.status === "Delivered").length,
      };
    });

    const revenueData = last7Months.map((m) => {
      const monthShipments = activeShipments.filter((s) => s.date && s.date.includes(m));
      let monthRev = monthShipments.length * 180;
      monthShipments.forEach((s) => {
        if (s.status === "Delivered") {
          const amt = parseInt((s.cod || "0").replace(/[^\d]/g, "")) || 0;
          monthRev += amt * 0.02;
        }
      });
      return {
        m,
        revenue: Math.round(monthRev / 1000),
      };
    });

    const delivered = activeShipments.filter((s) => s.status === "Delivered").length;
    const inTransit = activeShipments.filter(
      (s) => ACTIVE_SHIPMENT_STATUSES.includes(s.status) && !RETURN_SHIPMENT_STATUSES.includes(s.status)
    ).length;
    const pending = activeShipments.filter((s) => PICKUP_WAITING_STATUSES.includes(s.status)).length;
    const returned = activeShipments.filter((s) => RETURN_SHIPMENT_STATUSES.includes(s.status)).length;
    const other = activeShipments.filter((shipment) =>
      shipment.status !== "Delivered" &&
      !ACTIVE_SHIPMENT_STATUSES.includes(shipment.status) &&
      !PICKUP_WAITING_STATUSES.includes(shipment.status) &&
      !RETURN_SHIPMENT_STATUSES.includes(shipment.status)
    ).length;

    const statusPie = [
      { name: "Delivered", value: delivered, color: "#16A34A" },
      { name: "In Transit", value: inTransit, color: settings.accentColor || "#F4C430" },
      { name: "Pending", value: pending, color: "#2563EB" },
      { name: "Returned", value: returned, color: "#DC2626" },
      { name: "Other", value: other, color: "#64748B" },
    ];

    return { monthlyShipments, revenueData, statusPie };
  })();

  return (
    <AppContext.Provider
      value={{
        // State
        shipments,
        userShipments,
        shipmentsLoading,
        currentUser,
        currentShipper,
        customers,
        thirdPartyRiders,
        deliverySheets,
        returnSheets,
        pickups,
        invoices,
        invoiceParcels,
        invoiceAttachments,
        tickets,
        areas,
        settings,
        profile,
        notifications,
        activityLogs,
        userRole,
        setUserRole,
        firestoreError,
        // Finance State
        rateCards,
        shipmentCharges,
        payments,
        billingLedger,
        billingRequests,
        parcelAdviceRequests,
        creditNotes,
        debitNotes,
        codSettlements,
        riderSettlements,
        // Mutations
        addNotification,
        logActivity,
        showAppToast,
        addShipment,
        addBulkShipments,
        updateShipmentStatus,
        updateShipmentsStatus,
        updateShipmentDetails,
        markShipmentsPickedUp,
        markShipmentsArrived,
        deleteShipment,
        addThirdPartyRider,
        updateThirdPartyRider,
        createDeliverySheet,
        updateDeliverySheet,
        createReturnSheet,
        updateReturnSheet,
        updateReturnSheetParcelStatus,
        releaseCOD,
        adminUpdateShipment,
        addPickup,
        updatePickupStatus,
        deletePickup,
        addCustomer,
        addShipper,
        updateCustomer,
        deleteCustomer,
        generateInvoice,
        updateInvoiceStatus,
        deleteInvoice,
        approveInvoice,
        issueInvoice,
        // New Invoice Functions
        createInvoice,
        updateInvoice,
        updateInvoicePaymentStatus,
        bulkInvoiceAction,
        addInvoiceAttachment,
        // Finance Mutations
        addRateCard,
        updateRateCard,
        deleteRateCard,
        calculateShipmentCharges,
        createShipmentCharge,
        updateShipmentCharge,
        addPayment,
        submitBillingRequest,
        reviewBillingRequest,
        submitParcelAdviceRequest,
        reviewParcelAdviceRequest,
        backfillBillingLedger,
        addCreditNote,
        addDebitNote,
        updateCreditNoteStatus,
        updateDebitNoteStatus,
        addTimelineEvent,
        createRiderSettlement,
        updateRiderSettlement,
        createCodSettlement,
        updateCodSettlement,
        addTicket,
        updateTicketStatus,
        updateSettings,
        updateProfile,
        // Computed
        stats,
        chartData,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}
