import { findShipmentByTrackingId, normalizeTrackingKey, shipmentMatchesTracking } from "./trackingBind";

// Flax Couriers brand tokens
export const NAVY = "#0A2342";
export const NAVY_LIGHT = "#123566";
export const NAVY_SOFT = "#16305A";
export const YELLOW = "#F4C430";
export const YELLOW_DEEP = "#DDA80E";
export const BRAND_LOGO_URL = "/logo.png";

// Official company contact details (public website, invoices, PDFs)
export const COMPANY_ADDRESS = "Office # 431 / C, P.E.C.H.S Block 2, Tariq Road, Karachi";
export const COMPANY_PHONES = ["+92 31-1234-8744", "+92 341-790117"];
export const COMPANY_PHONE_DISPLAY = COMPANY_PHONES.join(" · ");
export const COMPANY_EMAIL = "flaxcouriers@gmail.com";

export const SHIPMENT_STATUSES = [
  "Pending",
  "Booked",
  "Confirmed",
  "Pickup Scheduled",
  "Pickup Assigned",
  "Picked Up",
  "Pickup Failed",
  "Received at Origin Hub",
  "In Transit",
  "Arrived at Transit Hub",
  "Departed from Transit Hub",
  "Arrived at Destination Hub",
  "Received at Destination Hub",
  "Processing",
  "On Hold",
  "Dispatched",
  "Out for Delivery",
  "Delivery in Progress",
  "Delivered",
  "Delivery Attempted",
  "Re-attempt",
  "Customer Not Available",
  "Call Not Answering",
  "Phone Switched Off",
  "Customer Unreachable",
  "Customer Refused",
  "Delivery Refused",
  "Wrong Address",
  "Incomplete Address",
  "Address Not Found",
  "Premises Closed",
  "Customer Requested Reschedule",
  "Customer Requested Re-attempt",
  "COD Not Available",
  "Payment Refused",
  "Delivery Failed",
  "Partial Delivery",
  "Wrong Parcel",
  "Parcel Damaged",
  "Parcel Lost",
  "Shipment Delayed",
  "Shipment Misrouted",
  "Area Not Serviceable",
  "Delivery Suspended",
  "Return Initiated",
  "Return in Transit",
  "Return to Origin (RTO)",
  "Returned to Shipper",
  "Return Delivered",
  "Cancelled",
  "Cancellation Requested",
  "Exchange Requested",
  "Exchange in Transit",
  "Exchange Delivered",
  "Ready for Self-Pickup",
  "Self-Picked Up",
  "Pending Investigation",
  "Exception",
  "Shipment Closed",
];

export const LEGACY_SHIPMENT_STATUSES = ["Pending Pickup", "Returned"];
export const SHIPMENT_STATUS_OPTIONS = [...SHIPMENT_STATUSES, ...LEGACY_SHIPMENT_STATUSES];

export const SHEET_IN_PROGRESS_STATUSES = ["Out for Delivery", "Delivery in Progress"];

export const PICKUP_WAITING_STATUSES = [
  "Pending",
  "Booked",
  "Confirmed",
  "Pickup Scheduled",
  "Pickup Assigned",
  "Pickup Failed",
  "Pending Pickup",
];

export const ARRIVAL_WAITING_STATUSES = [
  "Picked Up",
  "Received at Origin Hub",
  "In Transit",
  "Arrived at Transit Hub",
  "Departed from Transit Hub",
];

export const ARRIVAL_SCANNABLE_STATUSES = [
  ...PICKUP_WAITING_STATUSES,
  ...ARRIVAL_WAITING_STATUSES,
];

export const ACTIVE_SHIPMENT_STATUSES = [
  "Picked Up",
  "Received at Origin Hub",
  "In Transit",
  "Arrived at Transit Hub",
  "Departed from Transit Hub",
  "Arrived at Destination Hub",
  "Received at Destination Hub",
  "Dispatched",
  "Out for Delivery",
  "Delivery in Progress",
  "Delivery Attempted",
  "Re-attempt",
  "Return Initiated",
  "Return in Transit",
  "Exchange in Transit",
  "Shipment Delayed",
  "Shipment Misrouted",
];

