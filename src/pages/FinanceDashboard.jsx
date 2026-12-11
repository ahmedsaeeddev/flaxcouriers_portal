import React, { useContext, useMemo, useState } from "react";
import {
  Wallet,
  FileText,
  TrendingUp,
  AlertCircle,
  CheckCircle,
  Clock,
  DollarSign,
  ArrowUpRight,
  ArrowDownRight,
  Calendar,
} from "lucide-react";
import Card from "../components/ui/Card";
import { AppContext } from "../context/AppContext";
import { parseMoney } from "../lib/invoiceCalculations";

function StatCard({ title, value, subtitle, icon: Icon, color = "#0A2342" }) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">{title}</p>
          <p className="mt-2 text-2xl font-bold text-[#0A2342]">{value}</p>
          {subtitle && <p className="mt-1 text-xs text-slate-400">{subtitle}</p>}
        </div>
        <div
          className="p-3 rounded-xl"
          style={{ backgroundColor: `${color}15`, color }}
        >
          <Icon size={20} />
        </div>
      </div>
    </Card>
  );
}

export default function FinanceDashboard({ go }) {
  const {
    invoices,
    payments,
    creditNotes,
    debitNotes,
    shipmentCharges,
    codSettlements,
    customers,
  } = useContext(AppContext);

  const [selectedPeriod, setSelectedPeriod] = useState("month");

  // Calculate metrics
  const metrics = useMemo(() => {
    const totalInvoices = invoices.length;
    const totalInvoiceAmount = invoices.reduce(
      (sum, invoice) => sum + parseMoney(invoice.netPayable ?? invoice.netTotal ?? invoice.amount),
      0
    );

    const paidInvoices = invoices.filter((inv) => inv.status === "Paid" || inv.status === "Issued");
    const pendingInvoices = invoices.filter((inv) => inv.status === "Pending" || inv.status === "Draft" || inv.status === "Posted");

    const totalPayments = payments
      .filter((payment) => payment.direction !== "courier_to_shipper")
      .reduce((sum, payment) => sum + Math.abs(Number(payment.amount) || 0), 0);
    const totalPayouts = payments
      .filter((payment) => payment.direction === "courier_to_shipper")
      .reduce((sum, payment) => sum + Math.abs(Number(payment.amount) || 0), 0);
    const totalCreditNotes = creditNotes.reduce((sum, cn) => sum + (cn.amount || 0), 0);
    const totalDebitNotes = debitNotes.reduce((sum, dn) => sum + (dn.amount || 0), 0);

    const totalCharges = shipmentCharges.reduce((sum, sc) => sum + (sc.total || 0), 0);
    const totalCODSettlements = codSettlements.reduce((sum, cs) => sum + (cs.netPayable || 0), 0);

    // Outstanding amount
    const outstandingAmount = totalInvoiceAmount + totalPayments - totalPayouts - totalCreditNotes + totalDebitNotes;

    // Aging calculation
    const now = new Date();
    const aging = {
      current: 0,
      days30: 0,
      days60: 0,
      days90: 0,
      over90: 0,
    };

    invoices.forEach((inv) => {
      if (inv.status === "Paid" || inv.status === "Issued") return;
      const invoiceDate = new Date(inv.date || Date.now());
      const daysDiff = Math.floor((now - invoiceDate) / (1000 * 60 * 60 * 24));
      const amount = parseFloat(String(inv.amount || "").replace(/[^\d.-]/g, "")) || 0;

      if (daysDiff <= 30) aging.current += amount;
      else if (daysDiff <= 60) aging.days30 += amount;
      else if (daysDiff <= 90) aging.days60 += amount;
      else if (daysDiff <= 120) aging.days90 += amount;
      else aging.over90 += amount;
    });

    return {
      totalInvoices,
      totalInvoiceAmount,
      paidInvoices: paidInvoices.length,
      pendingInvoices: pendingInvoices.length,
      totalPayments,
      totalPayouts,
      totalCreditNotes,
      totalDebitNotes,
      totalCharges,
      totalCODSettlements,
      outstandingAmount,
      aging,
    };
  }, [invoices, payments, creditNotes, debitNotes, shipmentCharges, codSettlements]);

  const formatCurrency = (value) => {
    return `Rs ${Number(value || 0).toLocaleString()}`;
  };

  return (
    <div className="space-y-6 p-5 lg:p-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0A2342]">Finance Dashboard</h1>
          <p className="text-sm text-slate-500 mt-1">Overview of financial metrics and outstanding balances</p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={selectedPeriod}
            onChange={(e) => setSelectedPeriod(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
          >
            <option value="week">This Week</option>
            <option value="month">This Month</option>
            <option value="quarter">This Quarter</option>
            <option value="year">This Year</option>
          </select>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Revenue"
          value={formatCurrency(metrics.totalInvoiceAmount)}
          subtitle={`${metrics.totalInvoices} invoices`}
          icon={TrendingUp}
          color="#10B981"
        />
        <StatCard
          title="Outstanding"
          value={formatCurrency(metrics.outstandingAmount)}
          subtitle={`${metrics.pendingInvoices} pending invoices`}
          icon={Clock}
          color="#F59E0B"
        />
        <StatCard
          title="Payments Received"
          value={formatCurrency(metrics.totalPayments)}
          subtitle={`${metrics.paidInvoices} paid invoices`}
          icon={CheckCircle}
          color="#3B82F6"
        />
        <StatCard
          title="COD Settlements"
          value={formatCurrency(metrics.totalCODSettlements)}
          subtitle={`${codSettlements.length} settlements`}
          icon={Wallet}
          color="#8B5CF6"
        />
      </div>

      {/* Secondary Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          title="Total Charges"
          value={formatCurrency(metrics.totalCharges)}
          subtitle={`${shipmentCharges.length} shipments`}
          icon={FileText}
          color="#06B6D4"
        />
        <StatCard
          title="Credit Notes"
          value={formatCurrency(metrics.totalCreditNotes)}
          subtitle={`${creditNotes.length} notes`}
          icon={ArrowDownRight}
          color="#EF4444"
        />
        <StatCard
          title="Debit Notes"
          value={formatCurrency(metrics.totalDebitNotes)}
          subtitle={`${debitNotes.length} notes`}
          icon={ArrowUpRight}
          color="#F97316"
        />
        <StatCard
          title="Active Customers"
          value={customers.length}
          subtitle="Total customer accounts"
          icon={DollarSign}
          color="#0A2342"
        />
        <StatCard
          title="Payouts Made"
          value={formatCurrency(metrics.totalPayouts)}
          subtitle="Paid to shippers"
          icon={ArrowDownRight}
          color="#EF4444"
        />
      </div>

      {/* Aging Report */}
      <Card className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-[#0A2342]">Invoice Aging Report</h3>
          <button
            onClick={() => go("invoices")}
            className="text-sm text-blue-600 hover:text-blue-700"
          >
            View All Invoices →
          </button>
        </div>
        <div className="grid gap-4 sm:grid-cols-5">
          <div className="text-center p-4 bg-slate-50 rounded-lg">
            <p className="text-xs text-slate-500 uppercase">Current</p>
            <p className="text-lg font-bold text-[#0A2342] mt-1">{formatCurrency(metrics.aging.current)}</p>
            <p className="text-xs text-slate-400">0-30 days</p>
          </div>
          <div className="text-center p-4 bg-slate-50 rounded-lg">
            <p className="text-xs text-slate-500 uppercase">30 Days</p>
            <p className="text-lg font-bold text-amber-600 mt-1">{formatCurrency(metrics.aging.days30)}</p>
            <p className="text-xs text-slate-400">31-60 days</p>
          </div>
          <div className="text-center p-4 bg-slate-50 rounded-lg">
            <p className="text-xs text-slate-500 uppercase">60 Days</p>
            <p className="text-lg font-bold text-orange-600 mt-1">{formatCurrency(metrics.aging.days60)}</p>
            <p className="text-xs text-slate-400">61-90 days</p>
          </div>
          <div className="text-center p-4 bg-slate-50 rounded-lg">
            <p className="text-xs text-slate-500 uppercase">90 Days</p>
            <p className="text-lg font-bold text-red-600 mt-1">{formatCurrency(metrics.aging.days90)}</p>
            <p className="text-xs text-slate-400">91-120 days</p>
          </div>
          <div className="text-center p-4 bg-slate-50 rounded-lg">
            <p className="text-xs text-slate-500 uppercase">Over 90</p>
            <p className="text-lg font-bold text-red-700 mt-1">{formatCurrency(metrics.aging.over90)}</p>
            <p className="text-xs text-slate-400">120+ days</p>
          </div>
        </div>
      </Card>

      {/* Recent Activity */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Recent Invoices */}
        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-[#0A2342]">Recent Invoices</h3>
            <button
              onClick={() => go("invoices")}
              className="text-sm text-blue-600 hover:text-blue-700"
            >
              View All →
            </button>
          </div>
          <div className="space-y-3">
            {invoices.slice(0, 5).map((invoice) => (
              <div key={invoice._docId || invoice.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                <div>
                  <p className="font-medium text-sm text-[#0A2342]">{invoice.id}</p>
                  <p className="text-xs text-slate-500">{invoice.cust}</p>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-sm text-[#0A2342]">{invoice.amount}</p>
                  <span className={`text-xs px-2 py-1 rounded-full ${
                    invoice.status === "Paid" ? "bg-emerald-100 text-emerald-700" :
                    invoice.status === "Issued" ? "bg-blue-100 text-blue-700" :
                    "bg-amber-100 text-amber-700"
                  }`}>
                    {invoice.status}
                  </span>
                </div>
              </div>
            ))}
            {invoices.length === 0 && (
              <p className="text-sm text-slate-400 text-center py-4">No invoices yet</p>
            )}
          </div>
        </Card>

        {/* Recent Payments */}
        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-[#0A2342]">Recent Payments</h3>
            <button
              onClick={() => go("payments")}
              className="text-sm text-blue-600 hover:text-blue-700"
            >
              View All →
            </button>
          </div>
          <div className="space-y-3">
            {payments.slice(0, 5).map((payment) => (
              <div key={payment._docId || payment.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                <div>
                  <p className="font-medium text-sm text-[#0A2342]">{payment.id}</p>
                  <p className="text-xs text-slate-500">{payment.customerName}</p>
                </div>
                <div className="text-right">
                  <p className={`font-semibold text-sm ${payment.direction === "courier_to_shipper" ? "text-red-600" : "text-emerald-600"}`}>
                    {payment.direction === "courier_to_shipper" ? "Paid out " : "Received "}
                    {formatCurrency(payment.amount)}
                  </p>
                  <p className="text-xs text-slate-400">{payment.paymentMethod}</p>
                </div>
              </div>
            ))}
            {payments.length === 0 && (
              <p className="text-sm text-slate-400 text-center py-4">No payments recorded yet</p>
            )}
          </div>
        </Card>
      </div>

      {/* Quick Actions */}
      <Card className="p-6">
        <h3 className="font-semibold text-[#0A2342] mb-4">Quick Actions</h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <button
            onClick={() => go("rate-cards")}
            className="p-4 border border-slate-200 rounded-lg hover:border-blue-300 hover:bg-blue-50 transition-colors text-left"
          >
            <FileText size={20} className="text-blue-600 mb-2" />
            <p className="font-medium text-sm text-[#0A2342]">Rate Cards</p>
            <p className="text-xs text-slate-500 mt-1">Manage pricing rules</p>
          </button>
          <button
            onClick={() => go("payments")}
            className="p-4 border border-slate-200 rounded-lg hover:border-emerald-300 hover:bg-emerald-50 transition-colors text-left"
          >
            <Wallet size={20} className="text-emerald-600 mb-2" />
            <p className="font-medium text-sm text-[#0A2342]">Record Payment</p>
            <p className="text-xs text-slate-500 mt-1">Add customer payments</p>
          </button>
          <button
            onClick={() => go("cod-settlements")}
            className="p-4 border border-slate-200 rounded-lg hover:border-purple-300 hover:bg-purple-50 transition-colors text-left"
          >
            <DollarSign size={20} className="text-purple-600 mb-2" />
            <p className="font-medium text-sm text-[#0A2342]">COD Settlements</p>
            <p className="text-xs text-slate-500 mt-1">Rider cash reconciliation</p>
          </button>
          <button
            onClick={() => go("reports")}
            className="p-4 border border-slate-200 rounded-lg hover:border-orange-300 hover:bg-orange-50 transition-colors text-left"
          >
            <TrendingUp size={20} className="text-orange-600 mb-2" />
            <p className="font-medium text-sm text-[#0A2342]">Reports</p>
            <p className="text-xs text-slate-500 mt-1">Financial analytics</p>
          </button>
        </div>
      </Card>
    </div>
  );
}
