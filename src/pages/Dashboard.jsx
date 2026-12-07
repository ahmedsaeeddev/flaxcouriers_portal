import React, { useContext, useState, useMemo, useEffect } from "react";
import {
  Package, CheckCircle2, CheckCircle, Truck, Clock, RotateCcw, Wallet, TrendingUp, TrendingDown,
  ChevronRight, PackagePlus, Boxes, BarChart3, AlertTriangle, ShieldCheck, ShoppingBag, Plus,
  FileText, Calendar, Filter, X, Search, User, ArrowLeft, ArrowRight, MapPin, Route,
  Warehouse, RefreshCw, ArrowDownUp, Zap, Settings, Navigation, PackageSearch,
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  Cell,
} from "recharts";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import Badge, { StatusPill } from "../components/ui/Badge";
import BulkStatusUpdateModal from "../components/BulkStatusUpdateModal";
import AdviceParcelModal from "../components/AdviceParcelModal";
import { AppContext } from "../context/AppContext";
import { useLanguage } from "../context/LanguageContext";
import {
  formatPKR,
  formatCompactNumber,
  statusStyle,
} from "../lib/constants";
import {
  filterByDateRange,
  getStatusCardsData,
  getKPICardsData,
  getRiderPerformanceData,
  getCustomersBalanceData,
  getCustomerOrderSummary,
  getVendorStats,
  getCourierSLAData,
  getAgingSummary,
} from "../lib/dashboardHelpers";

const ICON_MAP = {
  Clock, FileText, Truck, CheckCircle, Package, Route, MapPin, Navigation, AlertTriangle,
  RotateCcw, Warehouse, RefreshCw, ArrowLeft, User, Zap, PackagePlus, ArrowRight,
};

