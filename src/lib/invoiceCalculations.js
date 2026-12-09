/**
 * invoiceCalculations.js
 * Pure functions for invoice calculations with unit tests
 */

// ── PKR FORMATTER ──────────────────────────────────────────────────────────────
export const parseMoney = (value) => {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  const parsed = parseFloat(String(value ?? "").replace(/[^\d.-]/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
};

export const formatPKR = (value) => {
  const amount = parseMoney(value);
  return new Intl.NumberFormat("en-PK", {
    style: "currency",
    currency: "PKR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
};

// ── CALCULATION FUNCTIONS ──────────────────────────────────────────────────────

/**
 * Calculate gross charges (sum of all charge types)
 * gross = Insurance + MTD + VAS + GST + Flyer + Fuel + OtherCharges
 */
export const calculateGross = (charges) => {
  const {
    insurance = 0,
    mtd = 0,
    vas = 0,
    gst = 0,
    flyer = 0,
    fuel = 0,
    otherCharges = 0,
  } = charges;

  return roundTo2(
    Number(insurance) +
    Number(mtd) +
    Number(vas) +
    Number(gst) +
    Number(flyer) +
    Number(fuel) +
    Number(otherCharges)
  );
};

/**
 * Calculate deductions (sum of all deduction types)
 * deductions = WHT_IT + WHT_ST + TradeDiscount + OtherDiscount
 */
export const calculateDeductions = (charges) => {
  const {
    whtIT = 0,
    whtST = 0,
    tradeDiscount = 0,
    otherDiscount = 0,
  } = charges;

  return roundTo2(
    Number(whtIT) +
    Number(whtST) +
    Number(tradeDiscount) +
    Number(otherDiscount)
  );
};

/**
 * Total delivery charges deducted from COD.
 * Parcel delivery + extra charges - discounts and withholding.
 */
export const calculateTotalDelivery = (charges, parcelDelivery = 0) => {
  const gross = calculateGross(charges);
  const deductions = calculateDeductions(charges);
  return roundTo2(parseMoney(parcelDelivery) + gross - deductions);
};

/**
 * Net payable to the shipper.
 * Net Total = Delivered COD - Total Delivery Charges
 */
export const calculateNetTotal = (deliveredCOD, totalDelivery) => {
  return roundTo2(parseMoney(deliveredCOD) - parseMoney(totalDelivery));
};

/**
 * Full invoice ledger from the selected parcels and the charge inputs.
 */
export const summarizeLedger = ({ parcels = [], charges = {}, deliveredCOD } = {}) => {
  const parcelCOD = parcels.reduce((sum, parcel) => sum + parseMoney(parcel.codAmount ?? parcel.cod), 0);
  const parcelDelivery = parcels.reduce(
    (sum, parcel) => sum + parseMoney(parcel.deliveryCharges ?? parcel.deliveryCharge),
    0
  );
  const cod = deliveredCOD == null || deliveredCOD === "" ? parcelCOD : parseMoney(deliveredCOD);
  const gross = calculateGross(charges);
  const deductions = calculateDeductions(charges);
  const totalDelivery = roundTo2(parcelDelivery + gross - deductions);
  const netTotal = roundTo2(cod - totalDelivery);

  return {
    deliveredCOD: roundTo2(cod),
    parcelDelivery: roundTo2(parcelDelivery),
    gross,
    deductions,
    totalDelivery,
    netTotal,
  };
};

/**
 * Calculate GST based on percentage
 */
export const calculateGST = (amount, taxType, gstPercent = 18) => {
  if (taxType !== "with tax") return 0;
  return roundTo2((Number(amount) || 0) * (gstPercent / 100));
};

/**
 * Calculate WHT IT (Income Tax)
 */
export const calculateWHTIT = (amount, taxType, whtPercent = 2.0) => {
  if (taxType !== "with tax") return 0;
  return roundTo2((Number(amount) || 0) * (whtPercent / 100));
};

/**
 * Calculate WHT ST (Sales Tax)
 */
export const calculateWHTST = (amount, taxType, whtPercent = 2.0) => {
  if (taxType !== "with tax") return 0;
  return roundTo2((Number(amount) || 0) * (whtPercent / 100));
};

/**
 * Recalculate charges when parcels are excluded
 */
export const recalculateChargesForParcels = (selectedParcels, charges) => {
  const totalCOD = selectedParcels.reduce((sum, p) => sum + (Number(p.cod) || 0), 0);
  const totalDelivery = selectedParcels.reduce((sum, p) => sum + (Number(p.deliveryCharge) || 0), 0);

  return {
    ...charges,
    deliveredCOD: totalCOD,
    totalDelivery: totalDelivery,
  };
};

/**
 * Generate invoice number in DDMMYY-N format
 */
export const generateInvoiceNumber = (date = new Date(), existingInvoices = []) => {
  if (!Array.isArray(existingInvoices)) {
    existingInvoices = [];
  }
  const today = new Date(date);
  const dd = String(today.getDate()).padStart(2, "0");
  const mm = String(today.getMonth() + 1).padStart(2, "0");
  const yy = String(today.getFullYear()).slice(-2);
  const prefix = `${dd}${mm}${yy}-`;

  const todayInvoices = existingInvoices.filter((inv) =>
    inv.invoiceNo && inv.invoiceNo.startsWith(prefix)
  );

  const maxNum = todayInvoices.reduce((max, inv) => {
    const num = parseInt(inv.invoiceNo.split("-")[1]) || 0;
    return Math.max(max, num);
  }, 0);

  return `${prefix}${maxNum + 1}`;
};

/**
 * Round to 2 decimal places
 */
const roundTo2 = (num) => {
  if (isNaN(num) || num === null || num === undefined) return 0;
  return Math.round((Number(num) + Number.EPSILON) * 100) / 100;
};

/**
 * Validate invoice form
 */
export const validateInvoice = (form, selectedParcels) => {
  const errors = {};

  if (!form.customerId) {
    errors.customerId = "Customer is required";
  }

  if (!form.invoiceNo) {
    errors.invoiceNo = "Invoice number is required";
  }

  if (!form.invoiceDate) {
    errors.invoiceDate = "Invoice date is required";
  } else {
    const invoiceDate = new Date(form.invoiceDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (invoiceDate > today) {
      errors.invoiceDate = "Invoice date cannot be in the future";
    }
  }

  if (!selectedParcels || selectedParcels.length === 0) {
    errors.parcels = "At least one parcel must be selected";
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
};

const normalize = (value) => String(value || "").trim().toLowerCase();

export const parcelIdentityKeys = (parcel) => {
  if (!parcel) return [];
  return [parcel._docId, parcel.id, parcel.trackingNo, parcel.trackingId, parcel.parcelId, parcel.parcelDocId]
    .filter((value) => value !== undefined && value !== null && String(value).trim() !== "")
    .map((value) => String(value));
};

export const collectInvoicedParcelKeys = (invoices = [], invoiceParcels = [], exceptInvoiceIds = []) => {
  const except = new Set(exceptInvoiceIds.filter(Boolean).map(String));
  const keys = new Set();

  (invoiceParcels || []).forEach((link) => {
    if (except.has(String(link.invoiceId))) return;
    parcelIdentityKeys(link).forEach((key) => keys.add(key));
  });

  (invoices || []).forEach((invoice) => {
    const ids = [invoice._docId, invoice.id].filter(Boolean).map(String);
    if (ids.some((id) => except.has(id))) return;
    [...(invoice.parcelIds || []), ...(invoice.shipmentIds || [])].forEach((id) => {
      if (id !== undefined && id !== null && String(id).trim() !== "") keys.add(String(id));
    });
  });

  return keys;
};

export const resolveInvoiceParcels = (invoice, shipments = [], invoiceParcels = []) => {
  if (!invoice) return [];
  const invoiceIds = new Set([invoice._docId, invoice.id].filter(Boolean).map(String));
  const keys = new Set([...(invoice.parcelIds || []), ...(invoice.shipmentIds || [])].map((id) => String(id)));

  (invoiceParcels || []).forEach((link) => {
    if (!invoiceIds.has(String(link.invoiceId))) return;
    parcelIdentityKeys(link).forEach((key) => keys.add(key));
  });

  if (keys.size === 0) return [];
  return (shipments || []).filter((shipment) => parcelIdentityKeys(shipment).some((key) => keys.has(key)));
};

export const shipmentDateKey = (shipment) => {
  const created = shipment?.createdAt || shipment?.bookedAt;
  if (created) {
    const date = new Date(created);
    if (!Number.isNaN(date.getTime())) {
      const month = String(date.getMonth() + 1).padStart(2, "0");
      const day = String(date.getDate()).padStart(2, "0");
      return `${date.getFullYear()}-${month}-${day}`;
    }
  }

  const rawDate = String(shipment?.date || "").trim();
  const monthDay = /^([A-Za-z]{3})\s+(\d{1,2})$/.exec(rawDate);
  if (monthDay) {
    const monthIndex = new Date(`${monthDay[1]} 1, 2000`).getMonth();
    if (!Number.isNaN(monthIndex)) {
      const month = String(monthIndex + 1).padStart(2, "0");
      const day = String(Number(monthDay[2])).padStart(2, "0");
      return `${new Date().getFullYear()}-${month}-${day}`;
    }
  }

  const parsed = new Date(rawDate);
  if (rawDate && !Number.isNaN(parsed.getTime())) {
    const month = String(parsed.getMonth() + 1).padStart(2, "0");
    const day = String(parsed.getDate()).padStart(2, "0");
    return `${parsed.getFullYear()}-${month}-${day}`;
  }

  return "";
};

export const findInvoiceCustomer = (invoice, customers = []) => {
  if (!invoice) return null;
  const customerId = String(invoice.customerId || "");
  const shipperId = String(invoice.shipperId || "");
  const account = normalize(invoice.shipperAccount);
  const names = [invoice.customerName, invoice.cust, invoice.customerBrand]
    .map(normalize)
    .filter(Boolean);

  return (customers || []).find((customer) => {
    const docId = String(customer._docId || "");
    const id = String(customer.id || "");
    const key = String(customer._docId || customer.accNum || customer.email || customer.name || "");
    if (customerId && (docId === customerId || id === customerId || key === customerId)) return true;
    if (shipperId && (key === shipperId || docId === shipperId || id === shipperId)) return true;
    if (account && normalize(customer.accNum) === account) return true;
    const customerNames = [customer.name, customer.company].map(normalize).filter(Boolean);
    return names.some((name) => customerNames.includes(name));
  }) || null;
};

export const getInvoiceTotals = (invoice, parcels = []) => {
  if (!invoice) return summarizeLedger();
  const isCustomerInvoice = Boolean(invoice.invoiceNo || invoice.customerId || invoice.deliveredCOD != null);
  if (!isCustomerInvoice) {
    const deliveredCOD = parseMoney(invoice.totalCODAmount ?? invoice.totalCOD ?? invoice.amount);
    const totalDelivery = parseMoney(invoice.deliveryCharges ?? invoice.totalDelivery);
    const netTotal = invoice.netPayable != null && invoice.netPayable !== ""
      ? parseMoney(invoice.netPayable)
      : roundTo2(deliveredCOD - totalDelivery);
    return {
      deliveredCOD,
      parcelDelivery: 0,
      gross: totalDelivery,
      deductions: 0,
      totalDelivery,
      netTotal,
    };
  }

  const storedCOD = invoice.deliveredCOD ?? invoice.totalCOD ?? invoice.totalCODAmount;
  const fromParcels = summarizeLedger({ parcels, charges: invoice });
  const stored = storedCOD == null || storedCOD === "" ? null : parseMoney(storedCOD);
  const deliveredCOD = stored == null || (stored === 0 && fromParcels.deliveredCOD > 0)
    ? undefined
    : stored;
  return summarizeLedger({ parcels, charges: invoice, deliveredCOD });
};

/**
 * Parcels that can be added to an invoice.
 * Already-invoiced parcels are excluded unless they belong to the invoice being edited.
 */
export const filterParcelsForInvoice = (parcels, filters, customers = []) => {
  const {
    customerId,
    fromDate,
    toDate,
    thirdPartyPayment,
    parcelLimit,
    alreadyInvoicedIds = [],
  } = filters;

  const customer = customers.find((c) => c._docId === customerId || c.id === customerId || String(c.accNum || "") === String(customerId));
  const customerNames = [customer?.name, customer?.company].map(normalize).filter(Boolean);
  const customerAccNum = normalize(customer?.accNum);
  const customerEmail = normalize(customer?.email);
  const invoiced = alreadyInvoicedIds instanceof Set
    ? alreadyInvoicedIds
    : new Set((alreadyInvoicedIds || []).map((id) => String(id)));

  let filtered = (parcels || []).filter((parcel) => {
    if (customerId) {
      const sender = normalize(parcel.sender);
      const matches =
        (sender && customerNames.includes(sender)) ||
        (customerAccNum && normalize(parcel.shipperAccNum) === customerAccNum) ||
        (customerEmail && normalize(parcel.senderEmail) === customerEmail);
      if (!matches) return false;
    }

    const bookedKey = shipmentDateKey(parcel);
    if ((fromDate || toDate) && !bookedKey) return false;
    if (fromDate && bookedKey < fromDate) return false;
    if (toDate && bookedKey > toDate) return false;

    if (thirdPartyPayment && thirdPartyPayment !== "Both") {
      const isThirdParty = parcel.thirdPartyPayment === true || String(parcel.thirdPartyPayment).toLowerCase() === "yes";
      if (thirdPartyPayment === "Yes" && !isThirdParty) return false;
      if (thirdPartyPayment === "No" && isThirdParty) return false;
    }

    if (parcelIdentityKeys(parcel).some((key) => invoiced.has(key))) return false;
    return true;
  });

  filtered.sort((a, b) => String(shipmentDateKey(b)).localeCompare(String(shipmentDateKey(a))));

  const limit = Number(parcelLimit) || 0;
  if (limit > 0) filtered = filtered.slice(0, limit);

  return filtered;
};

export const getInvoiceDailyOverview = (invoice, shipments = [], customers = []) => {
  if (!invoice || (!invoice.parcelFrom && !invoice.parcelTo)) return null;

  const customer = findInvoiceCustomer(invoice, customers);
  const customerId = String(
    invoice.customerId || customer?._docId || customer?.id || customer?.accNum || ""
  );
  const parcels = customerId
    ? filterParcelsForInvoice(
        shipments,
        {
          customerId,
          fromDate: invoice.parcelFrom || undefined,
          toDate: invoice.parcelTo || undefined,
          thirdPartyPayment: "Both",
          alreadyInvoicedIds: [],
        },
        customers
      )
    : [];

  return {
    fromDate: invoice.parcelFrom || "",
    toDate: invoice.parcelTo || "",
    parcels,
  };
};

/**
 * Format date for display (Sept. 29, 2026 format)
 */
export const formatInvoiceDate = (dateString) => {
  if (!dateString) return "-";
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return "-";

  const months = [
    "Jan.", "Feb.", "Mar.", "Apr.", "May.", "Jun.",
    "Jul.", "Aug.", "Sept.", "Oct.", "Nov.", "Dec.",
  ];

  return `${months[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
};
