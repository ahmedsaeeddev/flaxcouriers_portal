import React, { useContext } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight, Banknote, BarChart3, Check, Code2, MapPin, Package,
  RotateCcw, ShieldCheck, Truck, Zap,
} from "lucide-react";
import { AppContext } from "../../context/AppContext";
import SeoHead from "../../components/website/SeoHead";
import {
  Eyebrow, PrimaryLink, Reveal, ScrollParallax, StaggerGroup, StaggerItem, TiltCard,
} from "../../components/website/SiteUi";

const SERVICES = [
  {
    icon: Zap,
    title: "Parcel delivery",
    description: "Send customer orders and business parcels. Shipment details and status stay available through your account tools.",
    features: ["Bookings", "Tracking status", "Delivery history"],
  },
  {
    icon: Banknote,
    title: "Cash on delivery",
    description: "Give customers a COD option and manage related collection and settlement records with your shipper account.",
    features: ["COD shipment details", "Account records", "Settlement visibility"],
  },
  {
    icon: RotateCcw,
    title: "Returns & reverse logistics",
    description: "Keep returned shipments organized alongside your outgoing orders, with status history to refer back to.",
    features: ["Return status", "Shipment history", "Return coordination"],
  },
  {
    icon: Truck,
    title: "Cargo & overland",
    description: "For larger or heavier consignments, talk to the team about transport options and handling requirements.",
    features: ["Intercity requests", "Shipment planning", "Service guidance"],
  },
  {
    icon: Code2,
    title: "API & platform options",
    description: "Discuss connecting shipping workflows to your store or business systems with the team.",
    features: ["Integration discussion", "Booking workflows", "Technical assistance"],
  },
  {
    icon: BarChart3,
    title: "Reports & shipment records",
    description: "Use portal records to review shipment details, account activity, and relevant COD information.",
    features: ["Shipment lists", "Account reports", "COD records"],
  },
];

const CITIES = ["Karachi", "Lahore", "Islamabad", "Faisalabad", "Rawalpindi", "Multan", "Peshawar", "Quetta", "Sialkot", "Gujranwala", "Hyderabad", "Sukkur"];

function getRateRows(rates) {
  const rows = [
    ["Express Overnight — Karachi", rates.expressOvernightKarachi, "currency"],
    ["Express Overnight — Outstation", rates.expressOvernightOutCity, "currency"],
    ["Express Detain — Karachi", rates.expressDetainKarachi, "currency"],
    ["Express Detain — Outstation", rates.expressDetainOutCity, "currency"],
    ["Logistics Overland — Karachi", rates.logisticsOverlandKarachi, "currency"],
    ["Logistics Overland — Outstation", rates.logisticsOverlandOutCity, "currency"],
    ["Weight surcharge (per kg)", rates.weightPerKgSurcharge, "currency"],
  ].filter(([, value]) => value != null && value !== "");

  if (rates.codFeePercent != null && rates.codFeePercent !== "") {
    rows.push(["COD fee", `${rates.codFeePercent}% (minimum Rs ${rates.codFeeMin || 0})`, "text"]);
  }
  return rows;
}

