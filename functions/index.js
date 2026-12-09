const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { defineSecret, defineString } = require("firebase-functions/params");
const admin = require("firebase-admin");

admin.initializeApp();
const courierApiKey = defineSecret("COURIER_API_KEY");
const courierApiBaseUrl = defineString("COURIER_API_BASE_URL");
const courierAdminEmails = defineString("COURIER_ADMIN_EMAILS", {
  default: "ops@flaxcouriers.com,admin@flaxcouriers.com",
});
const firebaseWebApiKey = defineString("FIREBASE_WEB_API_KEY", {
  default: "AIzaSyDtG_9tMZRmkt-PoPpTEyTDTUSTSdT6wmo",
});
const adminEmails = new Set(["ops@flaxcouriers.com", "admin@flaxcouriers.com"]);

function requireText(value, field) {
  if (typeof value !== "string" || !value.trim()) {
    throw new HttpsError("invalid-argument", `${field} is required.`);
  }
  return value.trim();
}

function apiKeySegment() {
  const key = courierApiKey.value();
  if (!key) throw new HttpsError("failed-precondition", "Courier API key is not configured.");
  return encodeURIComponent(key);
}

exports.loginShipperByAccount = onCall(async (request) => {
  const accountNumber = requireText(request.data?.accountNumber, "accountNumber");
  const password = requireText(request.data?.password, "password");
  if (!/^\d{3,12}$/.test(accountNumber)) {
    throw new HttpsError("unauthenticated", "Invalid account number or password.");
  }

  const matches = await admin.firestore()
    .collection("customers")
    .where("accNum", "==", accountNumber)
    .limit(2)
    .get();
  if (matches.size !== 1) {
    throw new HttpsError("unauthenticated", "Invalid account number or password.");
  }

  const customer = matches.docs[0].data();
  const email = String(customer.email || "").trim().toLowerCase();
  const isShipper = customer.type === "shipper" || customer.role === "client" ||
    customer.role === "shipper" || Boolean(customer.accNum);
  if (!isShipper || !email || adminEmails.has(email)) {
    throw new HttpsError("unauthenticated", "Invalid account number or password.");
  }
  if (String(customer.status || "active").toLowerCase() !== "active") {
    throw new HttpsError("unauthenticated", "Invalid account number or password.");
  }

  let user;
  try {
    user = await admin.auth().getUserByEmail(email);
    const response = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(firebaseWebApiKey.value())}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, returnSecureToken: true }),
      }
    );
    if (!response.ok) {
      throw new HttpsError("unauthenticated", "Invalid account number or password.");
    }
    const authResult = await response.json();
    if (authResult.localId !== user.uid) {
      throw new HttpsError("unauthenticated", "Invalid account number or password.");
    }
    const token = await admin.auth().createCustomToken(user.uid, {
      shipperAccNum: String(customer.accNum),
      shipperDocId: matches.docs[0].id,
    });
    return { token };
  } catch (error) {
    if (error instanceof HttpsError) throw error;
    if (error.code === "auth/user-not-found") {
      throw new HttpsError("unauthenticated", "Invalid account number or password.");
    }
    throw new HttpsError("unavailable", "Could not verify shipper credentials.");
  }
});

function getProviderRequest(action, input) {
  const key = () => apiKeySegment();
  const trackingNumber = (field = "trackingNumber") =>
    encodeURIComponent(requireText(input[field], field));

  switch (action) {
    case "bookParcel":
      if (!input.payload || typeof input.payload !== "object" || Array.isArray(input.payload)) {
        throw new HttpsError("invalid-argument", "Parcel booking details are required.");
      }
      return { method: "POST", path: `book-parcel/${key()}/`, body: input.payload };
    case "getDestinations":
      return { method: "GET", path: `get-designation/${key()}/` };
    case "findDestination":
      return {
        method: "GET",
        path: `find-designation/${key()}/${encodeURIComponent(requireText(input.city, "city"))}/`,
      };
    case "trackParcel":
      return { method: "GET", path: `tracking/${trackingNumber()}/` };
    case "getCharges":
      return { method: "GET", path: `get-shipment-charges/${key()}/${trackingNumber()}/` };
    case "getAddressLabel": {
      const trackingNumbers = input.trackingNumbers;
      if (!Array.isArray(trackingNumbers) || trackingNumbers.length === 0) {
        throw new HttpsError("invalid-argument", "Provide at least one tracking number.");
      }
      return {
        method: "POST",
        path: `get-address-label/${key()}/`,
        body: { Tracking_No_List: trackingNumbers.map((value) => requireText(value, "tracking number")) },
        htmlResponse: true,
      };
    }
    case "cancelBooking":
      return { method: "POST", path: `booking-cancel/${key()}/${trackingNumber()}/`, body: {} };
    case "getAdvice":
      return { method: "GET", path: `get-advice/${key()}/` };
    case "markAdvice": {
      const adviceMarkType = Number(input.markType);
      if (!Number.isInteger(adviceMarkType)) {
        throw new HttpsError("invalid-argument", "markType must be an integer.");
      }
      return {
        method: "POST",
        path: `mark-advice/${key()}/`,
        body: {
          cn_number: requireText(input.trackingNumber, "tracking number"),
          description: requireText(input.description, "advice"),
          mark_type: adviceMarkType,
        },
      };
    }
    case "getStatuses":
      return { method: "GET", path: `get-status/${key()}/` };
    case "getServiceTypes":
      return { method: "GET", path: `get-service-type/${key()}/` };
    default:
      throw new HttpsError("invalid-argument", "Unknown courier API operation.");
  }
}

