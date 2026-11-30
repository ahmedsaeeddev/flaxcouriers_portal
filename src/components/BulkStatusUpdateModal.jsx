import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CheckCircle2, QrCode, Search, Trash2, X } from "lucide-react";
import Button from "./ui/Button";
import { StatusPill } from "./ui/Badge";
import { SHIPMENT_STATUS_OPTIONS } from "../lib/constants";
import { findShipmentByTrackingId } from "../lib/trackingBind";
import BulkStatusScannerModal from "./BulkStatusScannerModal";

export default function BulkStatusUpdateModal({
  isOpen,
  onClose,
  shipments = [],
  initialShipmentIds = [],
  onSubmit,
}) {
  const [items, setItems] = useState([]);
  const [status, setStatus] = useState("");
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [scannerOpen, setScannerOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const didInitRef = useRef(false);

  useEffect(() => {
    if (!isOpen) {
      didInitRef.current = false;
      return;
    }
    if (didInitRef.current) return;
    didInitRef.current = true;

    const wanted = new Set(initialShipmentIds);
    setItems(shipments.filter((shipment) => wanted.has(shipment.id)));
    setStatus("");
    setQuery("");
    setError("");
    setNotice("");
    setScannerOpen(false);
    setSubmitting(false);
  }, [isOpen, initialShipmentIds, shipments]);

  const addShipmentObject = (shipment) => {
    if (!shipment?.id) return;
    if (items.some((item) => item.id === shipment.id)) {
      setNotice(`Parcel ${shipment.id} is already added.`);
      return;
    }
    setItems((current) => {
      if (current.some((item) => item.id === shipment.id)) return current;
      return [...current, shipment];
    });
    setNotice(`Added ${shipment.id}`);
    setError("");
  };

  const addTrackingText = (text) => {
    const tokens = String(text || "")
      .split(/[,\n;]+/)
      .map((token) => token.trim())
      .filter(Boolean);
    if (tokens.length === 0) return;

    let nextItems = [...items];
    const missing = [];
    let added = 0;

    tokens.forEach((token) => {
      const shipment = findShipmentByTrackingId(shipments, token);
      if (!shipment) {
        missing.push(token);
        return;
      }
      if (nextItems.some((item) => item.id === shipment.id)) return;
      nextItems.push(shipment);
      added += 1;
    });

    setItems(nextItems);
    setQuery("");
    if (added > 0) setNotice(`Added ${added} parcel${added === 1 ? "" : "s"}.`);
    if (missing.length > 0) {
      setError(`Not found or duplicate: ${missing.join(", ")}`);
    } else {
      setError("");
    }
  };

  const handleManualSubmit = (event) => {
    event.preventDefault();
    addTrackingText(query);
  };

  const removeItem = (id) => {
    setItems((current) => current.filter((item) => item.id !== id));
  };

  const clearItems = () => {
    setItems([]);
    setError("");
    setNotice("");
  };

  const handleSubmit = async () => {
    if (items.length === 0) {
      setError("Add at least one parcel by CN or scanner.");
      return;
    }
    if (!status) {
      setError("Select the status to update.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      await onSubmit?.(items.map((item) => item.id), status);
      onClose?.();
    } catch (err) {
      setError(err?.message || "Bulk status update failed.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-[9990] flex items-center justify-center bg-black/60 p-3 backdrop-blur-xs">
      <div className="flex max-h-[calc(100vh-24px)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between bg-[#0A2342] px-5 py-3.5 text-white">
          <h3 className="flex items-center gap-2 text-sm font-bold">
            <QrCode size={16} className="text-[#F4C430]" />
            <span>Bulk Status Update</span>
          </h3>
          <button type="button" onClick={onClose} className="text-white/60 transition hover:text-white">
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs text-slate-800">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto]">
            <div>
              <label className="mb-1 block font-semibold text-slate-600">New status</label>
              <select
                value={status}
                onChange={(event) => setStatus(event.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium outline-none focus:border-[#F4C430]"
              >
                <option value="">Select status...</option>
                {SHIPMENT_STATUS_OPTIONS.map((option) => (
                  <option key={option} value={option}>{option}</option>
                ))}
              </select>
            </div>
            <div className="flex items-end">
              <Button
                type="button"
                variant="outline"
                onClick={() => setScannerOpen(true)}
                className="w-full sm:w-auto"
              >
                <QrCode size={15} /> Scan CN
              </Button>
            </div>
          </div>

          <form onSubmit={handleManualSubmit} className="flex gap-2">
            <div className="relative flex-1">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Enter CN / tracking ID and press Add"
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-8 pr-3 text-xs outline-none focus:border-[#F4C430]"
              />
            </div>
            <Button type="submit" variant="outline" disabled={!query.trim()}>
              Add
            </Button>
          </form>

          {error && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">{error}</p>}
          {notice && <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">{notice}</p>}

          <div className="overflow-hidden rounded-xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-3 py-2">
              <span className="font-bold text-slate-700">Parcels ({items.length})</span>
              <button
                type="button"
                onClick={clearItems}
                disabled={items.length === 0}
                className="font-bold text-red-600 hover:underline disabled:opacity-40"
              >
                Clear
              </button>
            </div>
            <div className="max-h-64 overflow-y-auto scrollbar-thin">
              {items.length === 0 ? (
                <p className="p-6 text-center text-slate-400">Add parcels manually or scan QR codes to build the bulk list.</p>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-white text-[10px] uppercase tracking-wide text-slate-400">
                    <tr className="border-b border-slate-100">
                      <th className="px-3 py-2">CN</th>
                      <th className="px-3 py-2">Consignee</th>
                      <th className="px-3 py-2">Current status</th>
                      <th className="px-3 py-2 text-right">Remove</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {items.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2 font-mono font-bold text-[#0A2342]">{item.id}</td>
                        <td className="px-3 py-2 text-slate-600">{item.cust || "—"}</td>
                        <td className="px-3 py-2"><StatusPill s={item.status || "Booked"} /></td>
                        <td className="px-3 py-2 text-right">
                          <button
                            type="button"
                            onClick={() => removeItem(item.id)}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600"
                            aria-label={`Remove ${item.id}`}
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/70 px-5 py-3">
          <span className="text-xs font-bold text-slate-500">
            {items.length} parcel{items.length === 1 ? "" : "s"} ready
          </span>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={onClose} disabled={submitting}>Cancel</Button>
            <Button
              onClick={handleSubmit}
              disabled={submitting || items.length === 0 || !status}
              className="!bg-[#10b981] hover:!bg-[#059669] !text-white"
            >
              <CheckCircle2 size={15} />
              {submitting ? "Updating..." : `Update Status (${items.length})`}
            </Button>
          </div>
        </div>
      </div>

      <BulkStatusScannerModal
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
        shipments={shipments}
        existingIds={items.map((item) => item.id)}
        onScanShipment={addShipmentObject}
      />
    </div>,
    document.body
  );
}
