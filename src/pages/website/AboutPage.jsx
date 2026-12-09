import React, { useContext } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Eye, Handshake, PackageCheck, ShieldCheck } from "lucide-react";
import { AppContext } from "../../context/AppContext";
import SeoHead from "../../components/website/SeoHead";
import { Eyebrow, PrimaryLink, Reveal, ScrollParallax, StaggerGroup, StaggerItem, TiltCard } from "../../components/website/SiteUi";

const PRINCIPLES = [
  {
    number: "01",
    icon: PackageCheck,
    title: "Keep the details straight",
    copy: "Good delivery starts with correct parcel, sender, and recipient information.",
  },
  {
    number: "02",
    icon: Eye,
    title: "Make the status visible",
    copy: "Shippers need a clear record of what has happened and what comes next.",
  },
  {
    number: "03",
    icon: Handshake,
    title: "Stay useful to the people shipping",
    copy: "Services and account tools should support the day-to-day work behind every order.",
  },
];

export default function AboutPage() {
  const { settings } = useContext(AppContext) || {};
  const reduceMotion = useReducedMotion();
  const companyName = settings?.companyName || "Flax Couriers";

  return (
    <div className="overflow-hidden">
      <SeoHead
        title="About Flax Couriers"
        description="Learn about Flax Couriers' practical approach to parcel delivery, shipment visibility, COD support, and working with businesses across Pakistan."
      />

      <section className="relative bg-[#f3f0e9]">
        <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[1.05fr_0.95fr] lg:px-8 lg:py-24">
          <Reveal>
            <Eyebrow>About {companyName}</Eyebrow>
            <h1 className="mt-5 max-w-3xl font-display text-4xl font-bold leading-[1.06] tracking-[-0.04em] text-[#102642] sm:text-5xl lg:text-6xl">
              A parcel changes hands. <span className="text-[#bc8500]">It shouldn’t lose its story.</span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-slate-600">
              We help businesses move orders and keep a useful record of each shipment—from booking and COD to delivery updates and returns.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <PrimaryLink to="/services">See how we can help <ArrowRight size={16} /></PrimaryLink>
              <Link to="/contact" className="text-sm font-bold text-[#102642] underline decoration-[#bc8500]/60 underline-offset-4 hover:decoration-[#102642]">Talk to the team</Link>
            </div>
          </Reveal>

          <ScrollParallax distance={16}>
            <TiltCard className="relative mx-auto w-full max-w-[500px]" maxTilt={3}>
              <motion.div
                initial={reduceMotion ? false : { opacity: 0, scale: 0.94, rotate: 2 }}
                whileInView={{ opacity: 1, scale: 1, rotate: 0 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 65, damping: 17 }}
              >
              <div className="absolute -left-8 top-12 h-56 w-56 rounded-full border border-[#102642]/10" />
              <div className="absolute -left-1 top-[5.8rem] h-40 w-40 rounded-full border border-[#102642]/10" />
              <div className="relative rounded-[2rem] bg-[#102642] p-7 text-white sm:p-9">
              <div className="flex items-start justify-between gap-5">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-300">A better handoff</p>
                  <h2 className="mt-3 max-w-xs font-display text-2xl font-bold leading-tight">From sender to doorstep, keep the thread connected.</h2>
                </div>
                <motion.span
                  className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-amber-300 text-[#102642]"
                  animate={reduceMotion ? undefined : { rotate: [0, 7, -7, 0] }}
                  transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
                >
                  <PackageCheck size={21} />
                </motion.span>
              </div>
              <svg viewBox="0 0 420 150" className="mt-7 w-full" aria-label="A parcel route joining sender and receiver">
                <motion.path
                  d="M22 104 C92 104 82 43 154 43 S230 112 291 86 S339 35 398 35"
                  fill="none"
                  stroke="rgba(255,255,255,.25)"
                  strokeWidth="2"
                  strokeDasharray="3 8"
                  initial={reduceMotion ? false : { pathLength: 0 }}
                  whileInView={{ pathLength: 1 }}
                  viewport={{ once: true }}
                  transition={reduceMotion ? { duration: 0 } : { duration: 1.5, ease: "easeInOut", delay: 0.25 }}
                />
                <motion.path
                  d="M22 104 C92 104 82 43 154 43 S230 112 291 86 S339 35 398 35"
                  fill="none"
                  stroke="#F4C430"
                  strokeWidth="3"
                  strokeLinecap="round"
                  initial={reduceMotion ? false : { pathLength: 0 }}
                  whileInView={{ pathLength: 1 }}
                  viewport={{ once: true }}
                  transition={reduceMotion ? { duration: 0 } : { duration: 1.5, ease: "easeInOut", delay: 0.25 }}
                />
                <circle cx="22" cy="104" r="7" fill="#F4C430" />
                <motion.circle
                  cx="398" cy="35" r="7" fill="#fff"
                  animate={reduceMotion ? undefined : { r: [6, 9, 6] }}
                  transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                />
                <text x="15" y="136" fill="rgba(255,255,255,.65)" fontSize="11">Sender</text>
                <text x="365" y="18" fill="rgba(255,255,255,.65)" fontSize="11">Receiver</text>
              </svg>
              <p className="mt-3 border-t border-white/10 pt-4 text-xs leading-5 text-white/55">A simple idea behind our delivery services and shipper tools.</p>
              </div>
              </motion.div>
            </TiltCard>
          </ScrollParallax>
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[0.75fr_1.25fr] lg:px-8 lg:py-28">
        <Reveal>
          <Eyebrow>Why we do it this way</Eyebrow>
          <h2 className="mt-4 font-display text-3xl font-bold leading-tight tracking-tight text-[#102642] sm:text-4xl">Shipping takes coordination, not slogans.</h2>
        </Reveal>
        <Reveal delay={0.1}>
          <div className="space-y-5 border-l-2 border-amber-400 pl-6 text-[15px] leading-7 text-slate-600 sm:pl-8">
            <p>Behind every parcel is a business keeping a promise to its customer. A pickup has to be arranged, details need to be right, and someone needs to know where the parcel is.</p>
            <p>{companyName} brings delivery services and shipper account tools together so businesses can manage bookings, shipment status, COD records, and returns with fewer loose ends.</p>
            <p>We keep our focus on the practical parts: careful handling, useful updates, and support when a shipment needs attention.</p>
          </div>
        </Reveal>
      </section>

      <section className="bg-white">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
          <Reveal>
            <Eyebrow>What matters on the road</Eyebrow>
            <h2 className="mt-4 max-w-xl font-display text-3xl font-bold leading-tight tracking-tight text-[#102642] sm:text-4xl">Small details. Better deliveries.</h2>
          </Reveal>
          <StaggerGroup className="mt-10 grid border-y border-[#102642]/10 md:grid-cols-3">
            {PRINCIPLES.map(({ number, icon: Icon, title, copy }, index) => (
              <StaggerItem key={number} className={`border-b border-[#102642]/10 py-6 md:border-b-0 md:px-6 md:py-8 ${index ? "md:border-l" : "md:pl-0"} ${index === 2 ? "border-b-0" : ""}`}>
                <span className="flex items-center justify-between">
                  <span className="font-mono text-xs text-amber-700">{number}</span>
                  <motion.span whileHover={reduceMotion ? undefined : { rotate: -8, scale: 1.08 }} className="text-[#102642]"><Icon size={20} /></motion.span>
                </span>
                <h3 className="mt-7 font-display text-lg font-bold text-[#102642]">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{copy}</p>
              </StaggerItem>
            ))}
          </StaggerGroup>
        </div>
      </section>

      <section className="bg-[#102642] text-white">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[1fr_auto] lg:items-center lg:px-8 lg:py-20">
          <Reveal>
            <Eyebrow light>Shipping with Flax Couriers</Eyebrow>
            <h2 className="mt-4 max-w-3xl font-display text-3xl font-bold leading-tight sm:text-4xl">Need a courier partner for your orders?</h2>
            <p className="mt-4 max-w-xl text-sm leading-6 text-white/65">Tell us what you ship and where it goes. We’ll help you check the available services and account requirements.</p>
          </Reveal>
          <motion.div whileHover={reduceMotion ? undefined : { x: 4 }}>
            <PrimaryLink to="/contact">Talk to us <ArrowRight size={16} /></PrimaryLink>
          </motion.div>
        </div>
      </section>
    </div>
  );
}
