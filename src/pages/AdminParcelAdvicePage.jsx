import React, { useContext, useMemo, useState } from "react";
import { ClipboardList, MessageSquareText } from "lucide-react";
import { AppContext } from "../context/AppContext";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";

function formatDate(value) {
  const date = value && typeof value.toDate === "function" ? value.toDate() : new Date(value || 0);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
}

function statusStyle(status) {
  if (status === "Completed") return "bg-emerald-100 text-emerald-700";
  if (status === "Rejected") return "bg-red-100 text-red-700";
  if (status === "In Progress") return "bg-blue-100 text-blue-700";
  return "bg-amber-100 text-amber-700";
}

export default function AdminParcelAdvicePage() {
  const { parcelAdviceRequests = [], reviewParcelAdviceRequest } = useContext(AppContext);
  const [statusFilter, setStatusFilter] = useState("Pending");
  const [notes, setNotes] = useState({});
  const [processingId, setProcessingId] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [actionError, setActionError] = useState("");

  const requests = useMemo(
    () => [...parcelAdviceRequests].sort(
      (a, b) => Number(b.requestedAt || 0) - Number(a.requestedAt || 0)
    ),
    [parcelAdviceRequests]
  );
  const visibleRequests = requests.filter(
    (request) => statusFilter === "All" || request.status === statusFilter
  );
  const pendingCount = requests.filter((request) => request.status === "Pending").length;
  const inProgressCount = requests.filter((request) => request.status === "In Progress").length;

  const updateRequest = async (request, status) => {
    setActionError("");
    setActionMessage("");
    setProcessingId(request._docId);
    try {
      await reviewParcelAdviceRequest(request._docId, status, notes[request._docId] || "");
      setActionMessage(`Request for ${request.trackingIds?.length || 0} parcel(s) marked ${status.toLowerCase()}.`);
    } catch (error) {
      setActionError(error?.message || "Could not update this parcel advice request.");
    } finally {
      setProcessingId("");
    }
  };

  return (
    <div className="space-y-5 p-5 lg:p-8">
      <div>
        <h2 className="text-xl font-bold text-[#0A2342]">Shipper Parcel Advice</h2>
        <p className="mt-1 text-sm text-slate-500">
          Review shipper instructions for parcels, coordinate the requested action, and send a reply.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Waiting for review</p>
          <p className="mt-2 text-2xl font-bold text-amber-600">{pendingCount}</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">In progress</p>
          <p className="mt-2 text-2xl font-bold text-blue-700">{inProgressCount}</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">All requests</p>
          <p className="mt-2 text-2xl font-bold text-[#0A2342]">{requests.length}</p>
        </Card>
      </div>

      {(actionError || actionMessage) && (
        <p role={actionError ? "alert" : "status"} className={`text-sm ${actionError ? "text-red-600" : "text-emerald-700"}`}>
          {actionError || actionMessage}
        </p>
      )}

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5">
          <div className="flex items-center gap-2">
            <ClipboardList size={18} className="text-[#0A2342]" />
            <div>
              <h3 className="font-semibold text-[#0A2342]">Parcel advice requests</h3>
              <p className="mt-1 text-xs text-slate-500">New shipper requests appear here automatically.</p>
            </div>
          </div>
          <select
            aria-label="Filter parcel advice requests by status"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            {["Pending", "In Progress", "Completed", "Rejected", "All"].map((status) => (
              <option key={status} value={status}>{status}</option>
            ))}
          </select>
        </div>

        {visibleRequests.length === 0 ? (
          <p className="p-5 text-sm text-slate-500">
            {statusFilter === "Pending" ? "No parcel advice requests are waiting for review." : "No requests match this status."}
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {visibleRequests.map((request) => {
              const isOpen = request.status === "Pending" || request.status === "In Progress";
              const busy = Boolean(processingId);
              return (
                <li key={request._docId} className="space-y-4 p-5 lg:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-800">{request.customerName || "Shipper"}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {request.shipperAccount ? `Account ${request.shipperAccount} · ` : ""}
                        {request.shipperEmail || "No email"} · {formatDate(request.requestedAt)}
                      </p>
                    </div>
                    <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${statusStyle(request.status)}`}>
                      {request.status || "Pending"}
                    </span>
                  </div>

                  <div>
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Requested action: <span className="normal-case tracking-normal text-slate-700">{request.requestedAction}</span>
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {(request.trackingIds || []).map((trackingId) => (
                        <span key={trackingId} className="rounded-md bg-slate-100 px-2 py-1 font-mono text-xs text-slate-700">
                          {trackingId}
                        </span>
                      ))}
                    </div>
                  </div>

                  <p className="whitespace-pre-wrap text-sm text-slate-700">{request.instructions}</p>

                  {request.adminNote && (
                    <div className="rounded-lg bg-blue-50 p-3 text-sm text-blue-900">
                      <span className="font-semibold">Previous admin reply: </span>{request.adminNote}
                    </div>
                  )}

                  {isOpen ? (
                    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                      <label className="block text-xs font-medium text-slate-600">
                        Reply to shipper (optional)
                        <textarea
                          rows={2}
                          maxLength={500}
                          value={notes[request._docId] || ""}
                          onChange={(event) => setNotes((previous) => ({
                            ...previous,
                            [request._docId]: event.target.value,
                          }))}
                          placeholder="Add an update or explain the outcome."
                          className="mt-1 w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#F4C430] focus:ring-4 focus:ring-[#F4C430]/20"
                        />
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {request.status === "Pending" && (
                          <Button
                            size="sm"
                            disabled={busy}
                            onClick={() => updateRequest(request, "In Progress")}
                          >
                            <MessageSquareText size={14} />
                            {processingId === request._docId ? "Updating..." : "Start work"}
                          </Button>
                        )}
                        <Button
                          size="sm"
                          disabled={busy}
                          onClick={() => updateRequest(request, "Completed")}
                        >
                          {processingId === request._docId ? "Updating..." : "Mark completed"}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() => updateRequest(request, "Rejected")}
                        >
                          Decline
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400">
                      {request.reviewedBy ? `Updated by ${request.reviewedBy}` : ""}
                      {request.reviewedAt ? ` · ${formatDate(request.reviewedAt)}` : ""}
                    </p>
                  )}
                  <p className="text-[11px] text-slate-400">Request ID: {request._docId}</p>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
