const normalizeHeader = (value) =>
  String(value || "")
    .replace(/^\uFEFF/, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

const isIdHeader = (value) =>
  String(value || "")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .split(/[^a-z0-9]+/i)
    .some((part) => part.toLowerCase() === "id");

const parseCSVLine = (line) => {
  const result = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    const nextChar = line[i + 1];

    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }

  result.push(current.trim());
  return result;
};

export function parseBulkShipmentCSV(text) {
  const lines = String(text || "").replace(/^\uFEFF/, "").trim().split(/\r?\n/);
  if (lines.length <= 1) return [];

  const header = parseCSVLine(lines[0]);
  const normalizedHeaders = header.map(normalizeHeader);
  const isExportFormat =
    normalizedHeaders.includes("cn") &&
    normalizedHeaders.includes("status") &&
    normalizedHeaders.includes("consignee");
  const indexes = {
    receiverName: ["receivername", "consignee", "customername", "shippingname", "name"],
    receiverPhone: ["receiverphone", "consigneephone", "shippingphone", "phone"],
    city: ["city", "shippingcity"],
    receiverAddress: ["receiveraddress", "shippingaddress", "shippingaddress1", "address1", "address"],
    area: ["area", "shippingaddress2", "locality", "sector"],
    weight: ["weightkg", "weight", "lineitemweight"],
    pieces: ["pieces", "quantity", "lineitemquantity", "qty"],
    codAmount: ["codamount", "couriercod", "couriercodamount", "cod"],
    serviceType: ["servicetype", "service"],
    orderId: [
      "customerordernumber",
      "customerorderno",
      "ordernumber",
      "ordernum",
      "orderno",
      "orderid",
      "orderreference",
      "orderref",
      "shopifyorderid",
      "shopifyordername",
      "ordername",
      "order",
    ],
    externalRef: [
      "couriertracking",
      "couriertrackingid",
      "shopifytrackingid",
      "shopifyid",
      "externalref",
      "extid",
      "name",
      "id",
      "cn",
    ],
  };
  const fallbackIndexes = isExportFormat
    ? {
        receiverName: 2,
        receiverPhone: 3,
        city: 4,
        receiverAddress: 5,
        area: 6,
        weight: 10,
        pieces: -1,
        codAmount: 8,
        serviceType: -1,
        orderId: -1,
        externalRef: 0,
      }
    : {
        receiverName: 0,
        receiverPhone: 1,
        city: 2,
        receiverAddress: 3,
        area: 4,
        weight: 5,
        pieces: 6,
        codAmount: 7,
        serviceType: 8,
        orderId: -1,
        externalRef: 9,
      };

  const orderIdIndex = indexes.orderId
    .map((alias) => normalizedHeaders.indexOf(alias))
    .find((match) => match !== -1);
  const idHeaderIndexes = header
    .map((name, index) => isIdHeader(name) ? index : -1)
    .filter((index) => index !== -1 && index !== orderIdIndex);
  const anyHeaderMatched = Object.values(indexes).some((aliases) =>
    aliases.some((alias) => normalizedHeaders.includes(alias))
  ) || idHeaderIndexes.length > 0;

  const columnIndex = (field) => {
    const aliases = indexes[field];
    const index = aliases
      .map((alias) => normalizedHeaders.indexOf(alias))
      .find((match) => match !== -1);
    if (index !== undefined) return index;
    if (field === "externalRef" && idHeaderIndexes.length > 0) {
      return idHeaderIndexes[0];
    }
    return anyHeaderMatched ? -1 : fallbackIndexes[field];
  };

  const hasAreaColumn = indexes.area.some((alias) => normalizedHeaders.includes(alias));

  const value = (parts, field) => {
    const index = columnIndex(field);
    return index < 0 ? "" : parts[index] || "";
  };

  return lines.slice(1).filter((line) => line.trim()).map((line) => {
    const parts = parseCSVLine(line);
    const city = value(parts, "city");
    const courierTracking = value(parts, "externalRef");
    const trackingAliases = idHeaderIndexes
      .map((index) => parts[index] || "")
      .filter((alias) => alias && alias !== courierTracking);
    return {
      receiverName: value(parts, "receiverName"),
      receiverPhone: value(parts, "receiverPhone"),
      city,
      receiverAddress: value(parts, "receiverAddress"),
      area: value(parts, "area") || (!hasAreaColumn ? city : ""),
      weight: parseFloat(value(parts, "weight")) || 0,
      pieces: parseInt(value(parts, "pieces"), 10) || 1,
      codAmount: parseFloat(value(parts, "codAmount").replace(/[^\d.]/g, "")) || 0,
      serviceType: value(parts, "serviceType"),
      orderId: value(parts, "orderId"),
      externalRef: courierTracking,
      courierTrackingId: courierTracking,
      trackingAliases,
    };
  });
}
