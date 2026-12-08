const normalizeHeader = (value) =>
  String(value || "")
    .replace(/^\uFEFF/, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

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
    area: ["area", "shippingaddress2"],
    weight: ["weightkg", "weight", "lineitemweight"],
    pieces: ["pieces", "quantity", "lineitemquantity"],
    codAmount: ["codamount", "cod"],
    serviceType: ["servicetype", "service"],
    externalRef: [
      "shopifyorderid",
      "shopifyid",
      "shopifytrackingid",
      "shopifyordername",
      "orderid",
      "ordernumber",
      "ordername",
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
        externalRef: 9,
      };

  const columnIndex = (field) => {
    const aliases = indexes[field];
    const index = aliases
      .map((alias) => normalizedHeaders.indexOf(alias))
      .find((match) => match !== -1);
    return index === undefined ? fallbackIndexes[field] : index;
  };

  const value = (parts, field) => {
    const index = columnIndex(field);
    return index < 0 ? "" : parts[index] || "";
  };

  return lines.slice(1).filter((line) => line.trim()).map((line) => {
    const parts = parseCSVLine(line);
    return {
      receiverName: value(parts, "receiverName"),
      receiverPhone: value(parts, "receiverPhone"),
      city: value(parts, "city"),
      receiverAddress: value(parts, "receiverAddress"),
      area: value(parts, "area"),
      weight: parseFloat(value(parts, "weight")) || 0,
      pieces: parseInt(value(parts, "pieces"), 10) || 1,
      codAmount: parseFloat(value(parts, "codAmount").replace(/[^\d.]/g, "")) || 0,
      serviceType: value(parts, "serviceType"),
      externalRef: value(parts, "externalRef"),
    };
  });
}