export const RETURN_SHIPMENT_STATUSES = [
  "Return Initiated",
  "Return in Transit",
  "Return to Origin (RTO)",
  "Returned to Shipper",
  "Return Delivered",
  "Returned",
];

export const FAILED_DELIVERY_STATUSES = [
  "Delivery Attempted",
  "Re-attempt",
  "Customer Not Available",
  "Call Not Answering",
  "Phone Switched Off",
  "Customer Unreachable",
  "Customer Refused",
  "Delivery Refused",
  "Wrong Address",
  "Incomplete Address",
  "Address Not Found",
  "Premises Closed",
  "COD Not Available",
  "Payment Refused",
  "Delivery Failed",
  "Partial Delivery",
  "Wrong Parcel",
  "Parcel Damaged",
  "Parcel Lost",
  "Area Not Serviceable",
  "Delivery Suspended",
  "Exception",
];

export const DELIVERY_ASSIGNABLE_STATUSES = [
  "Pending",
  "Booked",
  "Confirmed",
  "Pickup Scheduled",
  "Pickup Assigned",
  "Picked Up",
  "Pickup Failed",
  "Received at Origin Hub",
  "In Transit",
  "Arrived at Transit Hub",
  "Departed from Transit Hub",
  "Arrived at Destination Hub",
  "Received at Destination Hub",
  "Processing",
  "On Hold",
  "Dispatched",
  "Out for Delivery",
  "Delivery in Progress",
  "Delivery Attempted",
  "Re-attempt",
  "Customer Not Available",
  "Call Not Answering",
  "Phone Switched Off",
  "Customer Unreachable",
  "Customer Refused",
  "Delivery Refused",
  "Wrong Address",
  "Incomplete Address",
  "Address Not Found",
  "Premises Closed",
  "Customer Requested Reschedule",
  "Customer Requested Re-attempt",
  "COD Not Available",
  "Delivery Failed",
  "Partial Delivery",
  "Shipment Delayed",
  "Shipment Misrouted",
  "Pending Pickup",
];

export const DELIVERY_SHEET_OUTCOME_STATUSES = [
  "Out for Delivery",
  "Delivery in Progress",
  "Delivered",
  "Delivery Attempted",
  "Re-attempt",
  "Customer Not Available",
  "Call Not Answering",
  "Phone Switched Off",
  "Customer Unreachable",
  "Customer Refused",
  "Delivery Refused",
  "Wrong Address",
  "Incomplete Address",
  "Address Not Found",
  "Premises Closed",
  "Customer Requested Reschedule",
  "Customer Requested Re-attempt",
  "COD Not Available",
  "Payment Refused",
  "Delivery Failed",
  "Partial Delivery",
  "Wrong Parcel",
  "Parcel Damaged",
  "Parcel Lost",
  "Area Not Serviceable",
  "Delivery Suspended",
  "Return Initiated",
  "Return in Transit",
  "Return to Origin (RTO)",
  "Returned to Shipper",
  "Return Delivered",
  "Exception",
];

export const RETURN_SHEET_OUTCOME_STATUSES = [
  "Return Initiated",
  "Return in Transit",
  "Return to Origin (RTO)",
  "Returned to Shipper",
  "Return Delivered",
];

export const RETURN_SHEET_ASSIGNABLE_STATUSES = [
  ...FAILED_DELIVERY_STATUSES,
  "Return Initiated",
  "Return in Transit",
  "Return to Origin (RTO)",
];

export const RETURN_SHEET_FINAL_STATUSES = [
  "Returned to Shipper",
  "Return Delivered",
  "Returned",
];

