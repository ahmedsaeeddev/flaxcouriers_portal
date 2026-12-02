import React, { useContext } from "react";
import { Link } from "react-router-dom";
import {
  Zap, Truck, Banknote, Undo2, Code2, BarChart3, CheckCircle2,
  ArrowRight, MapPin, Clock, ShieldCheck,
} from "lucide-react";
import { AppContext } from "../../context/AppContext";

const SERVICES = [
  {
    icon: Zap,
    color: "#F4C430",
    title: "Express Overnight",
    tag: "Most Popular",
    desc: "Book today, delivered tomorrow. Our express network covers 50+ cities with end-to-end tracking and POD.",
    features: ["Next-day delivery", "Live tracking", "Proof of delivery", "SMS/WhatsApp updates"],
  },
  {
    icon: Truck,
    color: "#0A2342",
    title: "Cargo & Overland Logistics",
    tag: "Heavy & Bulky",
    desc: "Safe transport for heavy shipments, furniture, and commercial cargo via our dedicated overland fleet.",
    features: ["Weight-based pricing", "Fragile handling", "Multi-piece shipments", "Intercity coverage"],
  },
  {
    icon: Banknote,
    color: "#16a34a",
    title: "COD Collection",
    tag: "For E-commerce",
    desc: "Collect cash on delivery with guaranteed daily reconciliation and fast settlements to your account.",
    features: ["Secure cash handling", "Daily COD reports", "Fast settlements", "Dispute support"],
  },
  {
    icon: Undo2,
    color: "#dc2626",
    title: "Return & Reverse Logistics",
    tag: "RTO Management",
    desc: "Failed deliveries returned to origin or directly to the shipper — with full status tracking.",
    features: ["Return sheets", "RTO tracking", "Exchange handling", "Branch returns"],
  },
  {
    icon: Code2,
    color: "#7c3aed",
    title: "API Integration",
    tag: "For Platforms",
    desc: "Plug parcel booking, tracking and webhooks directly into your store or ERP system.",
    features: ["REST API", "Webhook notifications", "Bulk booking", "Sandbox environment"],
  },
  {
    icon: BarChart3,
    color: "#0891b2",
    title: "Reports & Settlements",
    tag: "Business Intelligence",
    desc: "Invoices, COD settlement reports, delivery performance analytics and activity logs in one place.",
    features: ["Settlement invoices", "Status-wise reports", "Delivery attempt analytics", "Export-ready data"],
  },
];

const COVERAGE = ["Karachi", "Lahore", "Islamabad", "Faisalabad", "Rawalpindi", "Multan", "Peshawar", "Quetta", "Sialkot", "Gujranwala", "Hyderabad", "Sukkur"];

