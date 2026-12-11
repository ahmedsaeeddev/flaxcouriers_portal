import React, { useContext, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, Download, FileSpreadsheet, Wallet } from "lucide-react";
import * as XLSX from "xlsx";
import { AppContext } from "../context/AppContext";
import { formatPKR, parseMoney } from "../lib/invoiceCalculations";
import { exportToCSV } from "../lib/pdfGenerator";
import { inputCls } from "../lib/constants";
import Button from "../components/ui/Button";

const PAGE_SIZE = 10;
const EXPORT_HEADERS = [
  "Date",
  "Type",
  "Reference",
  "Description",
  "Balance Change",
  "Status",
];

function getDateValue(value) {
  if (value && typeof value.toDate === "function") return value.toDate();
  return value instanceof Date ? value : new Date(value);
}

function getDateTime(value) {
  const date = getDateValue(value);
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}

function formatDate(value) {
  if (!value) return "—";
  const date = getDateValue(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString();
}

function getLedgerRows(entries) {
  return (entries || [])
    .map((entry) => ({
      id: entry._docId || `${entry.sourceType}-${entry.sourceId}`,
      date: entry.occurredAt || entry.createdAt || "",
      type: entry.sourceType === "invoice"
        ? "Invoice"
        : entry.direction === "courier_to_shipper" ? "Payout" : "Payment",
      reference: entry.reference || entry.sourceId || "—",
      description: entry.description || "Billing transaction",
      delta: parseMoney(entry.delta),
      cod: parseMoney(entry.codAmount),
      charges: parseMoney(entry.deliveryCharges),
      status: entry.status || "Posted",
    }))
    .sort((a, b) => getDateTime(b.date) - getDateTime(a.date));
}

function exportExcel(filename, rows) {
  const worksheet = XLSX.utils.aoa_to_sheet([
    EXPORT_HEADERS,
    ...rows.map((row) => [
      formatDate(row.date),
      row.type,
      row.reference,
      row.description,
      row.delta,
      row.status,
    ]),
  ]);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Account Ledger");
  XLSX.writeFile(workbook, filename);
}

export default function BillingPage() {
  const {
    billingLedger = [],
    billingRequests = [],
    currentShipper,
    submitBillingRequest,
  } = useContext(AppContext);
  const [page, setPage] = useState(1);
  const [requestType, setRequestType] = useState("payout_request");
  const [requestAmount, setRequestAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Bank Transfer");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [requestError, setRequestError] = useState("");
  const [requestSuccess, setRequestSuccess] = useState("");
  const allRows = useMemo(() => getLedgerRows(billingLedger), [billingLedger]);
  const postedRows = allRows.filter((row) => row.status === "Posted");
  const pageCount = Math.max(1, Math.ceil(allRows.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pageRows = allRows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const invoiceRows = postedRows.filter((row) => row.type === "Invoice");
  const codTotal = invoiceRows.reduce((total, row) => total + row.cod, 0);
  const chargesTotal = invoiceRows.reduce((total, row) => total + row.charges, 0);
  const balance = postedRows.reduce((total, row) => total + row.delta, 0);
  const requestRows = [...billingRequests].sort(
    (a, b) => getDateTime(b.requestedAt) - getDateTime(a.requestedAt)
  );

  const exportRows = (rows, filename, format) => {
    if (format === "csv") {
      exportToCSV(
        `${filename}.csv`,
        EXPORT_HEADERS,
        rows.map((row) => [
          formatDate(row.date),
          row.type,
          row.reference,
          row.description,
          row.delta,
          row.status,
        ])
      );
      return;
    }

    exportExcel(`${filename}.xlsx`, rows);
  };

  const handleRequestSubmit = async (event) => {
    event.preventDefault();
    setRequestError("");
    setRequestSuccess("");
    setSubmitting(true);
    try {
      const result = await submitBillingRequest({
        requestType,
        amount: Number(requestAmount),
        paymentMethod,
        reference,
        note,
      });
      setRequestAmount("");
      setReference("");
      setNote("");
      setRequestSuccess(`Request ${result.requestId} submitted for admin review.`);
    } catch (error) {
      setRequestError(error?.message || "Could not submit the billing request.");
    } finally {
      setSubmitting(false);
    }
  };

  const exportButtons = [
    { label: "Excel This Page", format: "excel", rows: pageRows, scope: "page" },
    { label: "CSV This Page", format: "csv", rows: pageRows, scope: "page" },
    { label: "Excel All Page", format: "excel", rows: allRows, scope: "all" },
    { label: "CSV All Page", format: "csv", rows: allRows, scope: "all" },
  ];

  return (
    <div className="space-y-5 p-5 lg:p-8">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:px-7 lg:py-6">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div>
            <p className="text-sm font-medium text-slate-500">Balance Payment</p>
            <p className={`mt-1 text-3xl font-bold tabular-nums ${balance < 0 ? "text-red-600" : "text-emerald-700"}`}>
              {formatPKR(balance)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {balance > 0 ? "Courier owes you" : balance < 0 ? "Amount due to courier" : "Account settled"}
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 md:min-w-[420px]">
            <div className="flex items-start gap-2">
              <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-blue-500" />
              <div>
                <p className="text-sm text-blue-700">COD Amount (Delivered/Return)</p>
                <p className="mt-1 text-sm font-semibold tabular-nums text-slate-800">{formatPKR(codTotal)}</p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-amber-400" />
              <div>
                <p className="text-sm text-amber-700">Delivery &amp; Flyer Charges</p>
                <p className="mt-1 text-sm font-semibold tabular-nums text-slate-800">{formatPKR(chargesTotal)}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(280px,0.7fr)]">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-slate-800">Submit a billing request</h2>
          <p className="mt-1 text-sm text-slate-500">
            Requests are reviewed by the finance team before they affect your balance.
          </p>
          <form onSubmit={handleRequestSubmit} className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-medium text-slate-600">
              Request type
              <select
                value={requestType}
                onChange={(event) => setRequestType(event.target.value)}
                className={`${inputCls} mt-1`}
              >
                <option value="payout_request">Request COD / account payout</option>
                <option value="shipper_payment">Confirm payment to courier</option>
              </select>
            </label>
            <label className="text-xs font-medium text-slate-600">
              Amount (Rs)
              <input
                required
                min="0.01"
                step="0.01"
                type="number"
                value={requestAmount}
                onChange={(event) => setRequestAmount(event.target.value)}
                className={`${inputCls} mt-1`}
              />
            </label>
            <label className="text-xs font-medium text-slate-600">
              Payment method
              <select
                value={paymentMethod}
                onChange={(event) => setPaymentMethod(event.target.value)}
                className={`${inputCls} mt-1`}
              >
                {["Bank Transfer", "Cash", "Cheque", "Online Payment", "Wallet"].map((method) => (
                  <option key={method} value={method}>{method}</option>
                ))}
              </select>
            </label>
            <label className="text-xs font-medium text-slate-600">
              Reference
              <input
                value={reference}
                onChange={(event) => setReference(event.target.value)}
                maxLength={120}
                placeholder="Transaction / receipt reference"
                className={`${inputCls} mt-1`}
              />
            </label>
            <label className="text-xs font-medium text-slate-600 sm:col-span-2">
              Note
              <textarea
                value={note}
                onChange={(event) => setNote(event.target.value)}
                maxLength={500}
                rows={2}
                placeholder="Optional details for the finance team"
                className={`${inputCls} mt-1 resize-y`}
              />
            </label>
            {requestError && (
              <p role="alert" className="flex items-center gap-2 text-sm text-red-600 sm:col-span-2">
                <AlertCircle size={15} /> {requestError}
              </p>
            )}
            {requestSuccess && (
              <p role="status" className="flex items-center gap-2 text-sm text-emerald-700 sm:col-span-2">
                <CheckCircle2 size={15} /> {requestSuccess}
              </p>
            )}
            <div className="sm:col-span-2">
              <Button type="submit" disabled={submitting || !currentShipper}>
                {submitting ? "Submitting..." : "Submit for review"}
              </Button>
            </div>
          </form>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-slate-800">Your requests</h2>
          {requestRows.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">No billing requests submitted.</p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100">
              {requestRows.slice(0, 6).map((request) => (
                <li key={request._docId} className="py-3 first:pt-0">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-slate-700">
                        {request.requestType === "payout_request" ? "Payout request" : "Payment confirmation"}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {formatDate(request.requestedAt)} · {request.reference || "No reference"}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold tabular-nums text-slate-800">{formatPKR(request.amount)}</p>
                      <p className={`mt-0.5 text-xs font-medium ${
                        request.status === "Approved" ? "text-emerald-700" :
                        request.status === "Rejected" ? "text-red-600" : "text-amber-700"
                      }`}>{request.status}</p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Wallet size={18} className="text-[#0A2342]" />
            <div>
              <h2 className="font-semibold text-slate-800">Payment History</h2>
              <p className="text-xs text-slate-500">{allRows.length} ledger entr{allRows.length === 1 ? "y" : "ies"}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {exportButtons.map((button) => (
              <button
                key={`${button.format}-${button.scope}`}
                type="button"
                disabled={button.rows.length === 0}
                onClick={() => exportRows(
                  button.rows,
                  `billing-${button.scope}-${new Date().toISOString().slice(0, 10)}`,
                  button.format
                )}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {button.format === "excel" ? <FileSpreadsheet size={14} /> : <Download size={14} />}
                {button.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                {EXPORT_HEADERS.map((header) => (
                  <th key={header} className="px-5 py-3 font-semibold">{header}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pageRows.length === 0 ? (
                <tr>
                  <td colSpan={EXPORT_HEADERS.length} className="px-5 py-16 text-center">
                    <p className="font-semibold text-slate-500">No billing entries yet</p>
                    <p className="mt-1 text-sm text-slate-400">Issued invoices and approved payments will appear here.</p>
                  </td>
                </tr>
              ) : (
                pageRows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 text-slate-600">{formatDate(row.date)}</td>
                    <td className="px-5 py-3.5 font-medium text-slate-700">{row.type}</td>
                    <td className="px-5 py-3.5 font-semibold text-[#0A2342]">{row.reference}</td>
                    <td className="px-5 py-3.5 text-slate-600">{row.description}</td>
                    <td className={`px-5 py-3.5 font-semibold tabular-nums ${row.delta < 0 ? "text-red-600" : "text-emerald-700"}`}>
                      {formatPKR(row.delta)}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                        {row.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {allRows.length > PAGE_SIZE && (
          <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-sm text-slate-500">
            <span>Page {currentPage} of {pageCount}</span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={currentPage === 1}
                onClick={() => setPage(currentPage - 1)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={currentPage === pageCount}
                onClick={() => setPage(currentPage + 1)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