function RouteSketch({ reduceMotion }) {
  return (
    <div className="relative overflow-hidden rounded-[1.75rem] bg-[#102642] p-5 text-white sm:p-7">
      <div className="absolute -right-20 -top-20 h-56 w-56 rounded-full bg-amber-300/10 blur-3xl" />
      <p className="relative text-[10px] font-bold uppercase tracking-[0.18em] text-amber-300">Planning a delivery</p>
      <h2 className="relative mt-3 max-w-sm font-display text-2xl font-bold leading-tight">Start with the route and the parcel.</h2>
      <svg viewBox="0 0 460 185" className="relative mt-5 w-full" aria-label="Illustrative delivery route">
        <motion.path
          d="M25 140 C108 142 86 55 175 66 S273 146 335 101 S385 38 438 40"
          fill="none"
          stroke="rgba(255,255,255,.25)"
          strokeWidth="2"
          strokeDasharray="3 9"
        />
        <motion.path
          d="M25 140 C108 142 86 55 175 66 S273 146 335 101 S385 38 438 40"
          fill="none"
          stroke="#F4C430"
          strokeWidth="3"
          strokeLinecap="round"
          initial={reduceMotion ? false : { pathLength: 0 }}
          whileInView={{ pathLength: 1 }}
          viewport={{ once: true }}
          transition={reduceMotion ? { duration: 0 } : { duration: 1.4, ease: "easeInOut" }}
        />
        <circle cx="25" cy="140" r="7" fill="#F4C430" />
        <motion.circle
          cx="438"
          cy="40"
          r="7"
          fill="white"
          animate={reduceMotion ? undefined : { r: [6, 9, 6] }}
          transition={{ duration: 2, repeat: Infinity }}
        />
        <text x="17" y="169" fill="rgba(255,255,255,.68)" fontSize="11">Pickup</text>
        <text x="403" y="22" fill="rgba(255,255,255,.68)" fontSize="11">Delivery</text>
      </svg>
      <p className="relative mt-1 text-[10px] uppercase tracking-[0.12em] text-white/40">Illustrative route only</p>
    </div>
  );
}