export default function Dashboard({ go }) {
  const { shipments, userShipments, customers, thirdPartyRiders, deliverySheets, settings, userRole, updateShipmentsStatus } = useContext(AppContext);
  const { t } = useLanguage();
  const [showBulkStatusModal, setShowBulkStatusModal] = useState(false);
  const [bulkStatusInitialIds, setBulkStatusInitialIds] = useState([]);
  const [showAdviceParcel, setShowAdviceParcel] = useState(false);
  const [dateRange, setDateRange] = useState({ from: null, to: null });
  const [statusSearch, setStatusSearch] = useState("");
  const [customerSearch, setCustomerSearch] = useState("");
  const [showReportPanel, setShowReportPanel] = useState(false);
  const [showCustomizeStatus, setShowCustomizeStatus] = useState(false);

  const NAVY = settings.primaryColor || "#0A2342";
  const YELLOW = settings.accentColor || "#F4C430";

  // Initialize date range (Jan 1 current year to today)
  useEffect(() => {
    const saved = localStorage.getItem("fcs_dashboard_date_range");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setDateRange(parsed);
      } catch (e) {}
    } else {
      const now = new Date();
      const from = new Date(now.getFullYear(), 0, 1);
      setDateRange({ from: from.toISOString().split("T")[0], to: now.toISOString().split("T")[0] });
    }
  }, []);

  // Persist date range
  useEffect(() => {
    localStorage.setItem("fcs_dashboard_date_range", JSON.stringify(dateRange));
  }, [dateRange]);

  const activeShipments = userRole === "admin" ? shipments : (userShipments || []);
  const filteredShipments = filterByDateRange(activeShipments, dateRange.from, dateRange.to);

  // Status Cards (dynamic from settings)
  const statusConfig = settings.dashboard?.statusConfig || [];
  const statusCards = useMemo(() => getStatusCardsData(activeShipments, dateRange.from, dateRange.to, statusConfig), [activeShipments, dateRange, statusConfig]);
  const filteredStatusCards = statusCards.filter((card) => {
    if (!statusSearch) return true;
    return card.label.toLowerCase().includes(statusSearch.toLowerCase());
  });

  // KPI Cards
  const kpiData = useMemo(() => getKPICardsData(activeShipments, dateRange.from, dateRange.to), [activeShipments, dateRange]);

  // Rider Performance
  const riderPerformance = useMemo(() => {
    if (userRole !== "admin") return [];
    return getRiderPerformanceData(activeShipments, thirdPartyRiders, deliverySheets, dateRange.from, dateRange.to);
  }, [activeShipments, thirdPartyRiders, deliverySheets, dateRange, userRole]);

  // Customers Balance
  const customersBalance = useMemo(() => {
    if (userRole !== "admin") return [];
    return getCustomersBalanceData(activeShipments, customers, dateRange.from, dateRange.to);
  }, [activeShipments, customers, dateRange, userRole]);

  // Customer Order Summary
  const customerOrders = useMemo(() => {
    if (userRole !== "admin") return [];
    return getCustomerOrderSummary(activeShipments, customers, dateRange.from, dateRange.to);
  }, [activeShipments, customers, dateRange, userRole]);

  // Vendor Stats (dynamic from settings)
  const tplCouriers = settings.dashboard?.tplCouriers || [];
  const vendorStats = useMemo(() => {
    if (userRole !== "admin") return [];
    return getVendorStats(activeShipments, dateRange.from, dateRange.to, tplCouriers);
  }, [activeShipments, dateRange, userRole, tplCouriers]);

  // Courier SLA (dynamic from settings)
  const slaWeights = settings.dashboard?.slaWeights || { delivery: 0.6, return: 0.25, aging: 0.15 };
  const finalStatuses = settings.dashboard?.finalStatuses || [];
  const courierSLA = useMemo(() => {
    if (userRole !== "admin") return [];
    return getCourierSLAData(activeShipments, dateRange.from, dateRange.to, tplCouriers, slaWeights, finalStatuses);
  }, [activeShipments, dateRange, userRole, tplCouriers, slaWeights, finalStatuses]);

  // Aging Summary (dynamic from settings)
  const agingBuckets = settings.dashboard?.agingBuckets || [];
  const agingData = useMemo(() => {
    if (userRole !== "admin") return { rows: [], buckets: agingBuckets };
    return getAgingSummary(activeShipments, dateRange.from, dateRange.to, tplCouriers, agingBuckets, finalStatuses);
  }, [activeShipments, dateRange, userRole, tplCouriers, agingBuckets, finalStatuses]);

  const handleBulkStatusSubmit = async (ids, status) => {
    const result = await updateShipmentsStatus(ids, status);
    if (result?.skipped?.length) {
      alert(`Updated ${result.updated} parcel(s). Skipped ${result.skipped.length}: ${result.skipped.map((item) => `${item.id} (${item.reason})`).join(", ")}`);
    }
    return result;
  };

  const progressColor = (pct) => {
    if (pct >= 80) return "bg-emerald-500";
    if (pct >= 50) return "bg-amber-500";
    return "bg-red-500";
  };

  const agingBadgeColor = (count) => {
    if (count === 0) return "bg-emerald-100 text-emerald-700";
    return "bg-red-100 text-red-700";
  };

  return (
    <div className="p-5 lg:p-8 space-y-6">
      {/* Global Filter */}
      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2 text-slate-600">
            <Calendar size={16} />
            <span className="text-sm font-medium">Date Range:</span>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={dateRange.from || ""}
              onChange={(e) => setDateRange((prev) => ({ ...prev, from: e.target.value }))}
              max={dateRange.to || new Date().toISOString().split("T")[0]}
              className="px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
            <span className="text-slate-400">to</span>
            <input
              type="date"
              value={dateRange.to || ""}
              onChange={(e) => setDateRange((prev) => ({ ...prev, to: e.target.value }))}
              max={new Date().toISOString().split("T")[0]}
              className="px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>
          <button
            onClick={() => setDateRange({ from: null, to: null })}
            className="text-xs text-slate-500 hover:text-slate-700 underline"
          >
            Clear
          </button>
        </div>
      </Card>

      {/* Header Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
            userRole === "admin" ? "bg-amber-400 text-[#0A2342]" : "bg-emerald-400 text-emerald-950"
          }`}>
            {userRole === "admin" ? "Admin" : "Merchant"}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setShowAdviceParcel(true)} className="!bg-[#F4C430] !text-[#0A2342]">
            <PackagePlus size={16} /> Advice Parcel
          </Button>
          <Button variant="outline" onClick={() => setShowReportPanel(true)}>
            <BarChart3 size={16} /> Report Panel
          </Button>
          {userRole === "admin" && (
            <Button variant="outline" onClick={() => setShowCustomizeStatus(true)}>
              <Settings size={16} /> Customize Status
            </Button>
          )}
        </div>
      </div>

      {/* Status Cards */}
      <div className="flex items-center gap-2 mb-2">
        <Search size={14} className="text-slate-400" />
        <input
          value={statusSearch}
          onChange={(e) => setStatusSearch(e.target.value)}
          placeholder="Search status cards..."
          className="px-2 py-1 border border-slate-200 rounded-lg text-xs w-48"
        />
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
        {filteredStatusCards.map((card) => {
          const Icon = ICON_MAP[card.icon] || Package;
          return (
            <Card
              key={card.key}
              className="p-4 cursor-pointer hover:shadow-md transition-shadow"
              onClick={() => go("shipments")}
            >
              <div className="flex items-center gap-2 mb-2">
                <div className="p-2 rounded-lg" style={{ backgroundColor: `${card.color}20`, color: card.color }}>
                  <Icon size={16} />
                </div>
                <span className="text-xs font-semibold text-slate-600">{card.label}</span>
              </div>
              <div className="text-2xl font-bold" style={{ color: card.color }}>{card.count}</div>
            </Card>
          );
        })}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
        {[
          { label: "Total Parcel", value: kpiData.totalParcel, icon: Package },
          { label: "Total Charges", value: formatPKR(kpiData.totalCharges), icon: Wallet },
          { label: "Unpaid D/R", value: formatPKR(kpiData.unpaidCharges), icon: TrendingDown },
          { label: "Unpaid COD", value: formatPKR(kpiData.unpaidCOD), icon: Wallet },
          { label: "D.C Receivable", value: formatPKR(kpiData.dcReceivable), icon: TrendingUp },
          { label: "Net Amount", value: formatPKR(kpiData.netAmount), icon: Wallet },
          { label: "Delivered Parcel", value: kpiData.deliveredParcel, icon: CheckCircle2 },
        ].map((kpi, idx) => {
          const Icon = kpi.icon;
          return (
            <Card key={idx} className="p-4">
              <div className="flex items-center gap-2 mb-1">
                <Icon size={14} className="text-slate-400" />
                <span className="text-[10px] uppercase font-semibold text-slate-400">{kpi.label}</span>
              </div>
              <div className="text-lg font-bold text-[#0A2342]" title={kpi.value}>{formatCompactNumber(typeof kpi.value === "number" ? kpi.value : 0)}</div>
              <p className="text-[10px] text-slate-400">{dateRange.from} to {dateRange.to}</p>
            </Card>
          );
        })}
      </div>

      {userRole === "admin" && (
        <>
          {/* Rider Performance Table */}
          <Card className="p-5">
            <h3 className="font-display font-bold text-[#0A2342] text-sm mb-4">Rider Performance Analysis (CMS)</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-slate-400 border-b border-slate-100">
                    <th className="pb-3 pr-4">Rider</th>
                    <th className="pb-3 pr-4">Total Given</th>
                    <th className="pb-3 pr-4">Deliv/Undeliv</th>
                    <th className="pb-3 pr-4">Deliv %</th>
                    <th className="pb-3 pr-4">Return Total Given</th>
                    <th className="pb-3 pr-4">Ret/Unret</th>
                    <th className="pb-3 pr-4">Ret %</th>
                  </tr>
                </thead>
                <tbody>
                  {riderPerformance.length === 0 ? (
                    <tr><td colSpan={7} className="py-4 text-center text-slate-400">No rider data</td></tr>
                  ) : (
                    riderPerformance.map((rp) => (
                      <tr key={rp.rider._docId} className="border-b border-slate-50">
                        <td className="py-3 pr-4">
                          <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center text-slate-500">
                              {rp.rider.photo ? <img src={rp.rider.photo} alt="" className="w-full h-full rounded-full object-cover" /> : <User size={14} />}
                            </div>
                            <span className="font-semibold">{rp.rider.name}</span>
                          </div>
                        </td>
                        <td className="py-3 pr-4">{rp.totalGiven}</td>
                        <td className="py-3 pr-4">{rp.delivered}/{rp.undelivered}</td>
                        <td className="py-3 pr-4">
                          <div className="flex items-center gap-2">
                            <div className="w-20 h-2 bg-slate-100 rounded-full overflow-hidden">
                              <div className={`h-full ${progressColor(rp.deliveryPct)}`} style={{ width: `${rp.deliveryPct}%` }} />
                            </div>
                            <span className="text-[10px]">{rp.deliveryPct.toFixed(1)}%</span>
                          </div>
                        </td>
                        <td className="py-3 pr-4">{rp.returnTotalGiven}</td>
                        <td className="py-3 pr-4">{rp.returned}/{rp.unreturned}</td>
                        <td className="py-3 pr-4">
                          <div className="flex items-center gap-2">
                            <div className="w-20 h-2 bg-slate-100 rounded-full overflow-hidden">
                              <div className={`h-full ${progressColor(rp.returnPct)}`} style={{ width: `${rp.returnPct}%` }} />
                            </div>
                            <span className="text-[10px]">{rp.returnPct.toFixed(1)}%</span>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Customers Balance Summary */}
          <Card className="p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display font-bold text-[#0A2342] text-sm">Customers Balance Summary</h3>
              <input
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                placeholder="Search customer..."
                className="px-2 py-1 border border-slate-200 rounded-lg text-xs w-40"
              />
            </div>
            <div className="max-h-64 overflow-y-auto">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-white">
                  <tr className="text-left text-slate-400 border-b border-slate-100">
                    <th className="pb-3 pr-4">Name</th>
                    <th className="pb-3 pr-4">Brand</th>
                    <th className="pb-3 pr-4">Status</th>
                    <th className="pb-3 pr-4">Unpaid Parcels</th>
                    <th className="pb-3 pr-4">Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {customersBalance.filter((cb) => !customerSearch || cb.customer.name.toLowerCase().includes(customerSearch.toLowerCase())).length === 0 ? (
                    <tr><td colSpan={5} className="py-4 text-center text-slate-400">No customer data</td></tr>
                  ) : (
                    customersBalance.filter((cb) => !customerSearch || cb.customer.name.toLowerCase().includes(customerSearch.toLowerCase())).map((cb) => (
                      <tr key={cb.customer._docId} className="border-b border-slate-50">
                        <td className="py-3 pr-4 font-semibold">{cb.customer.name}</td>
                        <td className="py-3 pr-4">{cb.customer.brand || "—"}</td>
                        <td className="py-3 pr-4">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${cb.customer.active === false ? "bg-slate-100 text-slate-600" : "bg-emerald-100 text-emerald-700"}`}>
                            {cb.customer.active === false ? "Inactive" : "Active"}
                          </span>
                        </td>
                        <td className="py-3 pr-4">{cb.unpaidParcels} Parcel</td>
                        <td className={`py-3 pr-4 font-medium ${cb.balance > 0 ? "text-red-600" : "text-slate-600"}`}>{cb.balanceFormatted}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Customer Order Summary */}
          <Card className="p-5">
            <h3 className="font-display font-bold text-[#0A2342] text-sm mb-4">Customer Order Summary (Lowest Delivery % First)</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-slate-400 border-b border-slate-100">
                    <th className="pb-3 pr-4">Customer</th>
                    <th className="pb-3 pr-4">Total Orders</th>
                    <th className="pb-3 pr-4">Delivered</th>
                    <th className="pb-3 pr-4">Returned</th>
                    <th className="pb-3 pr-4">In Transit</th>
                    <th className="pb-3 pr-4">Delivery %</th>
                  </tr>
                </thead>
                <tbody>
                  {customerOrders.length === 0 ? (
                    <tr><td colSpan={6} className="py-4 text-center text-slate-400">No order data</td></tr>
                  ) : (
                    customerOrders.map((co) => (
                      <tr key={co.customer._docId} className="border-b border-slate-50">
                        <td className="py-3 pr-4">
                          <div>
                            <p className="font-semibold">{co.customer.name}</p>
                            <p className="text-[10px] text-slate-400">{co.customer.brand || "—"}</p>
                          </div>
                        </td>
                        <td className="py-3 pr-4">{co.totalOrders}</td>
                        <td className="py-3 pr-4">{co.delivered}</td>
                        <td className="py-3 pr-4">{co.returned}</td>
                        <td className="py-3 pr-4">{co.inTransit}</td>
                        <td className="py-3 pr-4">
                          <div className="flex items-center gap-2">
                            <div className="w-20 h-2 bg-slate-100 rounded-full overflow-hidden">
                              <div className={`h-full ${progressColor(co.deliveryPct)}`} style={{ width: `${co.deliveryPct}%` }} />
                            </div>
                            <span className="text-[10px]">{co.deliveryPct.toFixed(1)}%</span>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Vendor-wise Shipment Statistics */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Card className="p-5">
              <h3 className="font-display font-bold text-[#0A2342] text-sm mb-4">Vendor-wise Shipment Statistics</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-left text-slate-400 border-b border-slate-100">
                      <th className="pb-3 pr-4">Vendor</th>
                      <th className="pb-3 pr-4">Total Orders</th>
                      <th className="pb-3 pr-4">Delivered</th>
                      <th className="pb-3 pr-4">Returned</th>
                      <th className="pb-3 pr-4">In Transit</th>
                      <th className="pb-3 pr-4">Delivered %</th>
                    </tr>
                  </thead>
                  <tbody>
                    {vendorStats.length === 0 ? (
                      <tr><td colSpan={6} className="py-4 text-center text-slate-400">No vendor data</td></tr>
                    ) : (
                      [...vendorStats, {
                        vendorId: "total",
                        totalOrders: vendorStats.reduce((sum, v) => sum + v.totalOrders, 0),
                        delivered: vendorStats.reduce((sum, v) => sum + v.delivered, 0),
                        returned: vendorStats.reduce((sum, v) => sum + v.returned, 0),
                        inTransit: vendorStats.reduce((sum, v) => sum + v.inTransit, 0),
                        deliveredPct: vendorStats.length > 0 ? (vendorStats.reduce((sum, v) => sum + v.delivered, 0) / vendorStats.reduce((sum, v) => sum + v.totalOrders, 0)) * 100 : 0,
                      }].map((vs) => (
                        <tr key={vs.vendorId} className={`border-b border-slate-50 ${vs.vendorId === "total" ? "bg-slate-50 font-semibold" : ""}`}>
                          <td className="py-3 pr-4">
                            {vs.vendorId === "total" ? "Total" : tplCouriers.find((c) => c.id === vs.vendorId)?.name || vs.vendorId}
                          </td>
                          <td className="py-3 pr-4">{vs.totalOrders}</td>
                          <td className="py-3 pr-4">{vs.delivered}</td>
                          <td className="py-3 pr-4">{vs.returned}</td>
                          <td className="py-3 pr-4">{vs.inTransit}</td>
                          <td className="py-3 pr-4">
                            <div className="flex items-center gap-2">
                              <div className="w-16 h-2 bg-slate-100 rounded-full overflow-hidden">
                                <div className={`h-full ${progressColor(vs.deliveredPct)}`} style={{ width: `${vs.deliveredPct}%` }} />
                              </div>
                              <span className="text-[10px]">{vs.deliveredPct.toFixed(1)}%</span>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card className="p-5">
              <h3 className="font-display font-bold text-[#0A2342] text-sm mb-4">Orders by Vendor</h3>
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={vendorStats}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                    <XAxis dataKey="vendorId" tickFormatter={(v) => tplCouriers.find((c) => c.id === v)?.name || v} stroke="#94A3B8" fontSize={11} tickLine={false} />
                    <YAxis stroke="#94A3B8" fontSize={11} tickLine={false} />
                    <Tooltip />
                    <Bar dataKey="totalOrders" fill={YELLOW} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          {/* Courier Performance & SLA Analysis */}
          <Card className="p-5">
            <h3 className="font-display font-bold text-[#0A2342] text-sm mb-4">Courier Performance & SLA Analysis</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-slate-400 border-b border-slate-100">
                    <th className="pb-3 pr-4">Courier</th>
                    <th className="pb-3 pr-4">Total Orders</th>
                    <th className="pb-3 pr-4">Delivery Rate</th>
                    <th className="pb-3 pr-4">Return Rate</th>
                    <th className="pb-3 pr-4">Pending (Aging)</th>
                    <th className="pb-3 pr-4">Performance Score</th>
                  </tr>
                </thead>
                <tbody>
                  {courierSLA.length === 0 ? (
                    <tr><td colSpan={6} className="py-4 text-center text-slate-400">No SLA data</td></tr>
                  ) : (
                    courierSLA.map((sla) => (
                      <tr key={sla.courierId} className="border-b border-slate-50">
                        <td className="py-3 pr-4">{tplCouriers.find((c) => c.id === sla.courierId)?.name || sla.courierId}</td>
                        <td className="py-3 pr-4">{sla.totalOrders}</td>
                        <td className="py-3 pr-4">{sla.deliveryRate.toFixed(1)}%</td>
                        <td className="py-3 pr-4">{sla.returnRate.toFixed(1)}%</td>
                        <td className="py-3 pr-4">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${agingBadgeColor(sla.agingCount)}`}>
                            {sla.agingCount === 0 ? "All Clear" : `${sla.agingCount} (10+d)`}
                          </span>
                        </td>
                        <td className="py-3 pr-4">
                          <div className="flex items-center gap-2">
                            <div className="w-16 h-2 bg-slate-100 rounded-full overflow-hidden">
                              <div className={`h-full ${progressColor(sla.performanceScore)}`} style={{ width: `${sla.performanceScore}%` }} />
                            </div>
                            <span className="text-[10px] font-semibold">{sla.performanceScore}/100</span>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Aging Summary */}
          <Card className="p-5">
            <h3 className="font-display font-bold text-[#0A2342] text-sm mb-4">Courier Pending Deliveries (Aging Summary)</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-slate-400 border-b border-slate-100">
                    <th className="pb-3 pr-4">Courier</th>
                    {agingData.buckets.map((bucket) => (
                      <th key={bucket.key} className="pb-3 pr-4">{bucket.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {agingData.rows.length === 0 ? (
                    <tr><td colSpan={agingData.buckets.length + 1} className="py-4 text-center text-slate-400">No aging data</td></tr>
                  ) : (
                    agingData.rows.map((row) => (
                      <tr key={row.courierId} className="border-b border-slate-50">
                        <td className="py-3 pr-4 font-semibold">{tplCouriers.find((c) => c.id === row.courierId)?.name || row.courierId}</td>
                        {agingData.buckets.map((bucket) => {
                          const count = row.buckets[bucket.key] || 0;
                          return (
                            <td key={bucket.key} className="py-3 pr-4">
                              {count > 0 ? (
                                <button
                                  onClick={() => go("shipments")}
                                  className="px-2 py-1 bg-blue-50 text-blue-700 rounded hover:bg-blue-100 transition text-xs font-semibold"
                                >
                                  {count}
                                </button>
                              ) : (
                                <span className="text-slate-300">—</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      {/* Modals */}
      {showBulkStatusModal && (
        <BulkStatusUpdateModal
          isOpen={showBulkStatusModal}
          onClose={() => setShowBulkStatusModal(false)}
          shipments={shipments}
          initialShipmentIds={bulkStatusInitialIds}
          onSubmit={handleBulkStatusSubmit}
        />
      )}

      {showAdviceParcel && (
        <AdviceParcelModal
          isOpen={showAdviceParcel}
          onClose={() => setShowAdviceParcel(false)}
        />
      )}

      {showReportPanel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white rounded-xl shadow-2xl p-6 w-full max-w-md">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-[#0A2342]">Report Panel</h3>
              <button onClick={() => setShowReportPanel(false)}><X size={18} /></button>
            </div>
            <p className="text-sm text-slate-600 mb-4">Export Excel/PDF by status, customer, courier, rider, date range.</p>
            <p className="text-xs text-slate-400">Feature coming soon.</p>
            <Button onClick={() => setShowReportPanel(false)} className="mt-4 w-full">Close</Button>
          </div>
        </div>
      )}

      {showCustomizeStatus && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white rounded-xl shadow-2xl p-6 w-full max-w-md">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-[#0A2342]">Customize Status</h3>
              <button onClick={() => setShowCustomizeStatus(false)}><X size={18} /></button>
            </div>
            <p className="text-sm text-slate-600 mb-4">Manage status labels, colour, icon, order, visibility, and mapping to courier-API statuses.</p>
            <p className="text-xs text-slate-400">Feature coming soon.</p>
            <Button onClick={() => setShowCustomizeStatus(false)} className="mt-4 w-full">Close</Button>
          </div>
        </div>
      )}
    </div>
  );
}
