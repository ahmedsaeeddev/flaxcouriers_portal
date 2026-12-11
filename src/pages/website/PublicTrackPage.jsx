import React, { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Link, useSearchParams } from "react-router-dom";
import {
  AlertTriangle, ArrowRight, Check, CheckCircle2, Circle, Copy, Info, Loader2,
  MapPin, Package, PackageSearch, Search, ShieldCheck,
} from "lucide-react";
import { sortTimelineEvents, statusStyle } from "../../lib/constants";
import SeoHead from "../../components/website/SeoHead";
import { Eyebrow, fieldFocusMotion } from "../../components/website/SiteUi";

export default function PublicTrackPage() {
  const reduceMotion = useReducedMotion();
  const [searchParams] = useSearchParams();
  const [query, setQuery] = useState(() => searchParams.get("cn") || "");
  const [result, setResult] = useState(null);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [lookupError, setLookupError] = useState("");
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState("");
  const searchRequest = useRef(0);

  const doSearch = useCallback(async (value) => {
    const trackingNumber = (value || "").trim();
    const requestId = ++searchRequest.current;
    setQuery(value || "");
    setResult(null);
    setSearched(false);
    setLookupError("");
    setCopyError("");
    if (!trackingNumber) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/trackPublicShipment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trackingNumber }),
      });
      let payload;
      try {
        payload = await response.json();
      } catch {
        throw new Error("Tracking service returned an invalid response.");
      }

      if (response.status === 404 && payload?.error?.code === "not-found") {
        if (requestId === searchRequest.current) setSearched(true);
        return;
      }
      if (!response.ok) {
        const error = new Error(payload?.error?.message || "Tracking request failed.");
        error.code = payload?.error?.code;
        throw error;
      }
      if (requestId !== searchRequest.current) return;
      const shipment = payload?.shipment;
      if (!shipment || typeof shipment.id !== "string") {
        throw new Error("Tracking service returned an invalid shipment response.");
      }
      setResult(shipment);
      setSearched(true);
    } catch (error) {
      if (requestId !== searchRequest.current) return;
      if (error.code === "invalid-argument") {
        setLookupError("Enter a valid tracking number and try again.");
      } else if (error.code === "ambiguous") {
        setLookupError("This tracking number matches multiple shipments. Please contact the team.");
      } else {
        console.error("Public shipment tracking failed:", error);
        setLookupError("Tracking is temporarily unavailable. Please try again or contact the team.");
      }
    } finally {
      if (requestId === searchRequest.current) setLoading(false);
    }
  }, []);

  const queryTrackingNumber = searchParams.get("cn") || "";
  useEffect(() => {
    if (queryTrackingNumber) doSearch(queryTrackingNumber);
  }, [queryTrackingNumber, doSearch]);

  const handleSubmit = (event) => {
    event.preventDefault();
    doSearch(query);
  };

  const copyId = async () => {
    try {
      await navigator.clipboard.writeText(result.id);
      setCopied(true);
      setCopyError("");
      window.setTimeout(() => setCopied(false), 1800);
    } catch (error) {
      setCopyError("Could not copy the tracking number. Please select and copy it manually.");
    }
  };

  const timeline = sortTimelineEvents(result?.timeline || []);

  return (
    <div className="min-h-[65vh]">
      <SeoHead
        title="Track a Parcel"
        description="Look up a shipment using its tracking number and review the available delivery status and shipment history."
        noindex
      />
      <section className="relative overflow-hidden bg-[#f3f0e9]">
        <div className="absolute -right-10 -top-32 h-96 w-96 rounded-full border border-[#102642]/[0.07]" />
        <div className="absolute -right-2 -top-24 h-80 w-80 rounded-full border border-[#102642]/[0.07]" />
        <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-18 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <motion.span
              initial={reduceMotion ? false : { opacity: 0, rotate: -10, scale: 0.8 }}
              animate={{ opacity: 1, rotate: 0, scale: 1 }}
              transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 140, damping: 14 }}
              className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-[#102642] text-amber-300"
            >
              <PackageSearch size={24} />
            </motion.span>
            <div className="mt-5"><Eyebrow>Shipment lookup</Eyebrow></div>
            <motion.h1
              initial={reduceMotion ? false : { opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={reduceMotion ? { duration: 0 } : { delay: 0.08, type: "spring", stiffness: 85, damping: 18 }}
              className="mt-4 font-display text-4xl font-bold tracking-[-0.04em] text-[#102642] sm:text-5xl"
            >
              Where’s your parcel?
            </motion.h1>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-6 text-slate-600 sm:text-base">Enter the tracking number from your shipper to see the status and available shipment history.</p>
          </div>

          <motion.form
            onSubmit={handleSubmit}
            initial={reduceMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={reduceMotion ? { duration: 0 } : { delay: 0.18, duration: 0.35 }}
            className="mx-auto mt-8 flex max-w-2xl flex-col gap-2 rounded-full border border-[#102642]/10 bg-white p-2 shadow-[0_12px_35px_-24px_rgba(16,38,66,.5)] sm:flex-row"
          >
            <label htmlFor="public-tracking-query" className="sr-only">Tracking number</label>
            <div className="flex min-w-0 flex-1 items-center gap-3 px-3">
              <Search size={18} className="shrink-0 text-slate-400" />
              <motion.input
                id="public-tracking-query"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Enter your tracking number"
                whileFocus={reduceMotion ? undefined : fieldFocusMotion}
                className="min-w-0 flex-1 bg-transparent py-3 text-sm text-[#102642] outline-none placeholder:text-slate-400"
              />
            </div>
            <motion.button type="submit" disabled={loading} whileHover={reduceMotion || loading ? undefined : { scale: 1.03 }} whileTap={reduceMotion || loading ? undefined : { scale: 0.97 }} className="inline-flex items-center justify-center gap-2 rounded-full bg-amber-400 px-6 py-3 text-sm font-bold text-[#102642] transition hover:bg-amber-300 disabled:cursor-wait disabled:opacity-70">
              {loading ? <><Loader2 size={15} className="animate-spin" /> Looking up</> : <>Track parcel <ArrowRight size={15} /></>}
            </motion.button>
          </motion.form>
          <p className="mt-3 text-center text-xs text-slate-500">Need help with an order? <Link to="/contact" className="font-semibold text-[#102642] underline decoration-amber-500 underline-offset-2">Contact the team</Link>.</p>
        </div>
      </section>

      <section aria-busy={loading} className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        <AnimatePresence mode="wait">
          {loading ? (
            <motion.div key="loading" role="status" aria-live="polite" initial={reduceMotion ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={reduceMotion ? undefined : { opacity: 0, y: -8 }} transition={{ duration: reduceMotion ? 0 : 0.2 }} className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm sm:p-12">
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-blue-50 text-[#102642]"><Loader2 size={24} className="animate-spin" /></span>
              <h2 className="mt-4 font-display text-xl font-extrabold text-[#102642]">Finding your shipment</h2>
              <p className="mt-2 text-sm text-slate-600">We’re checking the tracking number now.</p>
              <div className="mt-4 w-full max-w-xs mx-auto">
                <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-amber-400 animate-pulse"
                    style={{ width: '65%' }}
                  />
                </div>
                <p className="text-xs text-slate-500 mt-2">65% complete</p>
              </div>
            </motion.div>
          ) : lookupError ? (
            <motion.div key="lookup-error" initial={reduceMotion ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={reduceMotion ? undefined : { opacity: 0, y: -8 }} transition={{ duration: reduceMotion ? 0 : 0.2 }} className="rounded-3xl border border-amber-200 bg-white p-8 text-center shadow-sm sm:p-12">
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-amber-50 text-amber-700"><AlertTriangle size={24} /></span>
              <h2 className="mt-4 font-display text-xl font-extrabold text-[#102642]">Unable to track this parcel</h2>
              <p role="alert" className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-600">{lookupError}</p>
            </motion.div>
          ) : searched && !result ? (
            <motion.div key="not-found" initial={reduceMotion ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={reduceMotion ? undefined : { opacity: 0, y: -8 }} transition={{ duration: reduceMotion ? 0 : 0.2 }} className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm sm:p-12">
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-amber-50 text-amber-700"><AlertTriangle size={24} /></span>
              <h2 className="mt-4 font-display text-xl font-extrabold text-[#102642]">No shipment found</h2>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-600">We couldn't find a shipment matching <strong className="text-[#102642]">{query}</strong>. Check the tracking number, or contact the shipper for assistance.</p>
            </motion.div>
          ) : result ? (
            <motion.article key={result.id} initial={reduceMotion ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={reduceMotion ? undefined : { opacity: 0, y: -8 }} transition={{ duration: reduceMotion ? 0 : 0.2 }} className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 bg-slate-50/80 px-5 py-5 sm:px-7">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">Tracking number</p>
                  <div className="mt-1 flex items-center gap-2">
                    <span className="font-display text-xl font-extrabold text-[#102642]">{result.id}</span>
                    <button type="button" onClick={copyId} aria-label="Copy tracking number" className="grid h-8 w-8 place-items-center rounded-lg text-slate-500 hover:bg-white hover:text-[#102642]">
                      {copied ? <Check size={15} className="text-emerald-600" /> : <Copy size={15} />}
                    </button>
                  </div>
                  {copyError && <p role="status" className="mt-1 text-xs text-amber-800">{copyError}</p>}
                </div>
                <span className={`rounded-full px-3.5 py-2 text-xs font-bold ring-1 ${statusStyle(result.status)}`}>{result.status}</span>
              </div>

              <div className="grid gap-8 p-5 sm:p-7 lg:grid-cols-[0.85fr_1.15fr]">
                <div>
                  <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-slate-500">Shipment details</h2>
                  <dl className="mt-4 divide-y divide-slate-100">
                    {[
                      ["Tracking number", result.id],
                      ["Origin", result.originCity],
                      ["Destination", result.city],
                      ["Service", result.serviceType || "Standard"],
                      ["Booked", result.date || "—"],
                    ].map(([label, value]) => (
                      <div key={label} className="flex justify-between gap-4 py-3 text-sm">
                        <dt className="text-slate-500">{label}</dt><dd className="text-right font-semibold text-[#102642]">{value || "—"}</dd>
                      </div>
                    ))}
                  </dl>
                  <div className="mt-4 flex gap-2.5 rounded-xl bg-blue-50 p-4 text-xs leading-5 text-blue-900">
                    <Info size={15} className="mt-0.5 shrink-0" />
                    For changes to an order or delivery instructions, contact your shipper directly.
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-slate-500">Tracking history</h2>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500"><ShieldCheck size={13} className="text-emerald-600" /> Shipment updates</span>
                  </div>
                  <div className="mt-5">
                    {timeline.length === 0 ? (
                      <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">No tracking events are available yet.</p>
                    ) : timeline.map((event, index) => (
                      <motion.div
                        key={`${event.t}-${event.d}-${index}`}
                        initial={reduceMotion ? false : { opacity: 0, x: 12 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={reduceMotion ? { duration: 0 } : { delay: index * 0.07, type: "spring", stiffness: 100, damping: 18 }}
                        className="relative flex gap-3.5"
                      >
                        <div className="flex flex-col items-center">
                          {event.done !== false ? <CheckCircle2 size={19} className="shrink-0 text-emerald-600" /> : <Circle size={19} className="shrink-0 text-slate-300" />}
                          {index < timeline.length - 1 && <span className="my-1 w-px flex-1 bg-slate-200" style={{ minHeight: 34 }} />}
                        </div>
                        <div className="pb-6">
                          <p className={`text-sm font-bold ${event.done !== false ? "text-[#102642]" : "text-slate-400"}`}>{event.t}</p>
                          <p className="mt-0.5 text-xs text-slate-500">{event.d}</p>
                          {event.note && <p className="mt-1 text-xs italic text-slate-500">{event.note}</p>}
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 bg-slate-50/80 px-5 py-4 text-sm font-semibold text-slate-600 sm:px-7">
                <MapPin size={16} className="text-amber-700" />
                <span>{result.originCity || "Origin"}</span>
                <span className="hidden h-px flex-1 border-t border-dashed border-slate-300 sm:block" />
                <span>{result.city || "Destination"}</span>
              </div>
            </motion.article>
          ) : (
            <motion.div key="empty" initial={reduceMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: reduceMotion ? 0 : 0.2 }} className="rounded-3xl border border-dashed border-slate-300 bg-white/70 px-6 py-12 text-center">
              <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-slate-100 text-slate-500"><Package size={22} /></span>
              <h2 className="mt-4 font-display text-base font-extrabold text-[#102642]">Your tracking details will appear here</h2>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">Enter your tracking number above to look up the shipment status and available history.</p>
            </motion.div>
          )}
        </AnimatePresence>
      </section>
    </div>
  );
}
