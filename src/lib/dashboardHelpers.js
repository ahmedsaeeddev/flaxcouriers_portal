import { formatPKR, formatCompactNumber, getAgingDays, getAgingBucket } from "./constants";

// ── FILTER BY DATE RANGE ─────────────────────────────────────────────────────────
export const filterByDateRange = (items, from, to) => {
  if (!from && !to) return items;
  const fromDate = from ? new Date(from) : null;
  const toDate = to ? new Date(to) : null;
  return items.filter((item) => {
    const itemDate = item.date || item.createdAt || item.booked_at;
    if (!itemDate) return false;
    const date = new Date(itemDate);
    if (fromDate && date < fromDate) return false;
    if (toDate && date > toDate) return false;
    return true;
  });
};

// ── STATUS CARDS DATA (dynamic from config) ─────────────────────────────────────
export const getStatusCardsData = (shipments, from, to, statusConfig) => {
  const filtered = filterByDateRange(shipments, from, to);
  const visibleConfigs = (statusConfig || []).filter((c) => c.visible);
  const counts = {};
  filtered.forEach((s) => {
    const status = s.status || "Pending";
    counts[status] = (counts[status] || 0) + 1;
  });
  return visibleConfigs.map((config) => ({
    ...config,
    count: counts[config.key] || 0,
  }));
};

// ── KPI CARDS DATA ───────────────────────────────────────────────────────────────
export const getKPICardsData = (shipments, from, to) => {
  const filtered = filterByDateRange(shipments, from, to);
  const totalParcel = filtered.length;
  const totalCharges = filtered.reduce((sum, s) => {
    const charge = Number(s.deliveryCharges || s.deliveryCharge || 0);
    return sum + charge;
  }, 0);
  const unpaidCharges = filtered.reduce((sum, s) => {
    const charge = Number(s.deliveryCharges || s.deliveryCharge || 0);
    const paid = s.chargePaid === true || s.charge_paid === true;
    return sum + (paid ? 0 : charge);
  }, 0);
  const delivered = filtered.filter((s) => s.status === "Delivered");
  const unpaidCOD = delivered.reduce((sum, s) => {
    const cod = Number((s.cod || "0").replace(/[^\d.-]/g, "")) || 0;
    const remitted = s.codRemitted === true || s.cod_remitted === true || s.codStatus === "Released";
    return sum + (remitted ? 0 : cod);
  }, 0);
  const dcReceivable = unpaidCharges; // No TPL payable per requirements
  const netAmount = dcReceivable;
  const deliveredParcel = delivered.length;

  return {
    totalParcel,
    totalCharges,
    unpaidCharges,
    unpaidCOD,
    dcReceivable,
    netAmount,
    deliveredParcel,
  };
};

// ── RIDER PERFORMANCE DATA ───────────────────────────────────────────────────────
export const getRiderPerformanceData = (shipments, riders, deliverySheets, from, to) => {
  const filtered = filterByDateRange(shipments, from, to);
  const riderMap = new Map();
  riders.forEach((r) => riderMap.set(r._docId || r.id, r));

  const riderStats = {};
  deliverySheets.forEach((sheet) => {
    if (sheet.status !== "Close") return; // Only count closed sheets
    const riderId = sheet.riderId;
    const rider = riderMap.get(riderId);
    if (!rider) return;
    if (!riderStats[riderId]) {
      riderStats[riderId] = {
        rider,
        totalGiven: 0,
        delivered: 0,
        undelivered: 0,
        returnTotalGiven: 0,
        returned: 0,
        unreturned: 0,
      };
    }
    (sheet.parcels || []).forEach((parcel) => {
      const isDelivery = !RETURN_STATUSES.includes(parcel.status);
      if (isDelivery) {
        riderStats[riderId].totalGiven++;
        if (parcel.status === "Delivered") {
          riderStats[riderId].delivered++;
        } else {
          riderStats[riderId].undelivered++;
        }
      } else {
        riderStats[riderId].returnTotalGiven++;
        if (["Returned to Shipper", "Return Delivered"].includes(parcel.status)) {
          riderStats[riderId].returned++;
        } else {
          riderStats[riderId].unreturned++;
        }
      }
    });
  });

  return Object.values(riderStats).map((stats) => {
    const deliveryPct = stats.totalGiven > 0
      ? (stats.delivered / stats.totalGiven) * 100
      : 0;
    const returnPct = stats.returnTotalGiven > 0
      ? (stats.returned / stats.returnTotalGiven) * 100
      : 0;
    return {
      ...stats,
      deliveryPct,
      returnPct,
    };
  });
};

