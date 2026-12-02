import React, { useContext } from "react";
import { Link } from "react-router-dom";
import { Target, Eye, HeartHandshake, Award, ArrowRight } from "lucide-react";
import { AppContext } from "../../context/AppContext";

const VALUES = [
  { icon: Target, title: "Our Mission", text: "To deliver every parcel safely, on time, and with complete transparency — empowering businesses of every size to reach customers across Pakistan." },
  { icon: Eye, title: "Our Vision", text: "To be the most trusted courier & logistics partner in Pakistan — the first choice for e-commerce, retail, and enterprise shipping." },
  { icon: HeartHandshake, title: "Our Promise", text: "Honest pricing, careful handling, live tracking, and a support team that actually answers — on every single shipment." },
];

const MILESTONES = [
  { year: "2019", text: "Flax Couriers founded with a small fleet serving Karachi." },
  { year: "2021", text: "Expanded to 15 cities with COD collection services." },
  { year: "2023", text: "Launched the shipper portal with live tracking & settlements." },
  { year: "2025", text: "Coverage across 50+ cities with API integration for enterprises." },
];

export default function AboutPage() {
  const { settings } = useContext(AppContext) || {};
  const NAVY = settings?.primaryColor || "#0A2342";
  const YELLOW = settings?.accentColor || "#F4C430";
  const companyName = settings?.companyName || "Flax Couriers";

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden py-20 text-white" style={{ background: `linear-gradient(135deg, ${NAVY} 0%, #123566 60%, #081b36 100%)` }}>
        <div className="pointer-events-none absolute inset-0 opacity-25" style={{ backgroundImage: "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.25) 1px, transparent 0)", backgroundSize: "26px 26px" }} />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <span className="text-[11px] font-bold uppercase tracking-[0.25em]" style={{ color: YELLOW }}>About Us</span>
          <h1 className="mt-4 max-w-3xl font-display text-4xl font-extrabold leading-tight sm:text-5xl">
            Moving Pakistan's parcels, <span style={{ color: YELLOW }}>one scan at a time</span>
          </h1>
          <p className="mt-5 max-w-2xl text-[15px] leading-relaxed text-white/65">
            {companyName} is a courier &amp; logistics company built on technology — real-time tracking,
            automated settlements, and a nationwide rider network that keeps your deliveries moving.
          </p>
        </div>
      </section>

      {/* Story + values */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-2 lg:items-start">
          <div>
            <h2 className="font-display text-3xl font-extrabold text-[#0A2342]">Our Story</h2>
            <div className="mt-5 space-y-4 text-[14px] leading-relaxed text-slate-600">
              <p>
                {companyName} started with a simple frustration: shippers couldn't see where their
                parcels were, couriers relied on paper registers, and COD money moved without clear
                records. We built the portal first — then the fleet around it.
              </p>
              <p>
                Today our operations dashboard powers bookings, pickup sheets, delivery sheets,
                return management, invoicing and settlements for hundreds of businesses — while our
                riders deliver with barcode-scanned proof at every step.
              </p>
              <p>
                Every feature in this portal exists because it solved a real problem on the ground:
                missed scans, lost COD, disputed deliveries, and customers asking "where is my parcel?"
              </p>
            </div>
          </div>

          <div className="space-y-4">
            {VALUES.map((v) => (
              <div key={v.title} className="glass flex gap-4 rounded-3xl p-5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white shadow-md" style={{ background: NAVY }}>
                  <v.icon size={20} />
                </span>
                <div>
                  <h3 className="font-display text-[15px] font-bold text-[#0A2342]">{v.title}</h3>
                  <p className="mt-1 text-[13px] leading-relaxed text-slate-500">{v.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Timeline */}
      <section className="py-20" style={{ background: `linear-gradient(180deg, #F1F4F9 0%, #E9EEF6 100%)` }}>
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <span className="inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0A2342]" style={{ background: YELLOW }}>
              <Award size={12} /> Our Journey
            </span>
            <h2 className="mt-4 font-display text-3xl font-extrabold text-[#0A2342]">Milestones</h2>
          </div>
          <div className="mt-12 space-y-0">
            {MILESTONES.map((m, i) => (
              <div key={m.year} className="relative flex gap-5 pb-8 last:pb-0">
                {i < MILESTONES.length - 1 && (
                  <span className="absolute left-[15px] top-9 h-full w-px bg-slate-300" />
                )}
                <span className="z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-display text-[11px] font-extrabold text-[#0A2342] shadow" style={{ background: YELLOW }}>
                  {i + 1}
                </span>
                <div className="glass flex-1 rounded-2xl px-5 py-4">
                  <p className="font-display text-sm font-extrabold" style={{ color: NAVY }}>{m.year}</p>
                  <p className="mt-1 text-[13px] text-slate-600">{m.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-[28px] p-10 text-center text-white sm:p-14" style={{ background: `linear-gradient(135deg, ${NAVY} 0%, #123566 100%)` }}>
          <h2 className="font-display text-3xl font-extrabold">Ready to ship with us?</h2>
          <p className="mx-auto mt-3 max-w-md text-sm text-white/60">Create your shipper account and start booking parcels in minutes.</p>
          <Link
            to="/login"
            className="mt-7 inline-flex items-center gap-2 rounded-2xl px-7 py-3.5 text-sm font-bold shadow-xl transition hover:brightness-105"
            style={{ background: YELLOW, color: NAVY }}
          >
            Get Started <ArrowRight size={15} />
          </Link>
        </div>
      </section>
    </div>
  );
}