export const SHIPMENT_STATUS_PROGRESS = {
  Pending: 0,
  Booked: 0,
  Confirmed: 0,
  "Pickup Scheduled": 0,
  "Pickup Assigned": 0,
  "Pickup Failed": 0,
  "Pending Pickup": 0,
  "Picked Up": 1,
  "Received at Origin Hub": 2,
  "In Transit": 2,
  "Arrived at Transit Hub": 2,
  "Departed from Transit Hub": 2,
  "Arrived at Destination Hub": 2,
  "Received at Destination Hub": 2,
  Processing: 2,
  "On Hold": null,
  "Shipment Delayed": 2,
  "Shipment Misrouted": 2,
  Dispatched: 3,
  "Out for Delivery": 4,
  "Delivery in Progress": 4,
  "Delivery Attempted": 4,
  "Re-attempt": 4,
  "Customer Not Available": 4,
  "Call Not Answering": 4,
  "Phone Switched Off": 4,
  "Customer Unreachable": 4,
  "Customer Refused": 4,
  "Delivery Refused": 4,
  "Wrong Address": 4,
  "Incomplete Address": 4,
  "Address Not Found": 4,
  "Premises Closed": 4,
  "Customer Requested Reschedule": 4,
  "Customer Requested Re-attempt": 4,
  "COD Not Available": 4,
  "Payment Refused": 4,
  "Delivery Failed": 4,
  "Partial Delivery": 4,
  "Wrong Parcel": 4,
  "Parcel Damaged": 4,
  "Parcel Lost": 4,
  "Area Not Serviceable": 4,
  "Delivery Suspended": 4,
  "Ready for Self-Pickup": 4,
  Delivered: 5,
  "Return Initiated": 5,
  "Return in Transit": 5,
  "Return to Origin (RTO)": 5,
  "Exchange Requested": 5,
  "Exchange in Transit": 5,
  "Returned to Shipper": 6,
  "Return Delivered": 6,
  "Exchange Delivered": 6,
  "Self-Picked Up": 6,
  Cancelled: 6,
  "Cancellation Requested": null,
  "Pending Investigation": null,
  Exception: null,
  "Shipment Closed": 6,
  Returned: 6,
};

export const getShipmentStatusProgress = (status) =>
  Object.prototype.hasOwnProperty.call(SHIPMENT_STATUS_PROGRESS, status)
    ? SHIPMENT_STATUS_PROGRESS[status]
    : null;

export const getShipmentProgress = (shipment) => {
  const timelineProgress = (Array.isArray(shipment.timeline) ? shipment.timeline : []).reduce((progress, event) => {
    if (!event.done) return progress;
    return Math.max(progress, getShipmentStatusProgress(event.t) ?? 0);
  }, 0);
  return Math.max(
    Number(shipment.statusProgress) || 0,
    getShipmentStatusProgress(shipment.status) ?? 0,
    timelineProgress
  );
};

const TIMELINE_MONTH_INDEX = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
  jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
};