const RETURN_STATUSES = [
  "Return Initiated",
  "Return in Transit",
  "Return to Origin (RTO)",
  "Returned to Shipper",
  "Return Delivered",
  "Returned",
];

// ── CUSTOMERS BALANCE SUMMARY ───────────────────────────────────────────────────
export const getCustomersBalanceData = (shipments, customers, from, to) => {
  const filtered = filterByDateRange(shipments, from, to);
  const customerMap = new Map();
  customers.forEach((c) => customerMap.set(c._docId || c.id, c));

  const balanceMap = {};
  filtered.forEach((s) => {
    const customerId = s.customerId;
    const customer = customers.find((c) => c.name === s.sender || c._docId === customerId);
    if (!customer) return;
    const id = customer._docId || customer.id;
    if (!balanceMap[id]) {
      balanceMap[id] = {
        customer,
        unpaidParcels: 0,
        balance: 0,
      };
    }
    const charge = Number(s.deliveryCharges || s.deliveryCharge || 0);
    const paid = s.chargePaid === true || s.charge_paid === true;
    if (!paid) {
      balanceMap[id].unpaidParcels++;
      balanceMap[id].balance += charge;
    }
  });

  return Object.values(balanceMap).map((item) => ({
    ...item,
    balanceFormatted: formatPKR(item.balance),
  }));
};

// ── CUSTOMER ORDER SUMMARY ─────────────────────────────────────────────────────
export const getCustomerOrderSummary = (shipments, customers, from, to) => {
  const filtered = filterByDateRange(shipments, from, to);
  const customerMap = new Map();
  customers.forEach((c) => customerMap.set(c._docId || c.id, c));

  const summaryMap = {};
  filtered.forEach((s) => {
    const customer = customers.find((c) => c.name === s.sender || c._docId === s.customerId);
    if (!customer) return;
    const id = customer._docId || customer.id;
    if (!summaryMap[id]) {
      summaryMap[id] = {
        customer,
        totalOrders: 0,
        delivered: 0,
        returned: 0,
        inTransit: 0,
      };
    }
    summaryMap[id].totalOrders++;
    if (s.status === "Delivered") summaryMap[id].delivered++;
    if (RETURN_STATUSES.includes(s.status)) summaryMap[id].returned++;
    if (["Picked Up", "In Transit", "Out for Delivery", "Delivery in Progress"].includes(s.status)) {
      summaryMap[id].inTransit++;
    }
  });

  return Object.values(summaryMap)
    .map((item) => ({
      ...item,
      deliveryPct: item.totalOrders > 0 ? (item.delivered / item.totalOrders) * 100 : 0,
    }))
    .sort((a, b) => a.deliveryPct - b.deliveryPct);
};

// ── VENDOR-WISE SHIPMENT STATISTICS ─────────────────────────────────────────────
export const getVendorStats = (shipments, from, to, tplCouriers) => {
  const filtered = filterByDateRange(shipments, from, to);
  const vendorMap = {};
  // Initialize with all active couriers
  (tplCouriers || []).forEach((courier) => {
    if (courier.active) {
      vendorMap[courier.id] = {
        vendorId: courier.id,
        totalOrders: 0,
        delivered: 0,
        returned: 0,
        inTransit: 0,
      };
    }
  });
  filtered.forEach((s) => {
    const vendorId = s.courierId || "self";
    if (!vendorMap[vendorId]) {
      vendorMap[vendorId] = {
        vendorId,
        totalOrders: 0,
        delivered: 0,
        returned: 0,
        inTransit: 0,
      };
    }
    vendorMap[vendorId].totalOrders++;
    if (s.status === "Delivered") vendorMap[vendorId].delivered++;
    if (RETURN_STATUSES.includes(s.status)) vendorMap[vendorId].returned++;
    if (["Picked Up", "In Transit", "Out for Delivery", "Delivery in Progress"].includes(s.status)) {
      vendorMap[vendorId].inTransit++;
    }
  });

  return Object.values(vendorMap)
    .filter((item) => item.totalOrders > 0) // Only show vendors with actual shipments
    .map((item) => ({
      ...item,
      deliveredPct: item.totalOrders > 0 ? (item.delivered / item.totalOrders) * 100 : 0,
    }));
};

