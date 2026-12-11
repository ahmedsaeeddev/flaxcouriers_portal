import React, { useState, useContext } from "react";
import { FileText, Download, Plus, Check } from "lucide-react";
import TableShell from "../components/ui/TableShell";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import Field from "../components/ui/Field";
import { AppContext } from "../context/AppContext";
import { inputCls, SHIPMENT_STATUS_OPTIONS } from "../lib/constants";
import { generateInvoicePDF, generateShipmentInvoicePDF, generateCustomerInvoicePDF } from "../lib/pdfGenerator";
import {
  formatPKR,
  getInvoiceDailyOverview,
  parseMoney,
  resolveInvoiceParcels,
} from "../lib/invoiceCalculations";
import AdminInvoices from "./AdminInvoices";

function getShipperInvoiceStatus(invoice) {
  const status = String(invoice.paymentStatus || invoice.status || "Pending").trim().toLowerCase();
  if (status === "paid") return "Paid";
  if (status === "draft") return "Draft";
  if (status === "overdue") return "Overdue";
  if (["void", "voided", "cancelled", "canceled"].includes(status)) return "Cancelled";
  if (["unpaid", "pending", "issued", "posted", "approved"].includes(status)) return "Pending";
  return status ? status.charAt(0).toUpperCase() + status.slice(1) : "Pending";
}

function getInvoiceTimestamp(invoice) {
  const value = invoice.invoiceDate || invoice.date || invoice.createdAt;
  const date = value && typeof value.toDate === "function" ? value.toDate() : new Date(value || 0);
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}

function getInvoiceDisplayDate(invoice) {
  const timestamp = getInvoiceTimestamp(invoice);
  return timestamp ? new Date(timestamp).toLocaleDateString() : "—";
}

function getInvoiceAmount(invoice) {
  return parseMoney(invoice.netPayable ?? invoice.netTotal ?? invoice.amount);
}

function getLocalDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getShipmentDateKey(shipment) {
  let date = Number.isFinite(shipment.createdAt) && shipment.createdAt > 0
    ? new Date(shipment.createdAt)
    : null;

  if (!date || Number.isNaN(date.getTime())) {
    const rawDate = String(shipment.date || "").trim();
    const monthDay = /^([A-Za-z]{3})\s+(\d{1,2})$/.exec(rawDate);
    if (monthDay) {
      const month = new Date(`${monthDay[1]} 1, 2000`).getMonth();
      date = new Date(new Date().getFullYear(), month, Number(monthDay[2]));
    } else {
      date = new Date(rawDate);
    }
  }

  return date && !Number.isNaN(date.getTime()) ? getLocalDateKey(date) : null;
}

function getInvoiceStatus(shipment) {
  return String(shipment.status || "Unknown").trim();
}

function getShipperKey(shipper) {
  return String(shipper._docId || shipper.accNum || shipper.email || shipper.name || "");
}

function invoiceBelongsToShipper(invoice, shipper) {
  if (!invoice || !shipper) return false;
  const selfKey = getShipperKey(shipper);
  if (invoice.shipperId && selfKey && invoice.shipperId === selfKey) return true;
  const invCustId = String(invoice.customerId || "").trim();
  if (invCustId && selfKey && invCustId === selfKey) return true;
  const invAcc = String(invoice.shipperAccount || invoice.accountNumber || "").trim();
  const selfAcc = String(shipper.accNum || "").trim();
  if (invAcc && selfAcc && invAcc === selfAcc) return true;
  const selfNames = [shipper.name, shipper.company]
    .map((name) => String(name || "").trim().toLowerCase())
    .filter(Boolean);
  const invCust = String(invoice.cust || invoice.customerName || "").trim().toLowerCase();
  if (!invCust) return false;
  return selfNames.includes(invCust);
}