export default function ServicesPage() {
  const { settings } = useContext(AppContext) || {};
  const reduceMotion = useReducedMotion();
  const rates = settings?.rates || {};
  const rateRows = getRateRows(rates);

  return (
    <div className="overflow-hidden">
      <SeoHead
        title="Courier, COD & Logistics Services"
        description="Explore Flax Couriers' parcel delivery, cash-on-delivery, returns, cargo, integration, and shipment reporting services for businesses in Pakistan."
      />

      <section className="bg-[#f3f0e9]">
        <div className="mx-auto grid max-w-7xl items-end gap-8 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[1fr_auto] lg:px-8 lg:py-24">
          <Reveal>
            <Eyebrow>Services</Eyebrow>
            <h1 className="mt-5 max-w-4xl font-display text-4xl font-bold leading-[1.05] tracking-[-0.04em] text-[#102642] sm:text-5xl lg:text-6xl">
              Parcels, COD, returns.<br /><span className="text-[#bc8500]">The parts of shipping, covered.</span>
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-7 text-slate-600">
              A set of courier services and account tools for businesses sending orders to customers. Tell us what you ship and we’ll help confirm what fits.
            </p>
          </Reveal>
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, x: 20, rotate: 6 }}
            whileInView={{ opacity: 1, x: 0, rotate: 0 }}
            viewport={{ once: true }}
            transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 80, damping: 16 }}
            className="hidden h-24 w-24 place-items-center rounded-full border border-[#102642]/15 text-[#102642] lg:grid"
          >
            <motion.div animate={reduceMotion ? undefined : { rotate: 360 }} transition={{ duration: 28, repeat: Infinity, ease: "linear" }}>
              <Package size={31} strokeWidth={1.3} />
            </motion.div>
          </motion.div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <div className="grid gap-12 lg:grid-cols-[1.25fr_0.75fr]">
          <div>
            <Reveal>
              <Eyebrow>Choose what you need</Eyebrow>
              <h2 className="mt-4 max-w-xl font-display text-3xl font-bold leading-tight tracking-tight text-[#102642] sm:text-4xl">Every shipment has its own requirements.</h2>
              <p className="mt-4 max-w-xl text-sm leading-6 text-slate-600">Availability and terms depend on the route and account. These are the services you can ask our team about.</p>
            </Reveal>
            <StaggerGroup className="mt-8 divide-y divide-[#102642]/10 border-y border-[#102642]/10">
              {SERVICES.map(({ icon: Icon, title, description, features }, index) => (
                <StaggerItem key={title}>
                  <article className="group py-6">
                    <div className="flex items-start gap-4 sm:gap-6">
                      <span className="mt-1 grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#f3f0e9] text-[#102642] transition group-hover:bg-amber-300"><Icon size={18} /></span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                          <h3 className="font-display text-lg font-bold text-[#102642]">{title}</h3>
                          <span className="font-mono text-[10px] text-slate-400">0{index + 1}</span>
                        </div>
                        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">{description}</p>
                        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
                          {features.map((feature) => <span key={feature} className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500"><Check size={12} className="text-amber-700" />{feature}</span>)}
                        </div>
                      </div>
                    </div>
                  </article>
                </StaggerItem>
              ))}
            </StaggerGroup>
          </div>

          <div className="space-y-5 lg:pt-28">
            <ScrollParallax distance={16}>
              <Reveal>
                <TiltCard maxTilt={2.5}>
                  <RouteSketch reduceMotion={reduceMotion} />
                </TiltCard>
              </Reveal>
            </ScrollParallax>
            <Reveal delay={0.1}>
              <div className="border-l-2 border-amber-400 pl-5">
                <h3 className="font-display text-base font-bold text-[#102642]">Not sure what to ask for?</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">Send your pickup and delivery locations, parcel size, and timing requirements. We’ll help you check the available options.</p>
                <Link to="/contact" className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-[#102642] hover:text-amber-700">Ask about a route <ArrowRight size={14} /></Link>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {rateRows.length > 0 && (
        <section className="bg-[#f3f0e9]">
          <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[0.7fr_1.3fr] lg:px-8 lg:py-20">
            <Reveal>
              <Eyebrow>Pricing information</Eyebrow>
              <h2 className="mt-4 font-display text-3xl font-bold leading-tight text-[#102642]">Rates to start the conversation.</h2>
              <p className="mt-4 text-sm leading-6 text-slate-600">Confirm current pricing, surcharges, and service availability with our team before booking.</p>
              <Link to="/contact" className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-[#102642] hover:text-amber-700">Request a quote <ArrowRight size={14} /></Link>
            </Reveal>
            <Reveal delay={0.1}>
              <div className="border-y border-[#102642]/15">
                {rateRows.map(([label, value, format], index) => (
                  <motion.div
                    key={label}
                    initial={reduceMotion ? false : { opacity: 0, x: 16 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: reduceMotion ? 0 : index * 0.06, type: "spring", stiffness: 90, damping: 18 }}
                    className="flex flex-wrap items-center justify-between gap-3 border-b border-[#102642]/10 py-4 text-sm last:border-0"
                  >
                    <span className="text-slate-600">{label}</span>
                    <span className="font-bold tabular-nums text-[#102642]">{format === "currency" ? `Rs ${Number(value).toLocaleString()}` : value}</span>
                  </motion.div>
                ))}
              </div>
            </Reveal>
          </div>
        </section>
      )}

      <section className="mx-auto grid max-w-7xl gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[1fr_0.8fr] lg:items-center lg:px-8 lg:py-24">
        <Reveal>
          <Eyebrow>Coverage</Eyebrow>
          <h2 className="mt-4 max-w-xl font-display text-3xl font-bold leading-tight tracking-tight text-[#102642] sm:text-4xl">Check your route before you book.</h2>
          <p className="mt-4 max-w-xl text-sm leading-6 text-slate-600">Delivery availability and timing can vary by origin, destination, parcel type, and service. Ask us to confirm the latest options for your area.</p>
        </Reveal>
        <StaggerGroup className="flex flex-wrap gap-2">
          {CITIES.map((city) => (
            <StaggerItem key={city}>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#102642]/15 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600">
                <MapPin size={12} className="text-amber-700" />{city}
              </span>
            </StaggerItem>
          ))}
        </StaggerGroup>
      </section>

      <section className="bg-[#102642] text-white">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-7 px-4 py-14 sm:px-6 md:flex-row md:items-center lg:px-8">
          <div><p className="text-[11px] font-bold uppercase tracking-[0.16em] text-amber-300">Need a specific option?</p><h2 className="mt-3 font-display text-2xl font-bold sm:text-3xl">Tell us about the shipment.</h2></div>
          <PrimaryLink to="/contact">Get in touch <ArrowRight size={16} /></PrimaryLink>
        </div>
      </section>
    </div>
  );
}