// ── COURIER PERFORMANCE & SLA ANALYSIS ─────────────────────────────────────────
export const getCourierSLAData = (shipments, from, to, tplCouriers, slaWeights, finalStatuses) => {
  const filtered = filterByDateRange(shipments, from, to);
  const courierMap = {};
  const agingThreshold = 10; // days
  const finalStatusSet = new Set(finalStatuses || []);

  // Initialize with all active couriers
  (tplCouriers || []).forEach((courier) => {
    if (courier.active) {
      courierMap[courier.id] = {
        courierId: courier.id,
        totalOrders: 0,
        delivered: 0,
        returned: 0,
        agingCount: 0,
      };
    }
  });

  filtered.forEach((s) => {
    const courierId = s.courierId || "self";
    if (!courierMap[courierId]) {
      courierMap[courierId] = {
        courierId,
        totalOrders: 0,
        delivered: 0,
        returned: 0,
        agingCount: 0,
      };
    }
    courierMap[courierId].totalOrders++;
    if (s.status === "Delivered") courierMap[courierId].delivered++;
    if (RETURN_STATUSES.includes(s.status)) courierMap[courierId].returned++;
    const days = getAgingDays(s);
    if (!finalStatusSet.has(s.status) && days >= agingThreshold) {
      courierMap[courierId].agingCount++;
    }
  });

  const weights = slaWeights || { delivery: 0.6, return: 0.25, aging: 0.15 };

  return Object.values(courierMap)
    .filter((item) => item.totalOrders > 0) // Only show couriers with actual shipments
    .map((item) => {
      const deliveryRate = item.totalOrders > 0 ? (item.delivered / item.totalOrders) * 100 : 0;
      const returnRate = item.totalOrders > 0 ? (item.returned / item.totalOrders) * 100 : 0;
      const agingPenalty = item.totalOrders > 0 ? (item.agingCount / item.totalOrders) * 100 : 0;
      const performanceScore =
        weights.delivery * deliveryRate +
        weights.return * (100 - returnRate) +
        weights.aging * (100 - agingPenalty);
      return {
        ...item,
        deliveryRate,
        returnRate,
        agingCount: item.agingCount,
        agingPenalty,
        performanceScore: Math.round(performanceScore),
      };
    });
};

// ── AGING SUMMARY MATRIX ────────────────────────────────────────────────────────
export const getAgingSummary = (shipments, from, to, tplCouriers, agingBuckets, finalStatuses) => {
  const filtered = filterByDateRange(shipments, from, to);
  const agingMap = {};
  const finalStatusSet = new Set(finalStatuses || []);
  const buckets = agingBuckets || [
    { key: "0", label: "0-DAY", minDays: 0, maxDays: 0 },
    { key: "1-2", label: "1-2-DAYS", minDays: 1, maxDays: 2 },
    { key: "3-4", label: "3-4-DAYS", minDays: 3, maxDays: 4 },
    { key: "5-6", label: "5-6-DAYS", minDays: 5, maxDays: 6 },
    { key: "7-8", label: "7-8-DAYS", minDays: 7, maxDays: 8 },
    { key: "9+", label: "9+-DAYS", minDays: 9, maxDays: 999 },
  ];

  // Initialize with all active couriers
  const courierIds = new Set(["self"]);
  (tplCouriers || []).forEach((courier) => {
    if (courier.active) courierIds.add(courier.id);
  });

  filtered.forEach((s) => {
    const courierId = s.courierId || "self";
    courierIds.add(courierId);
    if (finalStatusSet.has(s.status)) return; // Skip final statuses

    const days = getAgingDays(s);
    const bucket = getAgingBucket(days);
    if (!agingMap[courierId]) {
      agingMap[courierId] = {};
      buckets.forEach((b) => {
        agingMap[courierId][b.key] = 0;
      });
    }
    agingMap[courierId][bucket]++;
  });

  const rows = Array.from(courierIds)
    .filter((courierId) => agingMap[courierId]) // Only include couriers with actual aging data
    .map((courierId) => ({
      courierId,
      buckets: agingMap[courierId] || {},
    }));

  return { rows, buckets };
};

// ── COD COLLECTION TRACKER ─────────────────────────────────────────────────────
export const getCODCollectionData = (shipments, from, to) => {
  const filtered = filterByDateRange(shipments, from, to);
  
  const stats = {
    totalCOD: 0,
    collectedCOD: 0,
    pendingCOD: 0,
    deliveredParcels: 0,
    codReleased: 0,
    codUnreleased: 0,
  };

  filtered.forEach((s) => {
    const cod = Number((s.cod || "0").replace(/[^\d.-]/g, "")) || 0;
    if (cod === 0) return;

    stats.totalCOD += cod;

    if (s.status === "Delivered") {
      stats.deliveredParcels++;
      if (s.codStatus === "Released" || s.codRemitted === true || s.cod_remitted === true) {
        stats.collectedCOD += cod;
        stats.codReleased++;
      } else {
        stats.pendingCOD += cod;
        stats.codUnreleased++;
      }
    }
  });

  return {
    ...stats,
    collectionRate: stats.totalCOD > 0 ? (stats.collectedCOD / stats.totalCOD) * 100 : 0,
    pendingRate: stats.totalCOD > 0 ? (stats.pendingCOD / stats.totalCOD) * 100 : 0,
  };
};

