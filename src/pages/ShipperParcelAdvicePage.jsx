import React, { useContext, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, ClipboardList, Send } from "lucide-react";
import { AppContext } from "../context/AppContext";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import { inputCls } from "../lib/constants";

const ACTIONS = [
  "Redeliver",
  "Return to sender",
  "Hold at branch",
  "Change delivery address",
  "Other",
];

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

export default function ShipperParcelAdvicePage() {
  const {
    currentShipper,
    parcelAdviceRequests = [],
    submitParcelAdviceRequest,
  } = useContext(AppContext);
  const [trackingText, setTrackingText] = useState("");
  const [requestedAction, setRequestedAction] = useState(ACTIONS[0]);
  const [instructions, setInstructions] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const requestRows = useMemo(
    () => [...parcelAdviceRequests].sort(
      (a, b) => Number(b.requestedAt || 0) - Number(a.requestedAt || 0)
    ),
    [parcelAdviceRequests]
  );

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    const trackingIds = [...new Set(
      trackingText.split(/[\n,;]+/).map((id) => id.trim()).filter(Boolean)
    )];
    if (!trackingIds.length) {
      setError("Enter at least one parcel tracking ID.");
      return;
    }
    if (trackingIds.length > 50) {
      setError("You can include up to 50 tracking IDs in one request.");
      return;
    }
    if (trackingIds.some((id) => id.length > 64)) {
      setError("Each tracking ID must be 64 characters or fewer.");
      return;
    }
    if (!instructions.trim()) {
      setError("Add a short instruction for the admin.");
      return;
    }

    setSubmitting(true);
    try {
      const result = await submitParcelAdviceRequest({
        trackingIds,
        requestedAction,
        instructions,
      });
      setTrackingText("");
      setInstructions("");
      setSuccess(`Request ${result.requestId} sent to the admin team.`);
    } catch (submitError) {
      setError(submitError?.message || "Could not submit your parcel advice request.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5 p-5 lg:p-8">
      <div>
        <h2 className="text-xl font-bold text-[#0A2342]">Parcel Advice</h2>
        <p className="mt-1 text-sm text-slate-500">
          Send the admin team an instruction for one or more of your parcels and follow its status.
        </p>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <Card className="p-5 lg:p-6">
          <div className="flex items-start gap-3">
            <span className="rounded-xl bg-amber-50 p-2 text-amber-600">
              <ClipboardList size={20} />
            </span>
            <div>
              <h3 className="font-semibold text-[#0A2342]">Advise the admin</h3>
              <p className="mt-1 text-sm text-slate-500">
                Add tracking IDs separated by a new line, comma, or semicolon.
              </p>
            </div>
          </div>

          {!currentShipper && (
            <p role="alert" className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
              Your shipper account is not linked to this login. Contact support before submitting a request.
            </p>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <label className="block text-xs font-medium text-slate-600">
              Parcel tracking IDs
              <textarea
                required
                rows={4}
                maxLength={4000}
                value={trackingText}
                onChange={(event) => setTrackingText(event.target.value)}
                placeholder={"FLX12345678\nFLX87654321"}
                className={`${inputCls} mt-1 resize-y`}
              />
            </label>

            <label className="block text-xs font-medium text-slate-600">
              What should we do?
              <select
                value={requestedAction}
                onChange={(event) => setRequestedAction(event.target.value)}
                className={`${inputCls} mt-1`}
              >
                {ACTIONS.map((action) => <option key={action} value={action}>{action}</option>)}
              </select>
            </label>

            <label className="block text-xs font-medium text-slate-600">
              Instructions for the admin
              <textarea
                required
                rows={3}
                maxLength={1000}
                value={instructions}
                onChange={(event) => setInstructions(event.target.value)}
                placeholder="Add any details needed to handle these parcels."
                className={`${inputCls} mt-1 resize-y`}
              />
              <span className="mt-1 block text-right text-[11px] text-slate-400">
                {instructions.length}/1000
              </span>
            </label>

            {error && (
              <p role="alert" className="flex items-center gap-2 text-sm text-red-600">
                <AlertCircle size={15} /> {error}
              </p>
            )}
            {success && (
              <p role="status" className="flex items-center gap-2 text-sm text-emerald-700">
                <CheckCircle2 size={15} /> {success}
              </p>
            )}

            <Button type="submit" disabled={submitting || !currentShipper}>
              <Send size={15} />
              {submitting ? "Sending..." : "Send parcel advice"}
            </Button>
          </form>
        </Card>

        <Card className="overflow-hidden">
          <div className="border-b border-slate-100 p-5">
            <h3 className="font-semibold text-[#0A2342]">Your advice requests</h3>
            <p className="mt-1 text-xs text-slate-500">Status updates and admin replies appear here automatically.</p>
          </div>
          {requestRows.length === 0 ? (
            <p className="p-5 text-sm text-slate-500">You haven’t submitted any parcel advice requests yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {requestRows.map((request) => (
                <li key={request._docId} className="space-y-3 p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-medium text-slate-800">{request.requestedAction}</p>
                      <p className="mt-1 text-xs text-slate-500">{formatDate(request.requestedAt)}</p>
                    </div>
                    <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${statusStyle(request.status)}`}>
                      {request.status || "Pending"}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(request.trackingIds || []).map((trackingId) => (
                      <span key={trackingId} className="rounded-md bg-slate-100 px-2 py-1 font-mono text-xs text-slate-700">
                        {trackingId}
                      </span>
                    ))}
                  </div>
                  <p className="whitespace-pre-wrap text-sm text-slate-600">{request.instructions}</p>
                  {request.adminNote && (
                    <div className="rounded-lg bg-blue-50 p-3 text-sm text-blue-900">
                      <span className="font-semibold">Admin reply: </span>{request.adminNote}
                    </div>
                  )}
                  <p className="text-[11px] text-slate-400">Request ID: {request._docId}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
