import React, { useContext, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowDownRight, ArrowRight, Banknote, Check, ChevronDown, Code2,
  MapPin, Package, PackageSearch, RotateCcw, Truck, Zap,
} from "lucide-react";
import { AppContext } from "../../context/AppContext";
import SeoHead from "../../components/website/SeoHead";
import {
  Eyebrow, fieldFocusMotion, Float, PrimaryLink, Reveal, ScrollParallax, StaggerGroup, StaggerItem, TiltCard,
} from "../../components/website/SiteUi";

const SERVICES = [
  { icon: Zap, number: "01", title: "Parcel delivery", copy: "Send orders to your customers with shipment status you can follow." },
  { icon: Banknote, number: "02", title: "Cash on delivery", copy: "Offer COD and keep related collection and settlement records together." },
  { icon: RotateCcw, number: "03", title: "Returns", copy: "Keep returns and return-to-origin shipments in view alongside outgoing orders." },
  { icon: Code2, number: "04", title: "Shipping tools", copy: "Use the shipper portal to manage bookings, shipment details, and account records." },
];

const STEPS = [
  { title: "Tell us about your business", copy: "Send an account request with your contact details and shipping needs." },
  { title: "Prepare the shipment", copy: "Add parcel and recipient details through your shipper account." },
  { title: "Follow it through", copy: "Check shipment status and history as it moves through delivery." },
];

const FAQS = [
  {
    question: "How do I open a shipper account?",
    answer: "Send the account request form with your business and contact details. Our team will follow up about access and available services.",
  },
  {
    question: "Can I send parcels with COD?",
    answer: "COD is available for shipper accounts. Contact us to confirm the service terms and settlement details for your account.",
  },
  {
    question: "How do I check a delivery?",
    answer: "Use the tracking page with the number provided by your shipper. If you need help with an order, contact the shipper or our team.",
  },
];

const heroVariants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.13, delayChildren: 0.08 } },
};

const heroItem = {
  hidden: { opacity: 0, y: 22 },
  visible: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 75, damping: 17 } },
};

const titleLine = {
  hidden: { y: "110%" },
  visible: { y: 0, transition: { type: "spring", stiffness: 65, damping: 16, mass: 0.8 } },
};