function ClientInvoices() {
  const {
    invoices,
    customers,
    settings,
    userRole,
    userShipments,
    invoiceParcels = [],
    currentShipper,
  } = useContext(AppContext);
  const [searchValue, setSearchValue] = useState("");
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [invoiceRequestDate, setInvoiceRequestDate] = useState("");
  const [requestedInvoiceDate, setRequestedInvoiceDate] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  const userInvoices = invoices
    .filter((invoice) => invoiceBelongsToShipper(invoice, currentShipper))
    .sort((a, b) => getInvoiceTimestamp(b) - getInvoiceTimestamp(a));

  const filteredInvoices = userInvoices.filter((r) => {
    const searchLower = searchValue.toLowerCase();
    const matchesSearch = [r.id, r.invoiceNo, r.cust, r.customerName]
      .filter(Boolean)
      .some((value) => String(value).toLowerCase().includes(searchLower));
    return matchesSearch && (statusFilter === "All" || getShipperInvoiceStatus(r) === statusFilter);
  });
  const paidInvoiceCount = userInvoices.filter((invoice) => getShipperInvoiceStatus(invoice) === "Paid").length;
  const pendingInvoiceCount = userInvoices.filter((invoice) => getShipperInvoiceStatus(invoice) === "Pending").length;
  const pendingBalance = userInvoices
    .filter((invoice) => getShipperInvoiceStatus(invoice) === "Pending")
    .reduce((total, invoice) => total + Math.abs(getInvoiceAmount(invoice)), 0);

  const invoiceShipments = (userShipments || []).filter(
    (shipment) => getShipmentDateKey(shipment) === requestedInvoiceDate
  );
  const invoiceStatusCounts = invoiceShipments.reduce((counts, shipment) => {
    const status = getInvoiceStatus(shipment);
    counts[status] = (counts[status] || 0) + 1;
    return counts;
  }, {});
  const invoiceStatusRows = [
    ...SHIPMENT_STATUS_OPTIONS.filter((status) => invoiceStatusCounts[status]),
    ...Object.keys(invoiceStatusCounts).filter((status) => !SHIPMENT_STATUS_OPTIONS.includes(status)).sort(),
  ];
  const deliveredParcelCount = invoiceShipments.filter(
    (shipment) => getInvoiceStatus(shipment).toLowerCase() === "delivered"
  ).length;
  const otherParcelCount = invoiceShipments.length - deliveredParcelCount;
  const dailyCodTotal = invoiceShipments.reduce(
    (total, shipment) => total + parseMoney(shipment.codAmount ?? shipment.cod),
    0
  );
  const dailyDeliveryCharges = invoiceShipments.reduce(
    (total, shipment) => total + parseMoney(shipment.deliveryCharges ?? shipment.deliveryCharge),
    0
  );

  const handleInvoiceRequest = (e) => {
    e.preventDefault();
    setRequestedInvoiceDate(invoiceRequestDate);
    setShowRequestModal(false);
  };

  const handleDownloadRequestedInvoice = () => {
    generateShipmentInvoicePDF({
      date: requestedInvoiceDate,
      shipments: invoiceShipments,
      shipperName: currentShipper?.company || currentShipper?.name || "Shipper",
      shipperAccount: currentShipper?.accNum || "",
    }, settings);
  };

  return (
    <div className="relative">
      <div className="space-y-5 p-5 lg:p-8">
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          ["Total invoices", userInvoices.length, FileText],
          ["Paid", paidInvoiceCount, Check],
          ["Pending balance", formatPKR(pendingBalance), Download],
        ].map(([label, value, Icon]) => (
          <Card key={label} className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
              <p className="mt-2 text-xl font-bold text-[#0A2342]">{value}</p>
              {label === "Pending balance" && (
                <p className="mt-1 text-xs text-slate-400">{pendingInvoiceCount} pending invoice{pendingInvoiceCount === 1 ? "" : "s"}</p>
              )}
            </div>
            <Icon size={20} className="text-slate-400" />
          </Card>
        ))}
      </div>
      <TableShell
        title="My Invoices"
        subtitle="View payment status and download your invoice PDFs"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter invoices by payment status"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
            >
              {["All", "Pending", "Paid", "Draft", "Overdue", "Cancelled"].map((item) => (
                <option key={item} value={item}>{item === "All" ? "All statuses" : item}</option>
              ))}
            </select>
            <Button onClick={() => setShowRequestModal(true)}>
              <Plus size={15} /> Request Invoice
            </Button>
          </div>
        }
        searchValue={searchValue}
        onSearchChange={(e) => setSearchValue(e.target.value)}
        searchPlaceholder="Search by invoice number..."
        columns={["Invoice", "Amount", "Status", "Invoice Date", "Download"]}
        rows={filteredInvoices}
        renderRow={(r, i) => (
          <tr key={r._docId || r.id || i} className="border-b border-slate-50 hover:bg-slate-50/60 transition-colors">
            <td className="py-3.5 font-semibold text-[#0A2342] pr-4">{r.invoiceNo || r.id}</td>
            <td className="py-3.5 text-slate-700 pr-4 tabular-nums">
              {formatPKR(Math.abs(getInvoiceAmount(r)))}
            </td>
            <td className="py-3.5 pr-4">
              {(() => {
                const invoiceStatus = getShipperInvoiceStatus(r);
                const statusClass = {
                  Paid: "bg-emerald-100 text-emerald-700",
                  Pending: "bg-amber-100 text-amber-700",
                  Draft: "bg-slate-100 text-slate-600",
                  Overdue: "bg-red-100 text-red-700",
                  Cancelled: "bg-slate-100 text-slate-500",
                }[invoiceStatus] || "bg-blue-100 text-blue-700";
                return (
                  <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${statusClass}`}>
                    {invoiceStatus}
                  </span>
                );
              })()}
            </td>
            <td className="py-3.5 text-slate-400 pr-4">
              {getInvoiceDisplayDate(r)}
            </td>
            <td className="py-3.5">
              <div className="flex items-center">
                <button
                  onClick={async () => {
                    try {
                      const parcels = resolveInvoiceParcels(r, userShipments || [], invoiceParcels);
                      if (r.invoiceNo || r.customerId) {
                        await generateCustomerInvoicePDF(
                          r,
                          parcels,
                          currentShipper,
                          settings,
                          getInvoiceDailyOverview(r, userShipments || [], customers)
                        );
                      } else {
                        await generateInvoicePDF(r, settings, parcels);
                      }
                    } catch (error) {
                      console.error("Failed to generate invoice PDF:", error);
                      alert("Could not generate the invoice PDF. Please try again.");
                    }
                  }}
                  className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-500 hover:text-[#0A2342] transition-colors"
                  aria-label={`Download invoice ${r.invoiceNo || r.id} as PDF`}
                  title="Download invoice PDF"
                >
                  <Download size={15} />
                </button>
              </div>
            </td>
          </tr>
        )}
      />

      {userRole === "client" && requestedInvoiceDate && (
        <section className="mx-5 mb-6 rounded-xl border border-slate-200 bg-white p-5 lg:mx-8">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-800">Invoice parcel summary</h2>
              <p className="mt-1 text-sm text-slate-500">
                {new Date(`${requestedInvoiceDate}T00:00:00`).toLocaleDateString()} · {invoiceShipments.length} parcel{invoiceShipments.length === 1 ? "" : "s"}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Button
                type="button"
                variant="outline"
                disabled={invoiceShipments.length === 0}
                onClick={handleDownloadRequestedInvoice}
              >
                <Download size={15} /> Download Invoice
              </Button>
              <button
                type="button"
                onClick={() => setRequestedInvoiceDate("")}
                className="text-sm text-slate-500 hover:text-slate-800"
              >
                Close
              </button>
            </div>
          </div>
          {invoiceShipments.length === 0 ? (
            <p className="py-5 text-sm text-slate-500">No parcels were booked on this date.</p>
          ) : (
            <div className="pt-4">
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                {[
                  ["Total parcels", invoiceShipments.length],
                  ["Delivered", deliveredParcelCount],
                  ["Not delivered", otherParcelCount],
                  ["Total COD", formatPKR(dailyCodTotal)],
                  ["Delivery charges", formatPKR(dailyDeliveryCharges)],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                    <p className="text-xs text-slate-500">{label}</p>
                    <p className="mt-1 text-base font-semibold tabular-nums text-slate-800">{value}</p>
                  </div>
                ))}
              </div>

              <div className="mt-5">
                <h3 className="mb-2 text-sm font-semibold text-slate-700">Parcel details</h3>
                <div className="overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full min-w-[850px] text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="px-3 py-2">#</th>
                        <th className="px-3 py-2">Tracking number</th>
                        <th className="px-3 py-2">Receiver</th>
                        <th className="px-3 py-2">Phone</th>
                        <th className="px-3 py-2">Destination</th>
                        <th className="px-3 py-2">Status</th>
                        <th className="px-3 py-2 text-right">COD</th>
                        <th className="px-3 py-2 text-right">Delivery charge</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {invoiceShipments.map((shipment, index) => (
                        <tr key={shipment._docId || shipment.id || index}>
                          <td className="px-3 py-2 tabular-nums text-slate-500">{index + 1}</td>
                          <td className="px-3 py-2 font-mono text-xs text-slate-700">
                            {shipment.trackingNo || shipment.id || shipment._docId || "—"}
                          </td>
                          <td className="px-3 py-2 text-slate-700">
                            {shipment.receiverName || shipment.cust || "—"}
                          </td>
                          <td className="px-3 py-2 text-slate-600">{shipment.receiverPhone || "—"}</td>
                          <td className="px-3 py-2 text-slate-600">{shipment.city || "—"}</td>
                          <td className="px-3 py-2 text-slate-600">{getInvoiceStatus(shipment)}</td>
                          <td className="px-3 py-2 text-right tabular-nums text-slate-700">
                            {formatPKR(shipment.codAmount ?? shipment.cod)}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums text-slate-700">
                            {formatPKR(shipment.deliveryCharges ?? shipment.deliveryCharge)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="mt-5 max-w-md">
                <h3 className="mb-1 text-sm font-semibold text-slate-700">Status breakdown</h3>
                <div className="divide-y divide-slate-100">
                  {invoiceStatusRows.map((status) => (
                    <div key={status} className="flex items-center justify-between py-2 text-sm">
                      <span className="text-slate-600">{status}</span>
                      <span className="font-medium tabular-nums text-slate-800">{invoiceStatusCounts[status]}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {showRequestModal && userRole === "client" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="invoice-request-title"
            className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-5 shadow-xl max-h-[85vh] overflow-y-auto"
          >
            <h2 id="invoice-request-title" className="text-base font-semibold text-slate-800">
              Request an invoice
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Select the shipment booking date to review.
            </p>
            <form onSubmit={handleInvoiceRequest} className="mt-5 space-y-4">
              <Field label="Invoice date">
                <input
                  type="date"
                  required
                  value={invoiceRequestDate}
                  onChange={(event) => setInvoiceRequestDate(event.target.value)}
                  className={inputCls}
                />
              </Field>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <Button type="button" variant="ghost" onClick={() => setShowRequestModal(false)}>
                  Cancel
                </Button>
                <Button type="submit">Request &amp; View Summary</Button>
              </div>
            </form>
          </section>
        </div>
      )}

      </div>
    </div>
  );
}

export default function Invoices() {
  const { userRole } = useContext(AppContext);
  return userRole === "admin" ? <AdminInvoices /> : <ClientInvoices />;
}
