const ALIAS_FIELDS = [
  "externalRef",
  "shopifyId",
  "shopifyTrackingId",
  "shopifyOrderId",
  "shopifyTrackingNumber",
  "orderId",
  "apiTrackingNo",
  "trackingNumber",
  "trackingNo",
  "consignmentNo",
  "cn",
  "courierTracking",
  "courierTrackingId",
];

export function normalizeTrackingKey(value) {
  return String(value || "").trim().replace(/^#/, "").toLowerCase();
}

const FLX_CONSIGNMENT_KEY = /^flx[a-z0-9]+$/i;

export function sanitizeExternalTrackingId(value) {
  const raw = String(value || "").trim().replace(/^#/, "");
  const merged = /^flx[a-z0-9]+-(.+)$/i.exec(raw);
  return merged ? merged[1].replace(/^#/, "") : raw;
}

const isFlxConsignmentKey = (key) => FLX_CONSIGNMENT_KEY.test(key);

const addAliasKey = (keys, value) => {
  const rawKey = normalizeTrackingKey(value);
  const key = normalizeTrackingKey(sanitizeExternalTrackingId(value));
  if (key && !isFlxConsignmentKey(key)) keys.add(key);
  if (rawKey && rawKey !== key && /^flx[a-z0-9]+-/.test(rawKey)) keys.add(rawKey);
};

// Older bookings stored Shopify's id inside the CN: FLX93820123-1001.
export function splitMergedTrackingId(id) {
  const raw = String(id || "").trim();
  const match = /^(FLX[A-Z0-9]+)-(.+)$/i.exec(raw);
  if (!match) return { flxId: raw, externalId: "" };
  return { flxId: match[1].toUpperCase(), externalId: match[2].replace(/^#/, "") };
}

export function getShipmentTrackingKeys(shipment) {
  const keys = new Set();
  const add = (value) => {
    const key = normalizeTrackingKey(value);
    if (key) keys.add(key);
  };

  add(shipment?.id);
  add(shipment?.trackingId);
  const split = splitMergedTrackingId(shipment?.id || shipment?.trackingId);
  add(split.flxId);
  addAliasKey(keys, split.externalId);

  for (const field of ALIAS_FIELDS) addAliasKey(keys, shipment?.[field]);
  for (const alias of shipment?.trackingAliases || []) addAliasKey(keys, alias);
  return keys;
}

export function shipmentMatchesTracking(shipment, query) {
  const key = normalizeTrackingKey(query);
  if (!key) return false;
  const keys = getShipmentTrackingKeys(shipment);
  if (keys.has(key)) return true;
  if (key.length < 3) return false;
  return [...keys].some((item) => item.includes(key) || (item.length >= 6 && key.includes(item)));
}

export function findShipmentByTrackingId(shipments, query) {
  const key = normalizeTrackingKey(query);
  if (!key) return null;
  const list = Array.isArray(shipments) ? shipments : [];
  return list.find((shipment) => getShipmentTrackingKeys(shipment).has(key)) || null;
}

export function findAliasClash(shipments, binding, ignoreId = "") {
  const ignoreKey = normalizeTrackingKey(ignoreId);
  const aliasKeys = (binding?.trackingAliases || []).map(normalizeTrackingKey).filter(Boolean);
  if (aliasKeys.length === 0) return null;

  return (Array.isArray(shipments) ? shipments : []).find((shipment) => {
    const ownId = normalizeTrackingKey(shipment?.id);
    if (ignoreKey && ownId === ignoreKey) return false;
    const keys = getShipmentTrackingKeys(shipment);
    return aliasKeys.some((alias) => keys.has(alias));
  }) || null;
}

// Keeps the FLX consignment number as the parcel id and records every other
// identifier (Shopify tracking id, order id, API tracking number) as an alias.
export function buildTrackingBinding(input = {}, { rewriteMergedId = true } = {}) {
  const explicitId = String(input.id || input.trackingId || "").trim();
  const split = splitMergedTrackingId(explicitId);
  const flxId = rewriteMergedId ? (split.flxId || explicitId) : explicitId;
  const flxKey = normalizeTrackingKey(flxId);

  const apiTrackingNo = sanitizeExternalTrackingId(input.apiTrackingNo);
  const shopifyTrackingId = sanitizeExternalTrackingId(
    input.shopifyTrackingId ||
    input.shopifyId ||
    input.externalRef ||
    (rewriteMergedId ? split.externalId : "") ||
    ""
  );
  const orderId = sanitizeExternalTrackingId(input.orderId);

  const seen = new Set();
  const trackingAliases = [];
  const pushAlias = (value) => {
    const display = sanitizeExternalTrackingId(value);
    const key = normalizeTrackingKey(display);
    if (!key || key === flxKey || seen.has(key) || isFlxConsignmentKey(key)) return;
    seen.add(key);
    trackingAliases.push(display);
  };

  pushAlias(shopifyTrackingId);
  pushAlias(orderId);
  pushAlias(apiTrackingNo);
  pushAlias(input.externalRef);
  pushAlias(input.shopifyId);
  for (const field of ["shopifyOrderId", "shopifyTrackingNumber", "trackingNumber", "trackingNo", "consignmentNo", "cn"]) {
    pushAlias(input[field]);
  }
  if (rewriteMergedId) pushAlias(split.externalId);
  for (const alias of input.trackingAliases || []) pushAlias(alias);

  const cleanShopifyTrackingId =
    shopifyTrackingId &&
    normalizeTrackingKey(shopifyTrackingId) !== flxKey &&
    !isFlxConsignmentKey(normalizeTrackingKey(shopifyTrackingId))
      ? shopifyTrackingId
      : "";

  return {
    id: flxId,
    externalRef: cleanShopifyTrackingId,
    shopifyId: cleanShopifyTrackingId,
    shopifyTrackingId: cleanShopifyTrackingId,
    orderId,
    apiTrackingNo:
      apiTrackingNo &&
      normalizeTrackingKey(apiTrackingNo) !== flxKey &&
      !isFlxConsignmentKey(normalizeTrackingKey(apiTrackingNo))
        ? apiTrackingNo
        : "",
    trackingAliases,
  };
}

export function trackingAliasLabel(shipment) {
  const base = shipment?.id || shipment?.trackingId || "";
  const split = splitMergedTrackingId(base);
  const ownKey = normalizeTrackingKey(split.flxId || base);
  const candidates = [
    shipment?.shopifyTrackingId,
    shipment?.externalRef,
    shipment?.shopifyId,
    shipment?.apiTrackingNo,
    ...(Array.isArray(shipment?.trackingAliases) ? shipment.trackingAliases : []),
  ];

  for (const candidate of candidates) {
    const clean = sanitizeExternalTrackingId(candidate);
    const key = normalizeTrackingKey(clean);
    if (key && key !== ownKey && !isFlxConsignmentKey(key)) return clean;
  }
  return "";
}
