import React, { useContext, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Search, PackageSearch, CheckCircle2, Circle, MapPin, Copy, Check, AlertTriangle, Info, Package } from "lucide-react";
import { AppContext } from "../../context/AppContext";
import { findShipmentByQuery, sortTimelineEvents, statusStyle } from "../../lib/constants";

export default function PublicTrackPage() {
  const { shipments = [], settings } = useContext(AppContext) || {};
  const [searchParams] = useSearchParams();
  const [query, setQuery] = useState(() => searchParams.get("cn") || "");
  const [result, setResult] = useState(null);
  const [searched, setSearched] = useState(false);
  const [copied, setCopied] = useState(false);

  const NAVY = settings?.primaryColor || "#0A2342";
  const YELLOW = settings?.accentColor || "#F4C430";

  const doSearch = (q) => {
    const trimmed = (q || "").trim();
    setResult(trimmed ? findShipmentByQuery(shipments, trimmed) : null);
    setSearched(true);
  };

  useEffect(() => {
    const cn = searchParams.get("cn");
    if (cn && shipments.length > 0) doSearch(cn);
  }, [shipments]);

  const handleSubmit = (e) => {
    e.preventDefault();
    doSearch(query);
  };

  const copyId = () => {
    navigator.clipboard.writeText(result.id);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const timeline = sortTimelineEvents(result?.timeline || []);

  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl text-white shadow-lg" style={{ background: NAVY }}>
          <PackageSearch size={26} />
        </span>
        <h1 className="mt-5 font-display text-3xl font-extrabold text-[#0A2342]">Track Your Parcel</h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
          Enter your tracking number (CN), receiver phone number, or consignee name to see live delivery status.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="glass mt-8 flex flex-col gap-3 rounded-3xl p-4 sm:flex-row sm:items-center">
        <div className="flex flex-1 items-center gap-2 rounded-2xl bg-white px-4 py-3.5 ring-1 ring-slate-200">
          <Search size={17} className="shrink-0 text-slate-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. FLX-0001, 03001234567, or receiver name"
            className="w-full bg-transparent text-sm text-slate-700 outline-none placeholder:text-slate-400"
          />
        </div>
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-2 rounded-2xl px-7 py-3.5 text-sm font-bold text-[#0A2342] shadow-lg transition hover:brightness-105"
          style={{ background: `linear-gradient(135deg, ${YELLOW}, ${YELLOW})` }}
        >
          <Package size={16} /> Track
        </button>
      </form>

      {searched && !result ? (
        <div className="glass mt-8 flex flex-col items-center rounded-3xl p-10 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-red-500">
            <AlertTriangle size={24} />
          </div>
          <h3 className="mt-4 font-display text-lg font-bold text-[#0A2342]">No shipment found</h3>
          <p className="mt-2 max-w-sm text-[13px] text-slate-500">
            We couldn't find a parcel matching "<strong>{query}</strong>". Please double-check the tracking number or contact support.
          </p>
        </div>
      ) : result ? (
        <div className="glass mt-8 overflow-hidden rounded-3xl">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-5" style={{ background: `linear-gradient(135deg, ${NAVY}12, transparent)` }}>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Tracking ID</p>
              <div className="mt-1 flex items-center gap-2">
                <span className="font-display text-xl font-extrabold text-[#0A2342]">{result.id}</span>
                <button onClick={copyId} className="text-slate-400 transition hover:text-[#0A2342]">
                  {copied ? <Check size={15} className="text-emerald-500" /> : <Copy size={15} />}
                </button>
              </div>
            </div>
            <span className={`rounded-full px-4 py-1.5 text-[12px] font-bold ring-1 ${statusStyle(result.status)}`}>
              {result.status}
            </span>
          </div>

          <div className="grid gap-6 p-6 sm:grid-cols-3">
            {/* Summary */}
            <div className="space-y-3 text-[13px] sm:col-span-1">
              {[
                ["Receiver", result.cust],
                ["Destination", result.city],
                ["Service", result.serviceType || "Standard"],
                ["Weight", result.weight ? `${result.weight} kg` : "—"],
                ["Booked", result.date || result.createdAt || "—"],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3 border-b border-slate-50 pb-2">
                  <span className="text-slate-400">{k}</span>
                  <span className="text-right font-semibold text-slate-700">{v || "—"}</span>
                </div>
              ))}
              <div className="flex items-start gap-2 rounded-2xl bg-slate-50 p-3 text-[11.5px] leading-relaxed text-slate-500">
                <Info size={14} className="mt-0.5 shrink-0" style={{ color: NAVY }} />
                For delivery updates or to report an issue, please contact the shipper or our support team.
              </div>
            </div>

            {/* Timeline */}
            <div className="sm:col-span-2">
              <p className="mb-4 text-[11px] font-bold uppercase tracking-wider text-slate-400">Tracking History</p>
              <div className="pl-1">
                {timeline.length === 0 ? (
                  <p className="text-[13px] text-slate-400">No tracking events yet.</p>
                ) : (
                  timeline.map((ev, i) => (
                    <div key={i} className="relative flex gap-4">
                      <div className="flex flex-col items-center">
                        {ev.done !== false ? (
                          <CheckCircle2 size={19} className="shrink-0 bg-white text-emerald-500" />
                        ) : (
                          <Circle size={19} className="shrink-0 bg-white text-slate-300" />
                        )}
                        {i < timeline.length - 1 && <div className="my-1 w-px flex-1 bg-slate-100" style={{ minHeight: 36 }} />}
                      </div>
                      <div className="pb-7">
                        <p className={`text-[13.5px] font-semibold ${ev.done !== false ? "text-[#0A2342]" : "text-slate-400"}`}>{ev.t}</p>
                        <p className="text-[12px] text-slate-400">{ev.d}</p>
                        {ev.note && <p className="mt-0.5 text-[11px] italic text-slate-400">{ev.note}</p>}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Route visual */}
          <div className="border-t border-slate-100 bg-slate-50/60 px-6 py-4">
            <div className="flex items-center gap-3 text-[12.5px] font-semibold text-slate-600">
              <MapPin size={15} style={{ color: NAVY }} />
              <span>{result.sender || "Origin"}</span>
              <span className="h-px flex-1 border-t border-dashed border-slate-300" />
              <span>{result.city}</span>
            </div>
          </div>
        </div>
      ) : (
        <div className="glass mt-8 flex flex-col items-center rounded-3xl p-10 text-center">
          <Package size={30} className="text-slate-300" />
          <p className="mt-3 max-w-sm text-[13px] text-slate-500">
            Enter a tracking number above to view real-time parcel status, route progress, and delivery timeline.
          </p>
        </div>
      )}
    </div>
  );
}