async function callProvider(request) {
  const configuredBase = courierApiBaseUrl.value().trim().replace(/\/+$/, "");
  let baseUrl;
  try {
    baseUrl = new URL(configuredBase);
  } catch {
    throw new HttpsError("failed-precondition", "Set a valid COURIER_API_BASE_URL before using the courier API.");
  }
  if (
    baseUrl.protocol !== "https:" ||
    baseUrl.hostname.toLowerCase() === "domain.com" ||
    baseUrl.hostname.toLowerCase().includes("replace-with") ||
    baseUrl.username ||
    baseUrl.password ||
    baseUrl.search ||
    baseUrl.hash
  ) {
    throw new HttpsError("failed-precondition", "Set the provider's real HTTPS API host; domain.com is only a documentation placeholder.");
  }

  const endpoint = new URL(`${baseUrl.toString().replace(/\/+$/, "")}/${request.path}`);
  const headers = { Accept: request.htmlResponse ? "text/html" : "application/json" };
  if (request.body !== undefined) headers["Content-Type"] = "application/json";

  let response;
  try {
    response = await fetch(endpoint, {
      method: request.method,
      headers,
      body: request.body === undefined ? undefined : JSON.stringify(request.body),
      signal: AbortSignal.timeout(20000),
    });
  } catch (error) {
    const timedOut = error?.name === "TimeoutError";
    throw new HttpsError("unavailable", timedOut ? "Courier API request timed out." : "Courier API host could not be reached.");
  }

  const responseText = await response.text();
  if (!response.ok) {
    throw new HttpsError("failed-precondition", `Courier API returned HTTP ${response.status}.`);
  }
  if (request.htmlResponse || response.headers.get("content-type")?.includes("text/html")) {
    return { html: responseText };
  }
  try {
    return JSON.parse(responseText);
  } catch {
    return { text: responseText };
  }
}

exports.courierApi = onCall({ secrets: [courierApiKey] }, async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Sign in to use courier API operations.");
  }

  const email = String(request.auth.token.email || "").toLowerCase();
  const allowedEmails = courierAdminEmails.value()
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
  if (!email || !allowedEmails.includes(email)) {
    throw new HttpsError("permission-denied", "Only configured admin accounts can use courier API operations.");
  }

  const action = requireText(request.data?.action, "action");
  return callProvider(getProviderRequest(action, request.data || {}));
});

function normalizePublicTrackingNumber(value) {
  const trackingNumber = requireText(value, "trackingNumber").replace(/^#/, "");
  if (
    trackingNumber.length < 5 ||
    trackingNumber.length > 80 ||
    !/^[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(trackingNumber)
  ) {
    throw new HttpsError("invalid-argument", "Enter a valid tracking number.");
  }
  return trackingNumber;
}

async function findPublicTrackingDocument(field, candidates, arrayField = false) {
  const collection = admin.firestore().collection("shipments");
  for (const candidate of candidates) {
    const operator = arrayField ? "array-contains" : "==";
    const snapshot = await collection.where(field, operator, candidate).limit(2).get();
    if (snapshot.size > 1) {
      throw new HttpsError("failed-precondition", "This tracking number matches multiple shipments. Contact support.");
    }
    if (!snapshot.empty) return snapshot.docs[0];
  }
  return null;
}

function toPublicTrackingDate(value) {
  if (typeof value === "string") return value.slice(0, 80);
  const date = typeof value === "number" && Number.isFinite(value)
    ? new Date(value)
    : value && typeof value.toDate === "function"
      ? value.toDate()
      : null;
  if (date instanceof Date && !Number.isNaN(date.getTime())) return date.toISOString();
  return "";
}

function sanitizePublicShipment(document) {
  const shipment = document.data();
  const timeline = Array.isArray(shipment.timeline)
    ? shipment.timeline.slice(-30).map((event) => ({
      t: typeof event?.t === "string" ? event.t.slice(0, 80) : "",
      d: toPublicTrackingDate(event?.d),
      done: event?.done !== false,
    }))
    : [];

  return {
    id: String(shipment.id || document.id || "").slice(0, 80),
    status: String(shipment.status || "Booked").slice(0, 80),
    city: String(shipment.city || "").slice(0, 80),
    originCity: String(shipment.originCity || "").slice(0, 80),
    serviceType: String(shipment.serviceType || "").slice(0, 80),
    date: toPublicTrackingDate(shipment.date || shipment.createdAt),
    timeline,
  };
}

exports.trackPublicShipment = onCall({ cors: true }, async (request) => {
  try {
    const trackingNumber = normalizePublicTrackingNumber(request.data?.trackingNumber);
    const candidates = [...new Set([
      trackingNumber,
      trackingNumber.toUpperCase(),
      trackingNumber.toLowerCase(),
    ])];

    let shipment = null;
    const lookups = [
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
    for (const { field, arrayField } of lookups) {
      shipment = await findPublicTrackingDocument(field, candidates, arrayField);
      if (shipment) break;
    }

    if (!shipment) {
      throw new HttpsError("not-found", "No shipment found for that tracking number.");
    }

    return { shipment: sanitizePublicShipment(shipment) };
  } catch (error) {
    if (error instanceof HttpsError) throw error;
    console.error("Public tracking lookup failed:", {
      code: error.code || "unknown",
      message: error.message || String(error),
      stack: error.stack,
    });
    throw new HttpsError("unavailable", "Tracking is temporarily unavailable.");
  }
});
