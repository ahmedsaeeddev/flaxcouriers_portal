import React, { useContext, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight, Zap, Package, Banknote, Undo2, MapPin, Clock,
  CheckCircle2, Truck, ShieldCheck, Headphones, PackageSearch,
} from "lucide-react";
import { AppContext } from "../../context/AppContext";

const SERVICES = [
  {
    icon: Zap,
    title: "Express Overnight",
    desc: "Next-day delivery across Pakistan with real-time tracking and proof of delivery.",
    color: "#F4C430",
  },
  {
    icon: Truck,
    title: "Cargo & Logistics",
    desc: "Heavy & bulky shipments moved safely via our overland logistics network.",
    color: "#0A2342",
  },
  {
    icon: Banknote,
    title: "COD Collection",
    desc: "Secure cash-on-delivery collection with daily reconciliation and settlements.",
    color: "#16a34a",
  },
  {
    icon: Undo2,
    title: "Return Services",
    desc: "Hassle-free reverse logistics — failed deliveries returned to origin or shipper.",
    color: "#dc2626",
  },
];

const STEPS = [
  { title: "Book Online", desc: "Create a shipment in minutes from the shipper portal or API." },
  { title: "We Pick Up", desc: "Our riders collect the parcel from your doorstep or warehouse." },
  { title: "Live Tracking", desc: "Follow every scan — pickup, transit, out-for-delivery — in real time." },
  { title: "Delivered & Settled", desc: "COD amounts reconciled and settled to your account promptly." },
];

