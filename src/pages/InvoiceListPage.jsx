import React, { useState, useContext, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Search, Filter, Plus, Download, Trash2, Check, X, ChevronDown, Calendar, User, Building } from "lucide-react";
import { AppContext } from "../context/AppContext";
import {
  formatPKR,
  formatInvoiceDate,
  getInvoiceDailyOverview,
  resolveInvoiceParcels,
  findInvoiceCustomer,
} from "../lib/invoiceCalculations";
import { generateInvoicePDF, generateCustomerInvoicePDF } from "../lib/pdfGenerator";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";

const isInvoicePaid = (invoice) =>
  [invoice?.paymentStatus, invoice?.status]
    .some((status) => String(status || "").trim().toLowerCase() === "paid");

export default function InvoiceListPage() {
  const { invoices, customers, shipments, invoiceParcels, settings, updateInvoicePaymentStatus, bulkInvoiceAction, userRole } = useContext(AppContext);
  const navigate = useNavigate();

  // Filter states
  const [invoiceNoFilter, setInvoiceNoFilter] = useState("");
  const [cnFilter, setCnFilter] = useState("");
  const [customerFilter, setCustomerFilter] = useState("All");
  const [accountNameFilter, setAccountNameFilter] = useState("All");
  const [branchFilter, setBranchFilter] = useState("All");
  const [paymentStatusFilter, setPaymentStatusFilter] = useState("All");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  // Selection states
  const [selectedInvoices, setSelectedInvoices] = useState([]);
  const [bulkAction, setBulkAction] = useState("--------");

  // Payment status confirmation modal
  const [pendingStatusChange, setPendingStatusChange] = useState(null);

  // Pagination
  const [page, setPage] = useState(1);
  const [pageSize] = useState(25);

  // Get unique values for dropdowns
  const customersList = useMemo(() => {
    const unique = [...new Set(customers.map((c) => c.name || c.company))].filter(Boolean);
    return ["All", ...unique];
  }, [customers]);

  const accountNames = useMemo(() => {
    const unique = [...new Set(invoices.map((inv) => inv.accountName).filter(Boolean))];
    return ["All", ...unique];
  }, [invoices]);

  const branches = useMemo(() => {
    const unique = [...new Set(invoices.map((inv) => inv.branch).filter(Boolean))];
    return ["All", ...unique];
  }, [invoices]);

  // Filter invoices
  const filteredInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      // Invoice number filter
      if (invoiceNoFilter && !inv.invoiceNo?.toLowerCase().includes(invoiceNoFilter.toLowerCase())) {
        return false;
      }

      // CN filter (tracking number)
      if (cnFilter) {
        const hasCN = invoiceParcels.some((ip) => {
          const parcel = inv.parcels?.find((p) => p.id === ip.parcelId);
          return parcel?.trackingNo?.toLowerCase().includes(cnFilter.toLowerCase());
        });
        if (!hasCN) return false;
      }

      // Customer filter
      if (customerFilter !== "All" && inv.customerName !== customerFilter) {
        return false;
      }

      // Account name filter
      if (accountNameFilter !== "All" && inv.accountName !== accountNameFilter) {
        return false;
      }

      // Branch filter
      if (branchFilter !== "All" && inv.branch !== branchFilter) {
        return false;
      }

      // Payment status filter
      if (paymentStatusFilter !== "All" && inv.paymentStatus !== paymentStatusFilter) {
        return false;
      }

      // Date range filter
      if (fromDate && inv.invoiceDate < fromDate) return false;
      if (toDate && inv.invoiceDate > toDate) return false;

      // General search
      if (searchQuery) {
        const searchLower = searchQuery.toLowerCase();
        const matches =
          inv.invoiceNo?.toLowerCase().includes(searchLower) ||
          inv.customerName?.toLowerCase().includes(searchLower) ||
          inv.accountName?.toLowerCase().includes(searchLower) ||
          inv.branch?.toLowerCase().includes(searchLower);
        if (!matches) return false;
      }

      return true;
    });
  }, [invoices, invoiceParcels, invoiceNoFilter, cnFilter, customerFilter, accountNameFilter, branchFilter, paymentStatusFilter, fromDate, toDate, searchQuery]);

  // Pagination
  const totalPages = Math.ceil(filteredInvoices.length / pageSize);
  const paginatedInvoices = filteredInvoices.slice((page - 1) * pageSize, page * pageSize);

  // Selection handlers
  const handleSelectAll = (checked) => {
    if (checked) {
      setSelectedInvoices(paginatedInvoices.map((inv) => inv._docId || inv.id));
    } else {
      setSelectedInvoices([]);
    }
  };

  const handleSelectInvoice = (invoiceId, checked) => {
    if (checked) {
      setSelectedInvoices([...selectedInvoices, invoiceId]);
    } else {
      setSelectedInvoices(selectedInvoices.filter((id) => id !== invoiceId));
    }
  };

  // Bulk action handler
  const handleBulkAction = async () => {
    if (bulkAction === "--------" || selectedInvoices.length === 0) return;

    let action = "";
    if (bulkAction === "Delete selected") action = "delete";
    else if (bulkAction === "Mark as paid") action = "mark_paid";
    else if (bulkAction === "Export selected") {
      // Export logic here
      return;
    }

    if (action) {
      await bulkInvoiceAction(selectedInvoices, action);
      setSelectedInvoices([]);
      setBulkAction("--------");
    }
  };

  // Payment status change handler — opens confirmation modal
  const handlePaymentStatusChange = (invoiceId, newStatus, invoice) => {
    const currentStatus = invoice?.paymentStatus || invoice?.status || "Unpaid";
    if (newStatus === currentStatus) return;
    setPendingStatusChange({
      invoiceId,
      invoiceNo: invoice?.invoiceNo || invoice?.id || invoiceId,
      customerName: invoice?.customerName || invoice?.cust || "",
      currentStatus,
      newStatus,
    });
  };

  const confirmStatusChange = async () => {
    if (!pendingStatusChange) return;
    const { invoiceId, newStatus } = pendingStatusChange;
    setPendingStatusChange(null);
    try {
      await updateInvoicePaymentStatus(invoiceId, newStatus);
    } catch (error) {
      console.error("Failed to update payment status:", error);
      alert("Failed to update payment status. Please try again.");
    }
  };

  // Download invoice PDF with its linked parcels
  const handleDownloadPDF = async (inv) => {
    try {
      const parcels = resolveInvoiceParcels(inv, shipments, invoiceParcels);
      if (inv.invoiceNo || inv.customerId) {
        await generateCustomerInvoicePDF(
          inv,
          parcels,
          findInvoiceCustomer(inv, customers),
          settings,
          getInvoiceDailyOverview(inv, shipments, customers)
        );
      } else {
        await generateInvoicePDF(inv, settings, parcels);
      }
    } catch (error) {
      console.error("Failed to generate invoice PDF:", error);
      alert("Could not generate the invoice PDF. Please try again.");
    }
  };

  // Reset filters
  const handleReset = () => {
    setInvoiceNoFilter("");
    setCnFilter("");
    setCustomerFilter("All");
    setAccountNameFilter("All");
    setBranchFilter("All");
    setPaymentStatusFilter("All");
    setFromDate("");
    setToDate("");
    setSearchQuery("");
    setPage(1);
  };

  // Show all (clear all filters)
  const handleShowAll = () => {
    handleReset();
  };

  return (
    <div className="min-h-screen bg-[#e4e4e4] p-4 lg:p-6">
      {/* Breadcrumb */}
      <div className="bg-[#e8cf45] text-[#0A2342] px-4 py-2 mb-4 rounded text-sm font-medium">
        Invoices
      </div>

      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-light text-slate-600">Select customer invoice to change</h1>
        <Button
          onClick={() => navigate("/invoices/add")}
          className="!bg-slate-200 !text-slate-700 hover:!bg-slate-300"
        >
          <Plus size={16} /> ADD CUSTOMER INVOICE +
        </Button>
      </div>

      {/* Main Panel */}
      <Card className="rounded-[26px] p-6 bg-white">
        {/* Filter Block */}
        <div className="mb-6">
          <div className="bg-[#e8cf45] text-[#0A2342] px-4 py-2 rounded-t-lg font-semibold text-sm mb-4">
            Filter
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Invoice No Filter */}
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Filter By Invoice No"
                value={invoiceNoFilter}
                onChange={(e) => setInvoiceNoFilter(e.target.value)}
                className="flex-1 px-3 py-2 border border-slate-200 rounded text-sm"
              />
              <button className="bg-black text-white p-2 rounded">
                <Search size={16} />
              </button>
            </div>

            {/* CN Filter */}
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Filter By CN"
                value={cnFilter}
                onChange={(e) => setCnFilter(e.target.value)}
                className="flex-1 px-3 py-2 border border-slate-200 rounded text-sm"
              />
              <button className="bg-black text-white p-2 rounded">
                <Search size={16} />
              </button>
            </div>

            {/* Customer Dropdown */}
            <select
              value={customerFilter}
              onChange={(e) => setCustomerFilter(e.target.value)}
              className="px-3 py-2 border border-slate-200 rounded text-sm"
            >
              {customersList.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            {/* Account Name Dropdown */}
            <select
              value={accountNameFilter}
              onChange={(e) => setAccountNameFilter(e.target.value)}
              className="px-3 py-2 border border-slate-200 rounded text-sm"
            >
              {accountNames.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>

            {/* Branch Dropdown */}
            <select
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              className="px-3 py-2 border border-slate-200 rounded text-sm"
            >
              {branches.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>

            {/* Payment Status Dropdown */}
            <select
              value={paymentStatusFilter}
              onChange={(e) => setPaymentStatusFilter(e.target.value)}
              className="px-3 py-2 border border-slate-200 rounded text-sm"
            >
              <option value="All">All</option>
              <option value="Paid">Paid</option>
              <option value="Unpaid">Unpaid</option>
            </select>

            {/* From Date */}
            <div className="relative">
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded text-sm pr-8"
              />
              <Calendar size={14} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
            </div>

            {/* To Date */}
            <div className="relative">
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded text-sm pr-8"
              />
              <Calendar size={14} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
            </div>

            {/* Search & Reset Buttons */}
            <div className="flex gap-2">
              <Button onClick={() => setPage(1)} className="flex-1 !bg-[#e8cf45] !text-[#0A2342]">
                Search
              </Button>
              <Button onClick={handleReset} variant="outline" className="flex-1">
                Reset
              </Button>
            </div>
          </div>
        </div>

        {/* Search Bar */}
        <div className="bg-slate-100 p-3 rounded-lg mb-4 flex items-center gap-3">
          <Search size={16} className="text-slate-400" />
          <input
            type="text"
            placeholder="Search invoices..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="flex-1 bg-transparent border-none outline-none text-sm"
          />
          <Button size="sm" onClick={() => setPage(1)}>
            Search
          </Button>
          <span className="text-xs text-slate-500">
            {filteredInvoices.length} results {searchQuery && "(Show all)"}
          </span>
          {searchQuery && (
            <button onClick={handleShowAll} className="text-xs text-blue-600 hover:underline">
              Show all
            </button>
          )}
        </div>

        {/* Bulk Action Row */}
        {userRole === "admin" && (
          <div className="flex items-center gap-3 mb-4 p-3 bg-slate-50 rounded-lg">
            <span className="text-sm font-medium text-slate-600">Action:</span>
            <select
              value={bulkAction}
              onChange={(e) => setBulkAction(e.target.value)}
              className="px-3 py-1.5 border border-slate-200 rounded text-sm"
            >
              <option value="--------">---------</option>
              <option value="Delete selected">Delete selected</option>
              <option value="Mark as paid">Mark as paid</option>
              <option value="Export selected">Export selected</option>
            </select>
            <Button
              size="sm"
              onClick={handleBulkAction}
              disabled={bulkAction === "--------" || selectedInvoices.length === 0}
            >
              Go
            </Button>
            <span className="text-sm text-slate-500">
              {selectedInvoices.length} of {paginatedInvoices.length} selected
            </span>
          </div>
        )}

        {/* Data Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-[11px] uppercase text-slate-500">
                {userRole === "admin" && (
                  <th className="py-3 px-2">
                    <input
                      type="checkbox"
                      checked={selectedInvoices.length === paginatedInvoices.length && paginatedInvoices.length > 0}
                      onChange={(e) => handleSelectAll(e.target.checked)}
                      className="rounded"
                    />
                  </th>
                )}
                <th className="py-3 px-2">Invoice Number</th>
                <th className="py-3 px-2">Customer</th>
                <th className="py-3 px-2">Edit Invoice Number</th>
                <th className="py-3 px-2">Status</th>
                <th className="py-3 px-2">Payment Status</th>
                <th className="py-3 px-2">Tax Type</th>
                <th className="py-3 px-2">Total COD</th>
                <th className="py-3 px-2">Total Delivery</th>
                <th className="py-3 px-2">Net Total</th>
                <th className="py-3 px-2">Date</th>
                <th className="py-3 px-2">Total Parcel</th>
                <th className="py-3 px-2">User</th>
                <th className="py-3 px-2">Branch</th>
                <th className="py-3 px-2">Account Name</th>
                <th className="py-3 px-2">Parcel From</th>
                <th className="py-3 px-2">Parcel To</th>
                <th className="py-3 px-2">PDF</th>
              </tr>
            </thead>
            <tbody>
              {paginatedInvoices.length === 0 ? (
                <tr>
                  <td colSpan={userRole === "admin" ? 18 : 17} className="py-8 text-center text-slate-400">
                    No invoices found
                  </td>
                </tr>
              ) : (
                paginatedInvoices.map((inv, index) => (
                  <tr
                    key={inv._docId || inv.id}
                    className={`border-b border-slate-100 hover:bg-slate-50 ${index % 2 === 0 ? "bg-white" : "bg-slate-50/50"}`}
                  >
                    {userRole === "admin" && (
                      <td className="py-3 px-2">
                        <input
                          type="checkbox"
                          checked={selectedInvoices.includes(inv._docId || inv.id)}
                          onChange={(e) => handleSelectInvoice(inv._docId || inv.id, e.target.checked)}
                          className="rounded"
                        />
                      </td>
                    )}
                    <td className="py-3 px-2">
                      <button
                        onClick={() => navigate(`/invoices/${inv._docId || inv.id}/view`)}
                        className="font-semibold text-blue-600 hover:underline"
                      >
                        View {inv.invoiceNo || inv.id}
                      </button>
                    </td>
                    <td className="py-3 px-2">
                      <span className="text-slate-700">
                        {inv.customerName} {inv.customerBrand && `| ${inv.customerBrand}`}
                      </span>
                    </td>
                    <td className="py-3 px-2">
                      <button
                        disabled={isInvoicePaid(inv)}
                        onClick={() => navigate(`/invoices/${inv._docId || inv.id}/edit`)}
                        className={`${
                          isInvoicePaid(inv)
                            ? "cursor-not-allowed text-slate-400"
                            : "text-blue-600 hover:underline"
                        }`}
                        title={isInvoicePaid(inv) ? "Paid invoices cannot be edited" : "Edit invoice"}
                      >
                        {isInvoicePaid(inv) ? "Locked (Paid)" : `Edit ${inv.invoiceNo}`}
                      </button>
                    </td>
                    <td className="py-3 px-2">
                      {(() => {
                        const displayStatus = inv.paymentStatus || inv.status || "Unpaid";
                        return (
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                            displayStatus === "Paid"
                              ? "bg-emerald-100 text-emerald-700"
                              : displayStatus === "Unpaid"
                              ? "bg-red-100 text-red-700"
                              : "bg-amber-100 text-amber-700"
                          }`}>
                            {displayStatus}
                          </span>
                        );
                      })()}
                    </td>
                    <td className="py-3 px-2">
                      <select
                        value={inv.paymentStatus || inv.status || "Unpaid"}
                        onChange={(e) => handlePaymentStatusChange(inv._docId || inv.id, e.target.value, inv)}
                        className="px-2 py-1 border border-slate-200 rounded text-xs"
                      >
                        {!["Paid", "Unpaid"].includes(inv.paymentStatus || inv.status || "Unpaid") && (
                          <option value={inv.paymentStatus || inv.status}>{inv.paymentStatus || inv.status}</option>
                        )}
                        <option value="Paid">Paid</option>
                        <option value="Unpaid">Unpaid</option>
                      </select>
                    </td>
                    <td className="py-3 px-2 text-slate-600">
                      {inv.taxType === "with tax" ? "with tax" : "without tax"}
                    </td>
                    <td className="py-3 px-2 text-slate-700">
                      {formatPKR(inv.totalCOD || 0)}
                    </td>
                    <td className="py-3 px-2 text-slate-700">
                      {formatPKR(inv.totalDelivery || 0)}
                    </td>
                    <td className="py-3 px-2">
                      <span className={`font-semibold ${
                        (inv.netTotal || 0) >= 0 ? "text-emerald-600" : "text-red-600"
                      }`}>
                        {formatPKR(inv.netTotal || 0)}
                        {(inv.netTotal || 0) >= 0 ? " ↑" : " ↓"}
                      </span>
                    </td>
                    <td className="py-3 px-2 text-slate-600">
                      {formatInvoiceDate(inv.invoiceDate)}
                    </td>
                    <td className="py-3 px-2">
                      {(() => {
                        const docId = String(inv._docId || inv.id || "");
                        const linkedCount = invoiceParcels.filter(
                          (ip) => String(ip.invoiceId) === docId || String(ip.invoiceId) === String(inv.id || "")
                        ).length;
                        const candidates = [
                          inv.totalParcels,
                          inv.parcelCount,
                          inv.deliveredParcelCount,
                          Array.isArray(inv.parcelIds) ? inv.parcelIds.length : null,
                          Array.isArray(inv.shipmentIds) ? inv.shipmentIds.length : null,
                          linkedCount,
                        ];
                        const count = candidates.find((v) => typeof v === "number" && v > 0) ?? 0;
                        return (
                          <span className="px-2 py-1 bg-blue-100 text-blue-700 rounded-full text-xs font-medium">
                            {count}
                          </span>
                        );
                      })()}
                    </td>
                    <td className="py-3 px-2 text-slate-600">{inv.createdBy || "-"}</td>
                    <td className="py-3 px-2 text-slate-600">{inv.branch || "-"}</td>
                    <td className="py-3 px-2 text-slate-600">{inv.accountName || "-"}</td>
                    <td className="py-3 px-2 text-slate-600">{inv.parcelFrom || "-"}</td>
                    <td className="py-3 px-2 text-slate-600">{inv.parcelTo || "-"}</td>
                    <td className="py-3 px-2">
                      <button
                        onClick={() => handleDownloadPDF(inv)}
                        className="inline-flex items-center gap-1 text-blue-600 hover:underline text-xs"
                        title="Download invoice PDF"
                      >
                        <Download size={14} /> PDF
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between mt-4 pt-4 border-t border-slate-200">
            <span className="text-sm text-slate-500">
              Page {page} of {totalPages}
            </span>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setPage(Math.max(1, page - 1))}
                disabled={page === 1}
              >
                Previous
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setPage(Math.min(totalPages, page + 1))}
                disabled={page === totalPages}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Floating Save Button */}
      <button className="fixed bottom-6 right-6 bg-[#e8cf45] text-[#0A2342] px-6 py-3 rounded-lg font-semibold shadow-lg hover:bg-[#d4b83a] transition-colors">
        Save
      </button>

      {/* Payment Status Confirmation Modal */}
      {pendingStatusChange && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
          <div className="absolute inset-0" onClick={() => setPendingStatusChange(null)} />
          <div className="relative z-10 w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3 className="text-base font-semibold text-[#0A2342]">Change payment status?</h3>
            <p className="mt-1 text-sm text-slate-500">
              Invoice <span className="font-semibold text-slate-700">{pendingStatusChange.invoiceNo}</span>
              {pendingStatusChange.customerName ? ` · ${pendingStatusChange.customerName}` : ""}
            </p>
            <div className="mt-4 flex items-center justify-center gap-3 text-sm">
              <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                pendingStatusChange.currentStatus === "Paid"
                  ? "bg-emerald-100 text-emerald-700"
                  : "bg-red-100 text-red-700"
              }`}>
                {pendingStatusChange.currentStatus}
              </span>
              <span className="text-slate-400">→</span>
              <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                pendingStatusChange.newStatus === "Paid"
                  ? "bg-emerald-100 text-emerald-700"
                  : "bg-red-100 text-red-700"
              }`}>
                {pendingStatusChange.newStatus}
              </span>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setPendingStatusChange(null)}>
                Cancel
              </Button>
              <Button onClick={confirmStatusChange}>
                Confirm
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