// ── TOP CITIES BY VOLUME ────────────────────────────────────────────────────────
export const getTopCitiesByVolume = (shipments, from, to, limit = 10) => {
  const filtered = filterByDateRange(shipments, from, to);
  const cityMap = {};

  filtered.forEach((s) => {
    const city = s.city || "Unknown";
    if (!cityMap[city]) {
      cityMap[city] = {
        city,
        total: 0,
        delivered: 0,
        returned: 0,
        inTransit: 0,
        totalCOD: 0,
        collectedCOD: 0,
      };
    }
    cityMap[city].total++;
    
    if (s.status === "Delivered") {
      cityMap[city].delivered++;
      const cod = Number((s.cod || "0").replace(/[^\d.-]/g, "")) || 0;
      cityMap[city].totalCOD += cod;
      if (s.codStatus === "Released" || s.codRemitted === true || s.cod_remitted === true) {
        cityMap[city].collectedCOD += cod;
      }
    }
    
    if (RETURN_STATUSES.includes(s.status)) {
      cityMap[city].returned++;
    }
    
    if (["Picked Up", "In Transit", "Out for Delivery", "Delivery in Progress"].includes(s.status)) {
      cityMap[city].inTransit++;
    }
  });

  return Object.values(cityMap)
    .map((item) => ({
      ...item,
      deliveryRate: item.total > 0 ? (item.delivered / item.total) * 100 : 0,
      returnRate: item.total > 0 ? (item.returned / item.total) * 100 : 0,
    }))
    .sort((a, b) => b.total - a.total)
    .slice(0, limit);
};

// ── DAILY REVENUE TREND ─────────────────────────────────────────────────────────
export const getDailyRevenueTrend = (shipments, from, to, days = 30) => {
  const filtered = filterByDateRange(shipments, from, to);
  const trendMap = {};
  
  // Initialize last N days
  const today = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(today);
    date.setDate(date.getDate() - i);
    const dateKey = date.toISOString().split("T")[0];
    trendMap[dateKey] = {
      date: dateKey,
      day: date.toLocaleDateString("en-US", { weekday: "short" }),
      shipments: 0,
      revenue: 0,
      delivered: 0,
      returned: 0,
    };
  }

  filtered.forEach((s) => {
    const dateKey = (s.date || s.createdAt) ? new Date(s.date || s.createdAt).toISOString().split("T")[0] : null;
    if (!dateKey || !trendMap[dateKey]) return;

    trendMap[dateKey].shipments++;
    
    if (s.status === "Delivered") {
      const cod = Number((s.cod || "0").replace(/[^\d.-]/g, "")) || 0;
      trendMap[dateKey].revenue += cod;
      trendMap[dateKey].delivered++;
    }
    
    if (RETURN_STATUSES.includes(s.status)) {
      trendMap[dateKey].returned++;
    }
  });

  return Object.values(trendMap).sort((a, b) => a.date.localeCompare(b.date));
};

// ── PICKUP vs DELIVERY COMPARISON ──────────────────────────────────────────────
export const getPickupDeliveryComparison = (shipments, from, to) => {
  const filtered = filterByDateRange(shipments, from, to);
  
  const stats = {
    pickupScheduled: 0,
    pickedUp: 0,
    inTransit: 0,
    outForDelivery: 0,
    delivered: 0,
    returned: 0,
    failedDelivery: 0,
    onHold: 0,
    cancelled: 0,
  };

  filtered.forEach((s) => {
    const status = s.status || "";
    if (status === "Pickup Scheduled") stats.pickupScheduled++;
    else if (status === "Picked Up") stats.pickedUp++;
    else if (status === "In Transit") stats.inTransit++;
    else if (status === "Out for Delivery" || status === "Delivery in Progress") stats.outForDelivery++;
    else if (status === "Delivered") stats.delivered++;
    else if (RETURN_STATUSES.includes(status)) stats.returned++;
    else if (["Delivery Failed", "Address Issue", "Customer Not Available"].includes(status)) stats.failedDelivery++;
    else if (status === "On Hold") stats.onHold++;
    else if (status === "Cancelled") stats.cancelled++;
  });

  return stats;
};