export default function ServicesPage() {
  const { settings } = useContext(AppContext) || {};
  const NAVY = settings?.primaryColor || "#0A2342";
  const YELLOW = settings?.accentColor || "#F4C430";
  const rates = settings?.rates || {};

  const rateRows = [
    ["Express Overnight — Karachi", rates.expressOvernightKarachi],
    ["Express Overnight — Outstation", rates.expressOvernightOutCity],
    ["Express Detain — Karachi", rates.expressDetainKarachi],
    ["Express Detain — Outstation", rates.expressDetainOutCity],
    ["Logistics Overland — Karachi", rates.logisticsOverlandKarachi],
    ["Logistics Overland — Outstation", rates.logisticsOverlandOutCity],
    ["Weight surcharge (per kg)", rates.weightPerKgSurcharge],
    ["COD fee", rates.codFeePercent != null ? `${rates.codFeePercent}% (min Rs ${rates.codFeeMin || 0})` : null],
  ].filter(([, v]) => v != null && v !== "");

  return (
    <div>
      {/* Hero */}
      <section className="py-20 text-white" style={{ background: `linear-gradient(135deg, ${NAVY} 0%, #123566 60%, #081b36 100%)` }}>
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <span className="text-[11px] font-bold uppercase tracking-[0.25em]" style={{ color: YELLOW }}>Our Services</span>
          <h1 className="mt-4 max-w-3xl font-display text-4xl font-extrabold leading-tight sm:text-5xl">
            Every delivery need, <span style={{ color: YELLOW }}>one courier partner</span>
          </h1>
          <p className="mt-5 max-w-2xl text-[15px] leading-relaxed text-white/65">
            From documents to diesel generators — we move it safely, track it live, and settle your COD on time.
          </p>
        </div>
      </section>

      {/* Service cards */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {SERVICES.map((s) => (
            <div key={s.title} className="glass flex flex-col rounded-3xl p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl">
              <div className="flex items-center justify-between">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-lg" style={{ background: s.color }}>
                  <s.icon size={22} />
                </span>
                <span className="rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white" style={{ background: s.color }}>
                  {s.tag}
                </span>
              </div>
              <h2 className="mt-5 font-display text-[17px] font-bold text-[#0A2342]">{s.title}</h2>
              <p className="mt-2 flex-1 text-[13px] leading-relaxed text-slate-500">{s.desc}</p>
              <ul className="mt-4 space-y-2">
                {s.features.map((f) => (
                  <li key={f} className="flex items-center gap-2 text-[12.5px] text-slate-600">
                    <CheckCircle2 size={14} style={{ color: NAVY }} /> {f}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* Rate card */}
      {rateRows.length > 0 && (
        <section className="py-16" style={{ background: `linear-gradient(180deg, #F1F4F9 0%, #E9EEF6 100%)` }}>
          <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
            <div className="glass rounded-[28px] p-8 sm:p-10">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl text-white" style={{ background: NAVY }}>
                  <Banknote size={20} />
                </span>
                <div>
                  <h2 className="font-display text-xl font-extrabold text-[#0A2342]">Rate Card</h2>
                  <p className="text-[12px] text-slate-500">Starting rates — final pricing depends on weight, pieces &amp; service type.</p>
                </div>
              </div>
              <div className="mt-6 divide-y divide-slate-100">
                {rateRows.map(([label, value]) => (
                  <div key={label} className="flex items-center justify-between py-3 text-sm">
                    <span className="text-slate-600">{label}</span>
                    <span className="font-bold tabular-nums text-[#0A2342]">Rs {Number(value).toLocaleString()}</span>
                  </div>
                ))}
              </div>
              <Link
                to="/contact"
                className="mt-6 inline-flex items-center gap-2 rounded-2xl px-5 py-2.5 text-sm font-bold text-white transition hover:brightness-105"
                style={{ background: NAVY }}
              >
                Get a Custom Quote <ArrowRight size={14} />
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* Coverage */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0A2342]" style={{ background: YELLOW }}>
              <MapPin size={12} /> Coverage
            </span>
            <h2 className="mt-4 font-display text-3xl font-extrabold text-[#0A2342]">Pan-Pakistan Delivery Network</h2>
            <p className="mt-4 text-sm leading-relaxed text-slate-500">
              Our hub-and-spoke network connects major metros with hundreds of delivery routes.
              Same-day pickup available in Karachi, Lahore and Islamabad.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              {COVERAGE.map((city) => (
                <span key={city} className="rounded-xl bg-white px-3 py-1.5 text-[12px] font-semibold text-slate-600 ring-1 ring-slate-200/70">{city}</span>
              ))}
              <span className="rounded-xl px-3 py-1.5 text-[12px] font-bold" style={{ background: `${NAVY}12`, color: NAVY }}>+38 more</span>
            </div>
          </div>
          <div className="glass grid grid-cols-2 gap-4 rounded-3xl p-6">
            {[
              { icon: Clock, title: "Same-Day Pickup", desc: "Metro areas before cutoff" },
              { icon: ShieldCheck, title: "Insured Cargo", desc: "Optional shipment cover" },
              { icon: MapPin, title: "Branch Network", desc: "Pickup & return points" },
              { icon: CheckCircle2, title: "POD Required", desc: "Signature on every delivery" },
            ].map((f) => (
              <div key={f.title} className="rounded-2xl bg-white/70 p-4 ring-1 ring-slate-200/50">
                <f.icon size={20} style={{ color: NAVY }} />
                <p className="mt-2 text-[13px] font-bold text-[#0A2342]">{f.title}</p>
                <p className="mt-0.5 text-[11.5px] text-slate-500">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-[28px] p-10 text-center text-white sm:p-14" style={{ background: `linear-gradient(135deg, ${NAVY} 0%, #123566 100%)` }}>
          <h2 className="font-display text-3xl font-extrabold">Start shipping today</h2>
          <p className="mx-auto mt-3 max-w-md text-sm text-white/60">Create a free shipper account — no setup fee, pay only for what you ship.</p>
          <Link
            to="/login"
            className="mt-7 inline-flex items-center gap-2 rounded-2xl px-7 py-3.5 text-sm font-bold shadow-xl transition hover:brightness-105"
            style={{ background: YELLOW, color: NAVY }}
          >
            Create Account <ArrowRight size={15} />
          </Link>
        </div>
      </section>
    </div>
  );
}