// Best-effort parse of legacy timeline date strings ("Nov 20, 06:37 PM",
// "Nov. 8, 2026, 5:26 p.m.", "11/23/2026, 4:01:24 PM") into epoch ms.
export const parseTimelineDate = (raw) => {
  if (!raw || typeof raw !== "string") return null;
  const direct = Date.parse(raw);
  if (!Number.isNaN(direct)) return direct;
  const m = /^([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:,?\s+(\d{4}))?,?\s+(.+)$/.exec(raw.trim());
  if (!m) return null;
  const month = TIMELINE_MONTH_INDEX[m[1].slice(0, 3).toLowerCase()];
  if (month === undefined) return null;
  const year = m[3] ? Number(m[3]) : new Date().getFullYear();
  const normalized = `${m[1].replace(/\./g, "")} ${m[2]}, ${year} ${m[4].replace(/\./g, "")}`;
  const parsed = Date.parse(normalized);
  return Number.isNaN(parsed) ? null : parsed;
};

// Sort tracking events newest → oldest. Events with a numeric `ts` sort by it;
// legacy events fall back to parsing their display date; unparseable/pending
// entries are treated as oldest and sink to the bottom. Also deduplicates
// events by status, keeping only the most recent entry for each status.
export const sortTimelineEvents = (events) => {
  if (!Array.isArray(events)) return [];
  const deduped = new Map();
  events.forEach((event, index) => {
    const time = Number.isFinite(event?.ts) ? event.ts : parseTimelineDate(event?.d);
    const existing = deduped.get(event.t);
    // Keep the event with the latest timestamp for each status
    if (!existing || (time != null && (existing.time == null || time > existing.time))) {
      deduped.set(event.t, { event, time, index });
    }
  });
  return Array.from(deduped.values())
    .sort((a, b) => {
      const at = a.time;
      const bt = b.time;
      if (at == null && bt == null) return b.index - a.index;
      if (at == null) return 1;
      if (bt == null) return -1;
      if (at !== bt) return bt - at;
      return b.index - a.index;
    })
    .map((item) => item.event);
};

// Prioritized shipment lookup for tracking: exact FLX ID → externalRef (Courier Tracking ID) →
// Shopify IDs → receiver phone → partial ID match → consignee name. Returns null when nothing matches.
export const findShipmentByQuery = (shipments, query) => {
  const list = Array.isArray(shipments) ? shipments : [];
  const q = String(query || "").trim();
  if (!q) return null;
  const qLower = q.toLowerCase();

  // 1. Exact FLX ID match (case-insensitive)
  const byId = list.find((s) => String(s.id || "").toLowerCase() === qLower);
  if (byId) return byId;

  // 2. ExternalRef (Courier Tracking ID) match
  const byExternalRef = list.find((s) => String(s.externalRef || "").toLowerCase() === qLower);
  if (byExternalRef) return byExternalRef;

  // 3. Shopify tracking ID match
  const byShopifyId = list.find((s) => String(s.shopifyTrackingId || "").toLowerCase() === qLower);
  if (byShopifyId) return byShopifyId;

  // 4. Shopify order ID match
  const byOrderId = list.find((s) => String(s.orderId || "").toLowerCase() === qLower);
  if (byOrderId) return byOrderId;

  // 5. API tracking number match
  const byApiTracking = list.find((s) => String(s.apiTrackingNo || "").toLowerCase() === qLower);
  if (byApiTracking) return byApiTracking;

  // 6. Phone number match (7+ digits)
  const digits = q.replace(/\D/g, "");
  if (digits.length >= 7) {
    const byPhone = list.find((s) =>
      String(s.receiverPhone || "").replace(/\D/g, "").includes(digits)
    );
    if (byPhone) return byPhone;
  }

  // 7. Partial ID match (3+ chars) - searches in FLX ID and all aliases
  if (q.length >= 3) {
    const partial = list.find((s) => {
      const id = String(s.id || "").toLowerCase();
      if (id.includes(qLower)) return true;
      // Check aliases
      const aliases = [
        s.externalRef,
        s.shopifyTrackingId,
        s.shopifyId,
        s.orderId,
        s.apiTrackingNo,
        ...(s.trackingAliases || []),
      ];
      return aliases.some((a) => a && String(a).toLowerCase().includes(qLower));
    });
    if (partial) return partial;
  }

  // 8. Consignee name match
  return list.find((s) => String(s.cust || "").toLowerCase().includes(qLower)) || null;
};

export const statusStyle = (status) => {
  const legacyStyles = {
    Released: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    Scheduled: "bg-blue-50 text-blue-700 ring-blue-200",
    Assigned: "bg-amber-50 text-amber-700 ring-amber-200",
    Completed: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  };
  if (legacyStyles[status]) return legacyStyles[status];
  if (["Delivered", "Return Delivered", "Exchange Delivered", "Self-Picked Up"].includes(status)) {
    return "bg-emerald-50 text-emerald-700 ring-emerald-200";
  }
  if (["Return Initiated", "Return in Transit", "Return to Origin (RTO)", "Exchange Requested", "Exchange in Transit", "Ready for Self-Pickup", "Pending Investigation"].includes(status)) {
    return "bg-violet-50 text-violet-700 ring-violet-200";
  }
  if (status === "Pickup Failed" || FAILED_DELIVERY_STATUSES.includes(status) || ["Returned to Shipper", "Cancelled", "Cancellation Requested", "Shipment Closed"].includes(status)) {
    return "bg-red-50 text-red-700 ring-red-200";
  }
  if (ACTIVE_SHIPMENT_STATUSES.includes(status) || status === "In Transit") {
    return "bg-amber-50 text-amber-700 ring-amber-200";
  }
  if (["Pending", "Booked", "Confirmed", "Pickup Scheduled", "Pickup Assigned", "Pending Pickup", "Sent"].includes(status)) {
    return "bg-blue-50 text-blue-700 ring-blue-200";
  }
  if (["Paid"].includes(status)) {
    return "bg-emerald-50 text-emerald-700 ring-emerald-200";
  }
  return "bg-slate-100 text-slate-600 ring-slate-200";
};

export const inputCls =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 outline-none transition focus:border-[#F4C430] focus:ring-4 focus:ring-[#F4C430]/20";

// Admin / Courier Operations Navigation (Matching OMS Ledger Reference)
export const ADMIN_NAV_SECTIONS = [
  { section: "DASHBOARD", items: [{ id: "dashboard", label: "Dashboard", icon: "LayoutDashboard" }] },
  {
    section: "BOOKINGS",
    items: [
      { id: "shipments", label: "My Stores Orders", icon: "Package" },
      { id: "create", label: "Create Booking", icon: "PackagePlus" },
      { id: "area", label: "Area", icon: "ClipboardList" },
      { id: "reasons", label: "Reasons List", icon: "FileText" },
      { id: "pickup-sheet", label: "Pickup Sheet", icon: "ClipboardList" },
      { id: "track", label: "Parcel Status Tracking", icon: "PackageSearch" },
      { id: "pickups", label: "Dispatch Drivers & Pickups", icon: "Truck" },
    ],
  },
  {
    section: "THIRD PARTY COURIERS",
    items: [
      { id: "third-party-riders", label: "Third-Party Riders", icon: "Users" },
      { id: "delivery-sheets", label: "Delivery Sheets", icon: "ClipboardList" },
      { id: "delivery-status", label: "Delivery Status & Payments", icon: "PackageSearch" },
      { id: "return-sheets", label: "Return Sheets", icon: "ClipboardList" },
    ],
  },
  {
    section: "STORES / ACCOUNTS",
    items: [
      { id: "customers", label: "Shipper Directory & Accounts", icon: "Users" },
      { id: "signup-requests", label: "Signup Requests", icon: "UserPlus" },
      { id: "cod", label: "COD Payout Approvals", icon: "Wallet" },
      { id: "payments", label: "Payments", icon: "Wallet" },
      { id: "invoices", label: "Merchant Invoices", icon: "FileText" },
    ],
  },
  {
    section: "OPERATION",
    items: [
      { id: "reports", label: "Operational Reports", icon: "BarChart3" },
      { id: "activity-logs", label: "Activity Log", icon: "Activity" },
      { id: "parcel-advice", label: "Parcel Advice", icon: "ClipboardList" },
      { id: "api", label: "API & Store Integration", icon: "Plug" },
      { id: "support", label: "Helpdesk Agent Inbox", icon: "LifeBuoy" },
    ],
  },
  {
    section: "SETTINGS",
    items: [
      { id: "settings", label: "Workspace Branding", icon: "Settings" },
      { id: "profile", label: "Admin Profile", icon: "User" },
    ],
  },
];

// Client / Shipper Portal Navigation
export const CLIENT_NAV_SECTIONS = [
  { section: "DASHBOARD", items: [{ id: "dashboard", label: "Merchant Dashboard", icon: "LayoutDashboard" }] },
  {
    section: "BOOKINGS",
    items: [
      { id: "shipments", label: "My Stores Orders", icon: "Package" },
      { id: "create", label: "+ Create Booking", icon: "PackagePlus" },
      { id: "bulk", label: "+ Bulk CSV Booking", icon: "Boxes" },
      { id: "track", label: "Parcel Status Tracking", icon: "PackageSearch" },
      { id: "parcel-advice", label: "Parcel Advice", icon: "ClipboardList" },
      { id: "pickups", label: "Request Warehouse Pickup", icon: "Truck" },
    ],
  },
  {
    section: "STORES / ACCOUNTS",
    items: [
      { id: "cod", label: "My COD Payouts", icon: "Wallet" },
      { id: "billing", label: "Billing", icon: "Wallet" },
      { id: "invoices", label: "My Invoices", icon: "FileText" },
      { id: "reports", label: "Print Load Sheets", icon: "BarChart3" },
      { id: "api", label: "Store API Key", icon: "Plug" },
      { id: "support", label: "Help & Support", icon: "LifeBuoy" },
    ],
  },
  {
    section: "SETTINGS",
    items: [
      { id: "profile", label: "Shipper Profile", icon: "User" },
    ],
  },
];

export const PAGE_TITLES = {
  dashboard: ["Dashboard", "Welcome back — operational overview"],
  shipments: ["Parcel Ledger", "My Stores Orders — Consignment records and dispatch manifests"],
  create: ["Book Parcel", "Create a new consignment"],
  bulk: ["Bulk Booking", "Import batch consignments via CSV"],
  area: ["Area", "Select area to change — Karachi coverage hubs"],
  reasons: ["Reasons List", "Select reasons list to change — Delivery exception reasons"],
  track: ["Track Shipment", "Live tracking & timeline"],
  pickups: ["Pickup Requests", "Driver pickup dispatches"],
  customers: ["Shippers & Merchants", "Manage shipper accounts & credentials"],
  "signup-requests": ["Signup Requests", "Review shipper account applications"],
  cod: ["COD Management", "Cash-on-delivery collections and settlements"],
  billing: ["Billing & Requests", "Review shipper billing requests and account balances"],
  "parcel-advice": ["Parcel Advice", "Review and submit instructions for shipper parcels"],
  payments: ["Payments", "Record and track finance payments"],
  invoices: ["Invoices", "Customer invoice list and management"],
  "invoices/add": ["Add Invoice", "Create a new customer invoice"],
  "invoices/edit": ["Edit Invoice", "Modify an existing customer invoice"],
  reports: ["Reports Suite", "Export operational & load sheet PDFs"],
  "activity-logs": ["User Activity Log", "Audit trail of portal actions"],
  "pickup-sheet": ["Pickup Sheet", "Scan parcels and confirm courier pickup"],
  "third-party-riders": ["Third-Party Riders", "Manage contracted delivery riders"],
  "delivery-sheets": ["Delivery Sheets", "Assign parcels and reconcile delivery runs"],
  "delivery-status": ["Delivery Status & Payments", "Admin override for parcel status and COD payment"],
  "return-sheets": ["Return Sheets", "Assign return parcels and reconcile return runs"],
  api: ["API & Store Integration", "Connect your storefront or ERP"],
  support: ["Support Desk", "Inquiries and issue resolution"],
  settings: ["Workspace Settings", "Branding, preferences and security"],
  profile: ["Account Profile", "Business and contact information"],
};

// ── DASHBOARD: TPL COURIERS (Third-Party Logistics) ─────────────────────────────
export const TPL_COURIERS = [
  { id: "self", name: "Self / Own Fleet", logo: null, active: true },
  { id: "tcs", name: "TCS Courier", logo: "/logos/tcs.png", active: true },
  { id: "leopard", name: "Leopard", logo: "/logos/leopard.png", active: true },
  { id: "postex", name: "PostEx", logo: "/logos/postex.png", active: true },
  { id: "trax", name: "Trax Sonic", logo: "/logos/trax.png", active: true },
];

// ── DASHBOARD: STATUS CONFIG (dynamic cards) ─────────────────────────────────────
export const DASHBOARD_STATUS_CONFIG = [
  { key: "Pending", label: "Unbooked", color: "#94A3B8", icon: "Clock", sort: 1, visible: true },
  { key: "Booked", label: "Booked", color: "#3B82F6", icon: "FileText", sort: 2, visible: true },
  { key: "Pickup Scheduled", label: "Pickup in Progress", color: "#F59E0B", icon: "Truck", sort: 3, visible: true },
  { key: "Picked Up", label: "Picked Up", color: "#10B981", icon: "CheckCircle", sort: 4, visible: true },
  { key: "Received at Origin Hub", label: "Arrived at Warehouse", color: "#8B5CF6", icon: "Package", sort: 5, visible: true },
  { key: "In Transit", label: "Transit to Destination", color: "#6366F1", icon: "Route", sort: 6, visible: true },
  { key: "Arrived at Transit Hub", label: "Arrived at Transit Hub", color: "#EC4899", icon: "MapPin", sort: 7, visible: true },
  { key: "Out for Delivery", label: "Out for Delivery", color: "#F97316", icon: "Navigation", sort: 8, visible: true },
  { key: "Delivery Attempted", label: "Attempted", color: "#EF4444", icon: "AlertTriangle", sort: 9, visible: true },
  { key: "Return Initiated", label: "Return Confirm", color: "#A855F7", icon: "RotateCcw", sort: 10, visible: true },
  { key: "Return in Transit", label: "Return Arrived at Warehouse", color: "#64748B", icon: "Warehouse", sort: 11, visible: true },
  { key: "Return to Origin (RTO)", label: "Return in Process", color: "#78716C", icon: "RefreshCw", sort: 12, visible: true },
  { key: "Returned to Shipper", label: "Return to Shipper", color: "#F43F5E", icon: "ArrowLeft", sort: 13, visible: true },
  { key: "Ready for Self-Pickup", label: "Hold for Self Collection", color: "#FBBF24", icon: "User", sort: 14, visible: true },
  { key: "Cancelled", label: "Claim", color: "#71717A", icon: "AlertCircle", sort: 15, visible: true },
  { key: "Parcel Damaged", label: "Damage & Lost", color: "#DC2626", icon: "AlertOctagon", sort: 16, visible: true },
  { key: "On Hold", label: "Rush", color: "#EAB308", icon: "Zap", sort: 17, visible: true },
  { key: "Exchange Requested", label: "Replacement Arrived", color: "#0891B2", icon: "PackagePlus", sort: 18, visible: true },
  { key: "Exchange Delivered", label: "Replacement Return", color: "#0D9488", icon: "ArrowRight", sort: 19, visible: true },
];

// ── DASHBOARD: AGING BUCKETS ─────────────────────────────────────────────────────
export const AGING_BUCKETS = [
  { key: "0", label: "0-DAY", minDays: 0, maxDays: 0 },
  { key: "1-2", label: "1-2-DAYS", minDays: 1, maxDays: 2 },
  { key: "3-4", label: "3-4-DAYS", minDays: 3, maxDays: 4 },
  { key: "5-6", label: "5-6-DAYS", minDays: 5, maxDays: 6 },
  { key: "7-8", label: "7-8-DAYS", minDays: 7, maxDays: 8 },
  { key: "9+", label: "9+-DAYS", minDays: 9, maxDays: Infinity },
];

// ── DASHBOARD: FINAL STATUSES (exclude from aging) ───────────────────────────────
export const FINAL_STATUSES = new Set([
  "Delivered",
  "Returned to Shipper",
  "Return Delivered",
  "Cancelled",
  "Cancellation Requested",
  "Parcel Lost",
  "Shipment Closed",
  "Self-Picked Up",
  "Exchange Delivered",
]);

// ── DASHBOARD: FORMATTING HELPERS ───────────────────────────────────────────────────
export const formatPKR = (value) => {
  if (value === null || value === undefined) return "PKR 0";
  const num = Number(value);
  if (isNaN(num)) return "PKR 0";
  return new Intl.NumberFormat("en-PK", {
    style: "currency",
    currency: "PKR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(num);
};

export const formatCompactNumber = (value) => {
  if (value === null || value === undefined) return "0";
  const num = Number(value);
  if (isNaN(num)) return "0";
  if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
  if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
  return num.toString();
};

export const getAgingDays = (shipment) => {
  if (!shipment || !shipment.date) return 0;
  const bookedDate = new Date(shipment.date);
  const today = new Date();
  const diffTime = today - bookedDate;
  return Math.floor(diffTime / (1000 * 60 * 60 * 24));
};

export const getAgingBucket = (days) => {
  if (days <= 0) return "0";
  if (days <= 2) return "1-2";
  if (days <= 4) return "3-4";
  if (days <= 6) return "5-6";
  if (days <= 8) return "7-8";
  return "9+";
};