function RouteArtwork() {
  const reduceMotion = useReducedMotion();
  const motionProps = reduceMotion
    ? {}
    : { initial: { pathLength: 0 }, animate: { pathLength: 1 }, transition: { duration: 1.6, ease: "easeInOut", delay: 0.35 } };

  return (
    <motion.div
      className="relative overflow-hidden rounded-[2rem] bg-[#102642] p-5 text-white shadow-[0_35px_80px_-35px_rgba(16,38,66,.65)] sm:p-7"
      initial={reduceMotion ? false : { opacity: 0, scale: 0.96, rotate: 1.5 }}
      animate={{ opacity: 1, scale: 1, rotate: 0 }}
      transition={{ duration: reduceMotion ? 0 : 0.7, type: "spring", stiffness: 75, damping: 18 }}
    >
      <div className="absolute -right-20 -top-20 h-56 w-56 rounded-full bg-amber-300/10 blur-3xl" />
      <div className="relative flex items-start justify-between gap-5">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-300">A route, at a glance</p>
          <h2 className="mt-2 font-display text-xl font-bold sm:text-2xl">From pickup to doorstep</h2>
        </div>
        <Float distance={4} duration={3.8}>
          <motion.span
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-amber-300 text-[#102642]"
            animate={reduceMotion ? undefined : { rotate: [0, -8, 8, 0] }}
            transition={{ duration: 4, repeat: Infinity, repeatDelay: 1.5 }}
          >
            <Package size={20} />
          </motion.span>
        </Float>
      </div>

      <div className="relative mt-5 overflow-hidden rounded-2xl border border-white/10 bg-[#183451]">
        <svg viewBox="0 0 540 310" role="img" aria-label="Illustrative parcel route from Karachi to Lahore" className="block h-auto w-full">
          <defs>
            <pattern id="route-grid" width="28" height="28" patternUnits="userSpaceOnUse">
              <path d="M 28 0 L 0 0 0 28" fill="none" stroke="rgba(255,255,255,.07)" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="540" height="310" fill="url(#route-grid)" />
          <path d="M45 255 C110 212 112 158 183 156 S265 217 321 177 S388 92 487 56" fill="none" stroke="rgba(255,255,255,.24)" strokeWidth="3" strokeDasharray="3 11" strokeLinecap="round" />
          <motion.path
            d="M45 255 C110 212 112 158 183 156 S265 217 321 177 S388 92 487 56"
            fill="none"
            stroke="#F4C430"
            strokeWidth="3"
            strokeLinecap="round"
            {...motionProps}
          />
          <circle cx="45" cy="255" r="8" fill="#F4C430" />
          <motion.circle
            cx="487"
            cy="56"
            r="8"
            fill="#fff"
            animate={reduceMotion ? undefined : { r: [7, 11, 7], opacity: [1, 0.7, 1] }}
            transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
          />
          <motion.circle
            cx="45"
            cy="255"
            r="5"
            fill="#F4C430"
            stroke="#102642"
            strokeWidth="2"
            animate={reduceMotion ? undefined : {
              cx: [45, 183, 321, 487],
              cy: [255, 156, 177, 56],
            }}
            transition={reduceMotion ? undefined : {
              duration: 8,
              repeat: Infinity,
              repeatDelay: 1.2,
              ease: "easeInOut",
              times: [0, 0.34, 0.68, 1],
            }}
          />
          <text x="34" y="286" fill="rgba(255,255,255,.82)" fontSize="13" fontFamily="sans-serif">Karachi</text>
          <text x="446" y="35" fill="rgba(255,255,255,.82)" fontSize="13" fontFamily="sans-serif">Lahore</text>
        </svg>
        <span className="absolute bottom-3 right-3 rounded-full bg-black/20 px-2.5 py-1 text-[9px] uppercase tracking-[0.12em] text-white/55">Illustrative route</span>
      </div>

      <div className="relative mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
        <span className="inline-flex items-center gap-2 text-xs text-white/70"><MapPin size={14} className="text-amber-300" /> Pickup, transit, delivery</span>
        <Link to="/tracking" className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300 transition hover:text-white">Track a parcel <ArrowRight size={13} /></Link>
      </div>
    </motion.div>
  );
}

function Question({ question, answer }) {
  const [open, setOpen] = useState(false);
  const reduceMotion = useReducedMotion();

  return (
    <div className="border-b border-[#102642]/15">
      <button
        type="button"
        className="flex w-full items-center justify-between gap-4 py-5 text-left text-sm font-bold text-[#102642] sm:text-base"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        {question}
        <motion.span animate={{ rotate: open ? 180 : 0 }} transition={{ duration: reduceMotion ? 0 : 0.22 }}><ChevronDown size={18} /></motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={reduceMotion ? false : { height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={reduceMotion ? undefined : { height: 0, opacity: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.24 }}
            className="overflow-hidden"
          >
            <p className="max-w-2xl pb-5 pr-8 text-sm leading-6 text-slate-600">{answer}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function HomePage() {
  const { settings } = useContext(AppContext) || {};
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const [trackQuery, setTrackQuery] = useState("");
  const companyName = settings?.companyName || "Flax Couriers";

  const handleTrack = (event) => {
    event.preventDefault();
    const query = trackQuery.trim();
    navigate(query ? `/tracking?cn=${encodeURIComponent(query)}` : "/tracking");
  };

  return (
    <div className="overflow-hidden">
      <SeoHead
        title="Courier & Logistics Services in Pakistan"
        description="Flax Couriers helps businesses ship parcels, manage cash on delivery, handle returns, and follow shipment updates across Pakistan."
      />

      <section className="relative bg-[#f3f0e9]">
        <div className="pointer-events-none absolute -right-32 top-[-7rem] h-[33rem] w-[33rem] rounded-full border border-[#102642]/[0.06]" />
        <div className="pointer-events-none absolute -right-12 top-[-3rem] h-[25rem] w-[25rem] rounded-full border border-[#102642]/[0.06]" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[1fr_0.92fr] lg:px-8 lg:py-24">
          <motion.div initial={reduceMotion ? false : "hidden"} animate="visible" variants={heroVariants} className="max-w-2xl">
            <motion.div variants={reduceMotion ? undefined : heroItem}>
              <Eyebrow>Flax Couriers · Pakistan</Eyebrow>
            </motion.div>
            <motion.h1 variants={reduceMotion ? undefined : heroItem} className="mt-5 font-display text-[2.65rem] font-bold leading-[1.05] tracking-[-0.045em] text-[#102642] sm:text-6xl lg:text-[4.25rem]">
              <span className="block overflow-hidden pb-1"><motion.span variants={reduceMotion ? undefined : titleLine} className="block">Orders leave your shop.</motion.span></span>
              <span className="block overflow-hidden pb-1 text-[#bc8500]"><motion.span variants={reduceMotion ? undefined : titleLine} className="block">We take it from here.</motion.span></span>
            </motion.h1>
            <motion.p variants={reduceMotion ? undefined : heroItem} className="mt-6 max-w-xl text-base leading-7 text-slate-600 sm:text-lg">
              {companyName} handles parcel delivery, COD and returns for businesses shipping to customers across Pakistan.
            </motion.p>
            <motion.div variants={reduceMotion ? undefined : heroItem} className="mt-8 flex flex-wrap gap-3">
              <PrimaryLink to="/signup">Open a shipper account <ArrowRight size={16} /></PrimaryLink>
              <Link to="/services" className="inline-flex items-center gap-2 rounded-xl border border-[#102642]/20 px-5 py-3 text-sm font-bold text-[#102642] transition hover:border-[#102642]/50 hover:bg-white/50">
                See what we deliver <ArrowDownRight size={16} />
              </Link>
            </motion.div>
            <motion.form variants={reduceMotion ? undefined : heroItem} onSubmit={handleTrack} className="mt-9 flex max-w-lg items-center gap-2 rounded-full border border-[#102642]/15 bg-white p-1.5 pl-4 shadow-sm focus-within:border-[#102642]/40">
              <PackageSearch size={18} className="shrink-0 text-[#102642]/50" />
              <label htmlFor="homepage-tracking" className="sr-only">Tracking number</label>
              <motion.input
                id="homepage-tracking"
                value={trackQuery}
                onChange={(event) => setTrackQuery(event.target.value)}
                placeholder="Track a parcel"
                whileFocus={reduceMotion ? undefined : fieldFocusMotion}
                className="min-w-0 flex-1 bg-transparent py-2 text-sm text-[#102642] outline-none placeholder:text-slate-400"
              />
              <motion.button
                type="submit"
                whileHover={reduceMotion ? undefined : { scale: 1.04 }}
                whileTap={reduceMotion ? undefined : { scale: 0.96 }}
                className="rounded-full bg-[#102642] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#23466b]"
              >
                Track
              </motion.button>
            </motion.form>
          </motion.div>

          <ScrollParallax distance={18}>
            <TiltCard className="mx-auto w-full max-w-[510px]" maxTilt={3.5}>
              <RouteArtwork />
            </TiltCard>
          </ScrollParallax>
        </div>
      </section>

      <div className="bg-[#102642] text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-8 gap-y-3 px-4 py-4 text-[11px] font-semibold uppercase tracking-[0.14em] sm:px-6 lg:justify-between lg:px-8">
          {["Parcel delivery", "Cash on delivery", "Returns", "Shipment tracking"].map((item, index) => (
            <motion.span
              key={item}
              initial={reduceMotion ? false : { opacity: 0, y: 8 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: reduceMotion ? 0 : index * 0.08 }}
              className="inline-flex items-center gap-2"
            >
              <span className="h-1 w-1 rounded-full bg-amber-300" />{item}
            </motion.span>
          ))}
        </div>
      </div>

      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
        <div className="grid gap-12 lg:grid-cols-[0.7fr_1.3fr]">
          <Reveal>
            <Eyebrow>What we do</Eyebrow>
            <h2 className="mt-4 font-display text-3xl font-bold leading-tight tracking-tight text-[#102642] sm:text-4xl">The parcel is only one part of the job.</h2>
            <p className="mt-4 max-w-md text-sm leading-6 text-slate-600">Booking, delivery updates, COD and returns all need to work together. We help keep those moving parts in one shipping workflow.</p>
            <Link to="/services" className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-[#102642] hover:text-amber-700">Explore services <ArrowRight size={15} /></Link>
          </Reveal>

          <StaggerGroup className="divide-y divide-[#102642]/10 border-y border-[#102642]/10">
            {SERVICES.map(({ icon: Icon, number, title, copy }) => (
              <StaggerItem key={number}>
                <Link to="/services" className="group flex items-center gap-4 py-5 sm:gap-6 sm:py-6">
                  <span className="w-8 shrink-0 font-mono text-xs text-slate-400">{number}</span>
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#f3f0e9] text-[#102642] transition group-hover:bg-amber-300"><Icon size={18} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-base font-bold text-[#102642]">{title}</span>
                    <span className="mt-1 block text-sm leading-5 text-slate-600">{copy}</span>
                  </span>
                  <motion.span className="shrink-0 text-slate-400 group-hover:text-[#102642]" whileHover={reduceMotion ? undefined : { x: 4 }}><ArrowRight size={18} /></motion.span>
                </Link>
              </StaggerItem>
            ))}
          </StaggerGroup>
        </div>
      </section>

      <section className="bg-[#f3f0e9]">
        <div className="mx-auto grid max-w-7xl gap-12 px-4 py-20 sm:px-6 lg:grid-cols-[0.8fr_1.2fr] lg:items-start lg:px-8 lg:py-24">
          <Reveal>
            <Eyebrow>How it works</Eyebrow>
            <h2 className="mt-4 font-display text-3xl font-bold leading-tight tracking-tight text-[#102642] sm:text-4xl">A straightforward start.</h2>
            <p className="mt-4 max-w-md text-sm leading-6 text-slate-600">Start with a conversation about your business and the kinds of parcels you send.</p>
            <PrimaryLink to="/signup" className="mt-6">Request an account <ArrowRight size={16} /></PrimaryLink>
          </Reveal>
          <StaggerGroup className="relative grid gap-0 sm:grid-cols-3">
            <motion.span
              aria-hidden="true"
              initial={reduceMotion ? false : { scaleX: 0 }}
              whileInView={{ scaleX: 1 }}
              viewport={{ once: true }}
              transition={reduceMotion ? { duration: 0 } : { duration: 1.1, ease: "easeInOut", delay: 0.2 }}
              className="absolute left-0 right-0 top-0 hidden h-px origin-left bg-amber-500 sm:block"
            />
            {STEPS.map((item, index) => (
              <StaggerItem key={item.title}>
                <article className={`relative h-full border-t border-[#102642]/20 py-5 sm:border-l sm:border-t-0 sm:px-5 sm:py-0 ${index === 0 ? "sm:border-l-0 sm:pl-0" : ""}`}>
                  <motion.span
                    className="font-mono text-xs font-semibold text-amber-700"
                    initial={reduceMotion ? false : { opacity: 0, x: -8 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: reduceMotion ? 0 : index * 0.14 }}
                  >
                    0{index + 1}
                  </motion.span>
                  <h3 className="mt-4 font-display text-lg font-bold text-[#102642]">{item.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600">{item.copy}</p>
                </article>
              </StaggerItem>
            ))}
          </StaggerGroup>
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-12 px-4 py-20 sm:px-6 lg:grid-cols-[1fr_0.85fr] lg:px-8 lg:py-28">
        <Reveal>
          <Eyebrow>Questions we hear</Eyebrow>
          <h2 className="mt-4 font-display text-3xl font-bold leading-tight tracking-tight text-[#102642] sm:text-4xl">Before you send your first parcel.</h2>
          <p className="mt-4 max-w-lg text-sm leading-6 text-slate-600">If your question is about a specific route or account, get in touch and we’ll help you check.</p>
          <Link to="/contact" className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-[#102642] hover:text-amber-700">Ask us directly <ArrowRight size={15} /></Link>
        </Reveal>
        <div>
          {FAQS.map((item) => <Question key={item.question} {...item} />)}
        </div>
      </section>

      <section className="bg-[#102642] text-white">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-8 px-4 py-14 sm:px-6 sm:py-16 md:flex-row md:items-center lg:px-8">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.17em] text-amber-300">Start a conversation</p>
            <h2 className="mt-3 max-w-2xl font-display text-3xl font-bold leading-tight sm:text-4xl">Tell us what you ship and where it needs to go.</h2>
          </div>
          <PrimaryLink to="/contact" className="shrink-0">Talk to Flax Couriers <ArrowRight size={16} /></PrimaryLink>
        </div>
      </section>
    </div>
  );
}
