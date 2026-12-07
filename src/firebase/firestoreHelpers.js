/**
 * firestoreHelpers.js
 * Initializes default settings, profile AND Firebase Auth users if absent.
 * Seeds:
 *   - Firestore: settings/global, profile/admin
 *   - Firebase Auth: ops@flaxcouriers.com, admin@flaxcouriers.com, demo@flaxcouriers.com
 *   - Firestore: demo shipper customer (accNum: 575181)
 */
import { db, secondaryAuth } from "./firebase";
import {
  doc,
  getDoc,
  setDoc,
  collection,
  query,
  where,
  getDocs,
  addDoc,
} from "firebase/firestore";
import {
  createUserWithEmailAndPassword,
  signOut,
  fetchSignInMethodsForEmail,
} from "firebase/auth";

/* ─────────────────────────── DEFAULT VALUES ─────────────────────────── */

const defaultSettings = {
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
  // Dashboard configuration
  dashboard: {
    tplCouriers: [
      { id: "self", name: "Self / Own Fleet", logo: null, active: true },
      { id: "tcs", name: "TCS Courier", logo: "/logos/tcs.png", active: true },
      { id: "leopard", name: "Leopard", logo: "/logos/leopard.png", active: true },
      { id: "postex", name: "PostEx", logo: "/logos/postex.png", active: true },
      { id: "trax", name: "Trax Sonic", logo: "/logos/trax.png", active: true },
    ],
    statusConfig: [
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
    ],
    agingBuckets: [
      { key: "0", label: "0-DAY", minDays: 0, maxDays: 0 },
      { key: "1-2", label: "1-2-DAYS", minDays: 1, maxDays: 2 },
      { key: "3-4", label: "3-4-DAYS", minDays: 3, maxDays: 4 },
      { key: "5-6", label: "5-6-DAYS", minDays: 5, maxDays: 6 },
      { key: "7-8", label: "7-8-DAYS", minDays: 7, maxDays: 8 },
      { key: "9+", label: "9+-DAYS", minDays: 9, maxDays: 999 },
    ],
    finalStatuses: [
      "Delivered",
      "Returned to Shipper",
      "Return Delivered",
      "Cancelled",
      "Cancellation Requested",
      "Parcel Lost",
      "Shipment Closed",
      "Self-Picked Up",
      "Exchange Delivered",
    ],
    slaWeights: {
      delivery: 0.6,
      return: 0.25,
      aging: 0.15,
    },
  },
};

const defaultProfile = {
  name: "Operations Admin",
  email: "flaxcouriers@gmail.com",
  phone: "+92 31-1234-8744 · +92 341-790117",
  address: "Office # 431 / C, P.E.C.H.S Block 2, Tariq Road, Karachi",
  photoUrl: "",
};

/**
 * Auth users that must exist so admin login works out-of-the-box.
 * Passwords printed to the browser console on first seed.
 */
const ADMIN_ACCOUNTS = [
  { email: "ops@flaxcouriers.com",   password: "Admin@123", name: "Operations Admin" },
  { email: "admin@flaxcouriers.com", password: "Admin@123", name: "Administrator"    },
];

/** Demo shipper account — removed to ensure clean production data */
const DEMO_SHIPPER = null;

/* ───────────────────────────── HELPERS ───────────────────────────── */

/** Create a Firebase Auth user via the secondary auth instance so the
 *  current (primary) session is never signed-out. */
async function ensureAuthUser({ email, password, name }) {
  try {
    const methods = await fetchSignInMethodsForEmail(secondaryAuth, email);
    if (methods && methods.length > 0) {
      return { existed: true, email };
    }
    const cred = await createUserWithEmailAndPassword(secondaryAuth, email, password);
    try { await signOut(secondaryAuth); } catch (_) { /* ignore */ }
    console.log(
      `%c[FCS Seed] Created auth user: ${email}  (password: ${password})`,
      "color:#F4C430;font-weight:bold"
    );
    return { existed: false, email, uid: cred.user.uid };
  } catch (err) {
    if (err.code === "auth/email-already-exists" || err.code === "auth/email-already-in-use") {
      return { existed: true, email };
    }
    console.warn(`[FCS Seed] Could not create ${email}:`, err.code);
    return { existed: false, email, error: err.code };
  }
}

async function ensureCustomer(shipper) {
  try {
    const snap = await getDocs(
      query(collection(db, "customers"), where("accNum", "==", shipper.customer.accNum))
    );
    if (!snap.empty) return { existed: true };
    await addDoc(collection(db, "customers"), {
      ...shipper.customer,
      email: shipper.email,
      role: "client",
      orders: 0,
      cod: "Rs 0",
      createdAt: Date.now(),
    });
    return { existed: false };
  } catch (err) {
    console.warn("[FCS Seed] ensureCustomer error:", err.code);
    return { existed: false, error: err.code };
  }
}

/* ──────────────────────────── PUBLIC API ─────────────────────────── */

export async function seedInitialData() {
  /* 1) Firestore settings & profile doc */
  try {
    const settingsRef = doc(db, "settings", "global");
    const settingsSnap = await getDoc(settingsRef);
    if (!settingsSnap.exists()) {
      await setDoc(settingsRef, defaultSettings);
    }

    const profileRef = doc(db, "profile", "admin");
    const profileSnap = await getDoc(profileRef);
    if (!profileSnap.exists()) {
      await setDoc(profileRef, defaultProfile);
    }
  } catch (err) {
    console.warn("Firestore seed notice (may require Firestore rules or auth):", err.message);
  }

  /* 2) Ensure admin auth accounts exist (so admin login works) */
  try {
    for (const acc of ADMIN_ACCOUNTS) {
      await ensureAuthUser(acc);
    }
  } catch (e) {
    console.warn("[FCS Seed] Admin auth seeding skipped:", e.message);
  }

  /* 3) Demo shipper seeding removed for clean production */
}

