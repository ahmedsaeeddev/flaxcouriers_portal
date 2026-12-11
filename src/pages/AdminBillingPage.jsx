import React, { useMemo, useState, useContext } from "react";
import { Check, RefreshCw, X } from "lucide-react";
import { AppContext } from "../context/AppContext";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import { formatPKR, parseMoney } from "../lib/invoiceCalculations";

function dateValue(value) {
  const date = value && typeof value.toDate === "function"
    ? value.toDate()
    : new Date(value || 0);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatDate(value) {
  const date = dateValue(value);
  return date ? date.toLocaleString() : "—";
}

function requestTypeLabel(type) {
  return type === "payout_request" ? "Payout request" : "Payment confirmation";
}

function statusStyle(status) {
  if (status === "Approved") return "bg-emerald-100 text-emerald-700";
  if (status === "Rejected") return "bg-red-100 text-red-700";
  return "bg-amber-100 text-amber-700";
}

export default function AdminBillingPage() {
  const {
    billingRequests = [],
    billingLedger = [],
    customers = [],
    reviewBillingRequest,
    backfillBillingLedger,
  } = useContext(AppContext);
  const [statusFilter, setStatusFilter] = useState("Pending");
  const [processingId, setProcessingId] = useState("");
  const [syncingLedger, setSyncingLedger] = useState(false);
  const [actionMessage, setActionMessage] = useState("");
  const [actionError, setActionError] = useState("");

  const requests = useMemo(
    () => [...billingRequests].sort(
      (a, b) => (dateValue(b.requestedAt)?.getTime() || 0) - (dateValue(a.requestedAt)?.getTime() || 0)
    ),
    [billingRequests]
  );
  const visibleRequests = requests.filter(
    (request) => statusFilter === "All" || request.status === statusFilter
  );
  const pendingCount = requests.filter((request) => request.status === "Pending").length;
  const postedEntries = billingLedger.filter((entry) => entry.status === "Posted");
  const postedBalance = postedEntries.reduce((total, entry) => total + parseMoney(entry.delta), 0);

  const shipperBalances = useMemo(() => {
    const balances = new Map();
    postedEntries.forEach((entry) => {
      const ownerId = String(entry.shipperId || entry.shipperAccount || entry.shipperEmail || "unknown");
      const customer = customers.find((item) =>
        (entry.shipperId && item._docId === entry.shipperId) ||
        (entry.shipperAccount && String(item.accNum || "") === String(entry.shipperAccount)) ||
        (entry.shipperEmail && String(item.email || "").toLowerCase() === String(entry.shipperEmail).toLowerCase())
      );
      const row = balances.get(ownerId) || {
        id: ownerId,
        name: customer?.company || customer?.name || entry.shipperEmail || "Unmatched shipper",
        account: entry.shipperAccount || customer?.accNum || "",
        balance: 0,
      };
      row.balance += parseMoney(entry.delta);
      balances.set(ownerId, row);
    });
    return [...balances.values()].sort((a, b) => Math.abs(b.balance) - Math.abs(a.balance));
  }, [postedEntries, customers]);

  const transactions = useMemo(
    () => [...billingLedger]
      .sort((a, b) => (dateValue(b.occurredAt)?.getTime() || 0) - (dateValue(a.occurredAt)?.getTime() || 0))
      .slice(0, 20),
    [billingLedger]
  );

  const handleReview = async (request, decision) => {
    setActionError("");
    setActionMessage("");
    setProcessingId(request._docId);
    try {
      await reviewBillingRequest(request._docId, decision);
      setActionMessage(`${requestTypeLabel(request.requestType)} ${decision.toLowerCase()}.`);
    } catch (error) {
      setActionError(error?.message || "Could not review this request.");
    } finally {
      setProcessingId("");
    }
  };

  const handleLedgerSync = async () => {
    if (!window.confirm("Sync issued invoices and existing payments into the billing ledger?")) return;
    setActionError("");
    setActionMessage("");
    setSyncingLedger(true);
    try {
      const result = await backfillBillingLedger();
      const skipped = (result.skippedInvoiceCount || 0) + (result.skippedPaymentCount || 0);
      setActionMessage(
        `Ledger sync checked ${result.invoiceCount} invoices and ${result.paymentCount} payments.` +
        (skipped ? ` ${skipped} records were skipped because their shipper account could not be matched.` : "")
      );
    } catch (error) {
      setActionError(error?.message || "Could not sync historical billing records.");
    } finally {
      setSyncingLedger(false);
    }
  };

  return (
    <div className="space-y-6 p-5 lg:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0A2342]">Shipper Billing</h2>
          <p className="mt-1 text-sm text-slate-500">
            Review shipper payment and payout requests. Approved requests post to payments and the live ledger.
          </p>
        </div>
        <Button variant="outline" onClick={handleLedgerSync} disabled={syncingLedger}>
          <RefreshCw size={15} className={syncingLedger ? "animate-spin" : ""} />
          {syncingLedger ? "Syncing..." : "Sync Historical Ledger"}
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Pending requests</p>
          <p className="mt-2 text-2xl font-bold text-amber-600">{pendingCount}</p>
          <p className="mt-1 text-xs text-slate-400">Waiting for finance review</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Posted transactions</p>
          <p className="mt-2 text-2xl font-bold text-[#0A2342]">{postedEntries.length}</p>
          <p className="mt-1 text-xs text-slate-400">Live invoice and payment ledger entries</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Net shipper balance</p>
          <p className={`mt-2 text-2xl font-bold ${postedBalance < 0 ? "text-red-600" : "text-emerald-700"}`}>
            {formatPKR(postedBalance)}
          </p>
          <p className="mt-1 text-xs text-slate-400">Positive means courier owes shippers</p>
        </Card>
      </div>

      {(actionError || actionMessage) && (
        <p role={actionError ? "alert" : "status"} className={`text-sm ${actionError ? "text-red-600" : "text-emerald-700"}`}>
          {actionError || actionMessage}
        </p>
      )}

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5">
          <div>
            <h3 className="font-semibold text-[#0A2342]">Billing requests</h3>
            <p className="mt-1 text-xs text-slate-500">Updates appear automatically as shippers submit requests.</p>
          </div>
          <select
            aria-label="Filter billing requests by status"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            {["Pending", "Approved", "Rejected", "All"].map((status) => (
              <option key={status} value={status}>{status}</option>
            ))}
          </select>
        </div>
        {visibleRequests.length === 0 ? (
          <p className="p-5 text-sm text-slate-500">
            {statusFilter === "Pending" ? "No billing requests are waiting for review." : "No requests match this status."}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Shipper / Request</th>
                  <th className="px-5 py-3">Amount / Method</th>
                  <th className="px-5 py-3">Reference / Note</th>
                  <th className="px-5 py-3">Submitted</th>
                  <th className="px-5 py-3">Status / Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleRequests.map((request) => (
                  <tr key={request._docId}>
                    <td className="px-5 py-4">
                      <p className="font-medium text-slate-800">{request.customerName || "Shipper"}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {request.shipperAccount ? `Account ${request.shipperAccount} · ` : ""}
                        {requestTypeLabel(request.requestType)}
                      </p>
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-semibold tabular-nums text-slate-800">{formatPKR(request.amount)}</p>
                      <p className="mt-1 text-xs text-slate-500">{request.paymentMethod || "Bank Transfer"}</p>
                    </td>
                    <td className="max-w-[260px] px-5 py-4 text-slate-600">
                      <p>{request.reference || "No reference provided"}</p>
                      {request.note && <p className="mt-1 truncate text-xs text-slate-500" title={request.note}>{request.note}</p>}
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 text-xs text-slate-500">{formatDate(request.requestedAt)}</td>
                    <td className="px-5 py-4">
                      {request.status === "Pending" ? (
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            disabled={Boolean(processingId)}
                            onClick={() => handleReview(request, "Approved")}
                          >
                            <Check size={14} /> {processingId === request._docId ? "Working..." : "Approve"}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={Boolean(processingId)}
                            onClick={() => handleReview(request, "Rejected")}
                          >
                            <X size={14} /> Reject
                          </Button>
                        </div>
                      ) : (
                        <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${statusStyle(request.status)}`}>
                          {request.status}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card className="overflow-hidden">
          <div className="border-b border-slate-100 p-5">
            <h3 className="font-semibold text-[#0A2342]">Shipper balances</h3>
            <p className="mt-1 text-xs text-slate-500">Calculated from posted invoice and payment entries.</p>
          </div>
          {shipperBalances.length === 0 ? (
            <p className="p-5 text-sm text-slate-500">No posted ledger entries yet. Use historical sync to load existing records.</p>
          ) : (
            <div className="max-h-[420px] overflow-auto">
              <table className="w-full text-left text-sm">
                <thead className="sticky top-0 bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Shipper</th>
                    <th className="px-5 py-3 text-right">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {shipperBalances.map((shipper) => (
                    <tr key={shipper.id}>
                      <td className="px-5 py-3">
                        <p className="font-medium text-slate-800">{shipper.name}</p>
                        {shipper.account && <p className="mt-0.5 text-xs text-slate-500">Account {shipper.account}</p>}
                      </td>
                      <td className={`px-5 py-3 text-right font-semibold tabular-nums ${shipper.balance < 0 ? "text-red-600" : "text-emerald-700"}`}>
                        {formatPKR(shipper.balance)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card className="overflow-hidden">
          <div className="border-b border-slate-100 p-5">
            <h3 className="font-semibold text-[#0A2342]">Recent ledger activity</h3>
            <p className="mt-1 text-xs text-slate-500">Latest 20 transactions, updated in real time.</p>
          </div>
          {transactions.length === 0 ? (
            <p className="p-5 text-sm text-slate-500">No billing ledger activity yet.</p>
          ) : (
            <div className="max-h-[420px] overflow-auto">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="sticky top-0 bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Date / Type</th>
                    <th className="px-5 py-3">Reference</th>
                    <th className="px-5 py-3 text-right">Change</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {transactions.map((entry) => (
                    <tr key={entry._docId}>
                      <td className="px-5 py-3">
                        <p className="text-slate-700">{formatDate(entry.occurredAt)}</p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {entry.status === "Voided" ? "Voided" : entry.sourceType === "invoice" ? "Invoice" : entry.direction === "courier_to_shipper" ? "Payout" : "Payment"}
                        </p>
                      </td>
                      <td className="px-5 py-3 text-slate-600">{entry.reference || entry.sourceId || "—"}</td>
                      <td className={`px-5 py-3 text-right font-medium tabular-nums ${parseMoney(entry.delta) < 0 ? "text-red-600" : "text-emerald-700"}`}>
                        {formatPKR(entry.delta)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