export default function HomePage() {
  const { settings, shipments = [] } = useContext(AppContext) || {};
  const navigate = useNavigate();
  const [trackQuery, setTrackQuery] = useState("");
  const NAVY = settings?.primaryColor || "#0A2342";
  const YELLOW = settings?.accentColor || "#F4C430";
  const companyName = settings?.companyName || "Flax Couriers";

  const handleTrackSubmit = (e) => {
    e.preventDefault();
    const q = trackQuery.trim();
    navigate(q ? `/tracking?cn=${encodeURIComponent(q)}` : "/tracking");
  };

  const stats = [
    { value: `${(shipments.length || 0).toLocaleString()}+`, label: "Parcels Delivered" },
    { value: "50+", label: "Cities Covered" },
    { value: "24/7", label: "Support" },
    { value: "99.2%", label: "On-Time Rate" },
  ];

  return (
    <div>
      {/* ── Hero ── */}
      <section className="relative overflow-hidden" style={{ background: `linear-gradient(135deg, ${NAVY} 0%, #123566 55%, #081b36 100%)` }}>
        <div className="pointer-events-none absolute inset-0 opacity-30" style={{ backgroundImage: "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.25) 1px, transparent 0)", backgroundSize: "26px 26px" }} />
        <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full opacity-20 blur-3xl" style={{ background: YELLOW }} />
        <div className="pointer-events-none absolute -bottom-32 left-1/3 h-80 w-80 rounded-full opacity-15 blur-3xl" style={{ background: YELLOW }} />

        <div className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 sm:py-28 lg:px-8">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0A2342]" style={{ background: YELLOW }}>
              <Package size={12} /> Pakistan's Trusted Courier Partner
            </span>
            <h1 className="mt-6 font-display text-4xl font-extrabold leading-[1.08] text-white sm:text-5xl lg:text-6xl">
              Fast, Reliable <span style={{ color: YELLOW }}>Courier</span> &amp; Logistics
            </h1>
            <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-white/65 sm:text-base">
              {companyName} moves your parcels across Pakistan with express overnight delivery,
              secure COD collection, live tracking, and doorstep pickup — all from one dashboard.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-2xl px-6 py-3.5 text-sm font-bold shadow-xl transition hover:brightness-105"
                style={{ background: `linear-gradient(135deg, ${YELLOW}, ${YELLOW})`, color: NAVY }}
              >
                Get Started <ArrowRight size={16} />
              </Link>
              <Link
                to="/services"
                className="inline-flex items-center gap-2 rounded-2xl px-6 py-3.5 text-sm font-bold text-white ring-1 ring-white/30 backdrop-blur transition hover:bg-white/10"
              >
                Explore Services
              </Link>
            </div>

            {/* Public tracking */}
            <form onSubmit={handleTrackSubmit} className="mt-8 flex max-w-xl items-center gap-2 rounded-2xl bg-white/10 p-1.5 ring-1 ring-white/20 backdrop-blur">
              <PackageSearch size={18} className="ml-3 shrink-0 text-white/60" />
              <input
                value={trackQuery}
                onChange={(e) => setTrackQuery(e.target.value)}
                placeholder="Track your parcel — enter CN or phone"
                className="w-full bg-transparent py-2.5 text-sm text-white outline-none placeholder:text-white/45"
              />
              <button
                type="submit"
                className="shrink-0 rounded-xl px-5 py-2.5 text-[13px] font-bold shadow-lg transition hover:brightness-105"
                style={{ background: YELLOW, color: NAVY }}
              >
                Track
              </button>
            </form>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-[12px] font-medium text-white/55">
              {["Live Tracking", "COD Support", "API Integration", "Proof of Delivery"].map((f) => (
                <span key={f} className="flex items-center gap-1.5">
                  <CheckCircle2 size={14} style={{ color: YELLOW }} /> {f}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── Stats ── */}
      <section className="mx-auto -mt-10 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="glass grid grid-cols-2 gap-px overflow-hidden rounded-3xl sm:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className="bg-white/60 px-6 py-6 text-center backdrop-blur-sm">
              <p className="font-display text-3xl font-extrabold" style={{ color: NAVY }}>{s.value}</p>
              <p className="mt-1 text-[12px] font-medium text-slate-500">{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Services ── */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="text-center">
          <span className="text-[11px] font-bold uppercase tracking-[0.2em]" style={{ color: NAVY }}>What We Offer</span>
          <h2 className="mt-3 font-display text-3xl font-extrabold text-[#0A2342] sm:text-4xl">Courier Services Built for Business</h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-slate-500">From a single parcel to full logistics operations — we scale with your business.</p>
        </div>

        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {SERVICES.map((s) => (
            <Link
              key={s.title}
              to="/services"
              className="glass group rounded-3xl p-6 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-2xl"
            >
              <span
                className="flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-lg transition-transform duration-300 group-hover:scale-110"
                style={{ background: s.color }}
              >
                <s.icon size={22} />
              </span>
              <h3 className="mt-4 font-display text-[16px] font-bold text-[#0A2342]">{s.title}</h3>
              <p className="mt-2 text-[13px] leading-relaxed text-slate-500">{s.desc}</p>
              <span className="mt-4 inline-flex items-center gap-1 text-[12px] font-bold" style={{ color: NAVY }}>
                Learn more <ArrowRight size={13} className="transition-transform group-hover:translate-x-1" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* ── How it works ── */}
      <section className="py-20" style={{ background: `linear-gradient(180deg, #F1F4F9 0%, #E9EEF6 100%)` }}>
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <span className="text-[11px] font-bold uppercase tracking-[0.2em]" style={{ color: NAVY }}>Simple Process</span>
            <h2 className="mt-3 font-display text-3xl font-extrabold text-[#0A2342]">How It Works</h2>
          </div>
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step, i) => (
              <div key={step.title} className="glass relative rounded-3xl p-6">
                <span className="absolute -top-3.5 left-6 flex h-8 w-8 items-center justify-center rounded-full font-display text-sm font-extrabold text-[#0A2342] shadow-md" style={{ background: YELLOW }}>
                  {i + 1}
                </span>
                <h3 className="mt-2 font-display text-[15px] font-bold text-[#0A2342]">{step.title}</h3>
                <p className="mt-2 text-[13px] leading-relaxed text-slate-500">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Why us ── */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="glass flex flex-col items-center gap-8 overflow-hidden rounded-[28px] p-8 sm:p-12 lg:flex-row">
          <div className="flex-1">
            <h2 className="font-display text-3xl font-extrabold leading-tight text-[#0A2342]">
              Why Businesses Choose {companyName}
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-slate-500">
              One platform for bookings, riders, delivery sheets, COD settlement and reporting —
              built for courier operations, not just parcel movement.
            </p>
            <Link
              to="/login"
              className="mt-6 inline-flex items-center gap-2 rounded-2xl px-6 py-3 text-sm font-bold text-white shadow-xl transition hover:brightness-105"
              style={{ background: NAVY }}
            >
              Open Client Portal <ArrowRight size={15} />
            </Link>
          </div>
          <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2">
            {[
              { icon: ShieldCheck, text: "Secure COD handling & daily reconciliation" },
              { icon: MapPin, text: "Coverage in 50+ cities nationwide" },
              { icon: Clock, text: "Same-day pickup in metro areas" },
              { icon: Headphones, text: "Dedicated support for shipper accounts" },
            ].map((item) => (
              <div key={item.text} className="flex items-start gap-3 rounded-2xl bg-white/70 p-4 ring-1 ring-slate-200/60">
                <item.icon size={20} style={{ color: NAVY }} className="mt-0.5 shrink-0" />
                <span className="text-[13px] font-medium text-slate-600">{item.text}</span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
