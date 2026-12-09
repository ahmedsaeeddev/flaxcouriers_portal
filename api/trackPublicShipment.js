import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const LOOKUP_FIELDS = [
  { field: "id" },
  { field: "trackingId" },
  { field: "trackingAliases", arrayField: true },
  { field: "externalRef" },
  { field: "apiTrackingNo" },
  { field: "shopifyTrackingId" },
  { field: "shopifyId" },
  { field: "shopifyTrackingNumber" },
  { field: "orderId" },
  { field: "trackingNumber" },
  { field: "trackingNo" },
  { field: "consignmentNo" },
  { field: "cn" },
  { field: "courierTracking" },
  { field: "courierTrackingId" },
];

function normalizeTrackingNumber(value) {
  if (typeof value !== "string") return "";
  const trackingNumber = value.trim().replace(/^#/, "");
  return trackingNumber.length >= 5 &&
    trackingNumber.length <= 80 &&
    /^[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(trackingNumber)
    ? trackingNumber
    : "";
}

let database;

function getDatabase() {
  if (database) return database;

  const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  const serviceAccountPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;
  if (!serviceAccountJson && !serviceAccountPath) {
    throw new Error("Firebase service-account credentials are not configured.");
  }
  const serviceAccount = serviceAccountJson
    ? JSON.parse(serviceAccountJson)
    : JSON.parse(readFileSync(resolve(process.cwd(), serviceAccountPath), "utf8"));

  const appName = "public-tracking-api";
  const app = getApps().find((item) => item.name === appName) || initializeApp({
    credential: cert(serviceAccount),
  }, appName);
  database = getFirestore(app);
  return database;
}

async function findShipment(db, candidates) {
  const collection = db.collection("shipments");
  for (const { field, arrayField } of LOOKUP_FIELDS) {
    const operator = arrayField ? "array-contains-any" : "in";
    const matches = await collection.where(field, operator, candidates).limit(2).get();
    if (matches.size > 1) {
      const error = new Error("Tracking number matches multiple shipments.");
      error.code = "ambiguous";
      throw error;
    }
    if (!matches.empty) return matches.docs[0];
  }
  return null;
}

function toPublicDate(value) {
  if (typeof value === "string") return value.slice(0, 80);
  const date = typeof value === "number" && Number.isFinite(value)
    ? new Date(value)
    : value && typeof value.toDate === "function"
      ? value.toDate()
      : null;
  return date instanceof Date && !Number.isNaN(date.getTime())
    ? date.toISOString()
    : "";
}

function toPublicShipment(document) {
  const shipment = document.data();
  const timeline = Array.isArray(shipment.timeline)
    ? shipment.timeline.slice(-30).map((event) => ({
      t: typeof event?.t === "string" ? event.t.slice(0, 80) : "",
      d: toPublicDate(event?.d),
      done: event?.done !== false,
    }))
    : [];

  return {
    id: String(shipment.id || document.id || "").slice(0, 80),
    status: String(shipment.status || "Booked").slice(0, 80),
    city: String(shipment.city || "").slice(0, 80),
    originCity: String(shipment.originCity || "").slice(0, 80),
    serviceType: String(shipment.serviceType || "").slice(0, 80),
    date: toPublicDate(shipment.date || shipment.createdAt),
    timeline,
  };
}

function sendError(res, status, code, message) {
  return res.status(status).json({ error: { code, message } });
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return sendError(res, 405, "method-not-allowed", "Use POST for shipment tracking.");
  }

  const body = typeof req.body === "string"
    ? (() => {
      try {
        return JSON.parse(req.body);
      } catch {
        return null;
      }
    })()
    : req.body;
  const trackingNumber = normalizeTrackingNumber(body?.trackingNumber);
  if (!trackingNumber) {
    return sendError(res, 400, "invalid-argument", "Enter a valid tracking number.");
  }

  const candidates = [...new Set([
    trackingNumber,
    trackingNumber.toUpperCase(),
    trackingNumber.toLowerCase(),
  ])];

  try {
    const document = await findShipment(getDatabase(), candidates);
    if (!document) {
      return sendError(res, 404, "not-found", "No shipment found for that tracking number.");
    }
    return res.status(200).json({ shipment: toPublicShipment(document) });
  } catch (error) {
    if (error.code === "ambiguous") {
      return sendError(res, 409, "ambiguous", "This tracking number matches multiple shipments. Contact support.");
    }
    console.error("Public tracking API failed:", {
      code: error.code || "unknown",
      message: error.message || String(error),
    });
    return sendError(res, 503, "unavailable", "Tracking is temporarily unavailable.");
  }
}
