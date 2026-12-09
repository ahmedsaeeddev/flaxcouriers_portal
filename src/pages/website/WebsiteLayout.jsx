import React, { useContext, useState } from "react";
import { AnimatePresence, motion, useReducedMotion, useScroll, useSpring } from "framer-motion";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowUpRight, Clock3, Facebook, Instagram, Linkedin, Mail, MapPin, Menu,
  Phone, ShieldCheck, Truck, X,
} from "lucide-react";
import { AppContext } from "../../context/AppContext";
import { BRAND_LOGO_URL, COMPANY_ADDRESS, COMPANY_EMAIL, COMPANY_PHONES } from "../../lib/constants";

const NAV_LINKS = [
  { to: "/", label: "Home" },
  { to: "/about", label: "About" },
  { to: "/services", label: "Services" },
  { to: "/tracking", label: "Track a parcel" },
  { to: "/contact", label: "Contact" },
];
const MotionNavLink = motion(NavLink);

const SOCIAL_LINKS = [
  { Icon: Facebook, href: "https://www.facebook.com/p/Flax-Courier-Service-61575207500027/", label: "Facebook" },
  { Icon: Instagram, href: "https://instagram.com/flaxcouriers", label: "Instagram" },
  { Icon: Linkedin, href: "https://www.linkedin.com/company/flaxcourierservice/", label: "LinkedIn" },
];

export default function WebsiteLayout({ authed = false }) {
  const { settings } = useContext(AppContext) || {};
  const navigate = useNavigate();
  const location = useLocation();
  const reduceMotion = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const scrollProgress = useSpring(scrollYProgress, { stiffness: 140, damping: 30, restDelta: 0.001 });
  const [mobileOpen, setMobileOpen] = useState(false);
  const companyName = settings?.companyName || "Flax Couriers";
  const logoUrl = settings?.logoUrl || BRAND_LOGO_URL;
  const absoluteLogoUrl = /^https?:\/\//i.test(logoUrl)
    ? logoUrl
    : `${window.location.origin}${logoUrl.startsWith("/") ? logoUrl : `/${logoUrl}`}`;
  const schema = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Organization",
    name: companyName,
    url: window.location.origin,
    logo: absoluteLogoUrl,
    email: COMPANY_EMAIL,
    telephone: COMPANY_PHONES,
    sameAs: SOCIAL_LINKS.map((item) => item.href),
  }).replace(/</g, "\\u003c");

  const closeMenu = () => setMobileOpen(false);

  return (
    <div className="public-site flex min-h-screen flex-col bg-[#f7f8fa] text-[#102642]">
      <a href="#main-content" className="site-skip-link">Skip to content</a>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: schema }} />
      <motion.div
        aria-hidden="true"
        className="fixed inset-x-0 top-0 z-[70] h-[3px] origin-left bg-amber-400"
        style={{ scaleX: reduceMotion ? 0 : scrollProgress }}
      />

      <motion.div
        initial={reduceMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: reduceMotion ? 0 : 0.35 }}
        className="bg-[#102642] text-white"
      >
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-2 text-[11px] sm:px-6 lg:px-8">
          <p className="font-medium text-white/75">Courier services for businesses and individuals across Pakistan</p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            {COMPANY_PHONES.slice(0, 1).map((phone) => (
              <a key={phone} className="inline-flex items-center gap-1.5 hover:text-amber-300" href={`tel:${phone.replace(/[^\d+]/g, "")}`}>
                <Phone size={12} /> {phone}
              </a>
            ))}
            <a className="hidden items-center gap-1.5 hover:text-amber-300 sm:inline-flex" href={`mailto:${COMPANY_EMAIL}`}>
              <Mail size={12} /> {COMPANY_EMAIL}
            </a>
          </div>
        </div>
      </motion.div>

      <motion.header
        initial={reduceMotion ? false : { y: -8, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 100, damping: 20 }}
        className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/95 backdrop-blur-xl"
      >
        <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between gap-5 px-4 sm:px-6 lg:px-8">
          <motion.div whileHover={reduceMotion ? undefined : { y: -1 }} whileTap={reduceMotion ? undefined : { scale: 0.98 }} className="shrink-0">
            <Link to="/" onClick={closeMenu} className="group flex items-center gap-3" aria-label={`${companyName} home`}>
            <motion.span whileHover={reduceMotion ? undefined : { rotate: -5 }} className="flex h-11 w-11 items-center justify-center rounded-xl bg-white p-1 shadow-sm ring-1 ring-slate-200">
              <img src={logoUrl} alt="" className="h-full w-full object-contain" />
            </motion.span>
            <span className="leading-tight">
              <span className="block font-display text-sm font-extrabold tracking-tight text-[#102642]">{companyName}</span>
              <span className="mt-1 block text-[9px] font-semibold uppercase tracking-[0.2em] text-slate-500">Courier &amp; Logistics</span>
            </span>
          </Link>
          </motion.div>

          <nav aria-label="Main navigation" className="hidden items-center gap-1 lg:flex">
            {NAV_LINKS.map(({ to, label }) => (
              <MotionNavLink
                key={to}
                to={to}
                end={to === "/"}
                whileHover={reduceMotion ? undefined : { y: -1 }}
                transition={{ type: "spring", stiffness: 320, damping: 22 }}
                className={({ isActive }) => `relative rounded-lg px-3.5 py-2.5 text-[13px] font-semibold transition-colors ${isActive ? "text-[#102642]" : "text-slate-600 hover:text-[#102642]"}`}
              >
                {({ isActive }) => (
                  <>
                    {isActive && <motion.span layoutId="public-nav-active" className="absolute inset-0 rounded-lg bg-amber-100" transition={{ type: "spring", stiffness: 380, damping: 32 }} />}
                    <span className="relative z-10">{label}</span>
                  </>
                )}
              </MotionNavLink>
            ))}
          </nav>

          <div className="hidden items-center gap-2 lg:flex">
            {authed ? (
              <button onClick={() => navigate("/dashboard")} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-[#102642] transition hover:border-slate-300 hover:bg-slate-50">
                <ShieldCheck size={16} /> Dashboard
              </button>
            ) : (
              <>
                <motion.div whileHover={reduceMotion ? undefined : { y: -1 }} whileTap={reduceMotion ? undefined : { scale: 0.97 }}>
                  <Link to="/login" className="rounded-lg px-3 py-2.5 text-sm font-semibold text-slate-600 transition hover:text-[#102642]">Log in</Link>
                </motion.div>
                <motion.div whileHover={reduceMotion ? undefined : { y: -2 }} whileTap={reduceMotion ? undefined : { scale: 0.97 }}>
                  <Link to="/signup" className="inline-flex items-center gap-2 rounded-xl bg-[#102642] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#183b61]">
                  Open an account <ArrowUpRight size={15} />
                  </Link>
                </motion.div>
              </>
            )}
          </div>

          <motion.button
            type="button"
            className="grid h-10 w-10 place-items-center rounded-xl border border-slate-200 text-[#102642] lg:hidden"
            onClick={() => setMobileOpen((open) => !open)}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            aria-controls="mobile-site-navigation"
            whileTap={reduceMotion ? undefined : { scale: 0.9 }}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={mobileOpen ? "close" : "menu"}
                initial={reduceMotion ? false : { opacity: 0, rotate: -35, scale: 0.75 }}
                animate={{ opacity: 1, rotate: 0, scale: 1 }}
                exit={reduceMotion ? undefined : { opacity: 0, rotate: 35, scale: 0.75 }}
                transition={{ duration: reduceMotion ? 0 : 0.14 }}
                className="grid place-items-center"
              >
                {mobileOpen ? <X size={20} /> : <Menu size={20} />}
              </motion.span>
            </AnimatePresence>
          </motion.button>
        </div>

        <AnimatePresence initial={false}>
          {mobileOpen && (
            <motion.nav
              id="mobile-site-navigation"
              aria-label="Mobile navigation"
              initial={reduceMotion ? false : { opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={reduceMotion ? undefined : { opacity: 0, height: 0 }}
              transition={{ duration: reduceMotion ? 0 : 0.2 }}
              className="overflow-hidden border-t border-slate-100 bg-white px-4 pb-4 pt-2 lg:hidden"
            >
              {NAV_LINKS.map(({ to, label }, index) => (
                <motion.div
                  key={to}
                  initial={reduceMotion ? false : { opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: reduceMotion ? 0 : 0.18, delay: reduceMotion ? 0 : index * 0.035 }}
                >
                  <NavLink to={to} end={to === "/"} onClick={closeMenu} className={({ isActive }) => `block rounded-lg px-3 py-3 text-sm font-semibold ${isActive ? "bg-amber-50 text-[#102642]" : "text-slate-600 hover:bg-slate-50"}`}>
                    {label}
                  </NavLink>
                </motion.div>
              ))}
              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3">
                {authed ? (
                  <button onClick={() => { closeMenu(); navigate("/dashboard"); }} className="col-span-2 rounded-xl bg-[#102642] px-4 py-3 text-sm font-bold text-white">Go to dashboard</button>
                ) : (
                  <>
                    <Link to="/login" onClick={closeMenu} className="rounded-xl border border-slate-200 px-4 py-3 text-center text-sm font-bold text-[#102642]">Log in</Link>
                    <Link to="/signup" onClick={closeMenu} className="rounded-xl bg-amber-400 px-4 py-3 text-center text-sm font-bold text-[#102642]">Open an account</Link>
                  </>
                )}
              </div>
            </motion.nav>
          )}
        </AnimatePresence>
      </motion.header>

      <AnimatePresence mode="wait" initial={false}>
        <motion.main
          id="main-content"
          key={location.pathname}
          className="flex-1"
          initial={reduceMotion ? false : { opacity: 0, y: 14, filter: "blur(2px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          exit={reduceMotion ? undefined : { opacity: 0, y: -8, filter: "blur(2px)" }}
          transition={reduceMotion
            ? { duration: 0 }
            : {
              y: { type: "spring", stiffness: 95, damping: 20 },
              opacity: { duration: 0.28 },
              filter: { duration: 0.35, ease: "easeOut" },
            }}
        >
          <Outlet />
        </motion.main>
      </AnimatePresence>

      <footer className="bg-[#0b1c31] text-white">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:grid-cols-2 sm:px-6 lg:grid-cols-[1.25fr_0.8fr_1fr_1.2fr] lg:px-8">
          <motion.div initial={reduceMotion ? false : { opacity: 0, y: 18 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.2 }} transition={{ delay: reduceMotion ? 0 : 0.04, duration: reduceMotion ? 0 : 0.45 }}>
            <Link to="/" className="inline-flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white p-1">
                <img src={logoUrl} alt="" className="h-full w-full object-contain" />
              </span>
              <span className="font-display text-sm font-extrabold">{companyName}</span>
            </Link>
            <p className="mt-5 max-w-xs text-sm leading-6 text-white/60">
              Parcel delivery and logistics support for businesses shipping to customers across Pakistan.
            </p>
            <div className="mt-5 flex gap-2">
              {SOCIAL_LINKS.map(({ Icon, href, label }) => (
                <a key={label} href={href} target="_blank" rel="noopener noreferrer" aria-label={label} className="grid h-9 w-9 place-items-center rounded-lg border border-white/15 text-white/70 transition hover:border-amber-300 hover:text-amber-300">
                  <Icon size={16} />
                </a>
              ))}
            </div>
          </motion.div>

          <motion.div initial={reduceMotion ? false : { opacity: 0, y: 18 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.2 }} transition={{ delay: reduceMotion ? 0 : 0.1, duration: reduceMotion ? 0 : 0.45 }}>
            <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-amber-300">Explore</h2>
            <ul className="mt-4 space-y-3 text-sm text-white/65">
              {NAV_LINKS.map((link) => <li key={link.to}><Link className="transition hover:text-white" to={link.to}>{link.label}</Link></li>)}
              <li><Link className="transition hover:text-white" to="/signup">Shipper account request</Link></li>
              <li><Link className="transition hover:text-white" to="/login">Client portal login</Link></li>
            </ul>
          </motion.div>

          <motion.div initial={reduceMotion ? false : { opacity: 0, y: 18 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.2 }} transition={{ delay: reduceMotion ? 0 : 0.16, duration: reduceMotion ? 0 : 0.45 }}>
            <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-amber-300">Services</h2>
            <ul className="mt-4 space-y-3 text-sm text-white/65">
              {["Express delivery", "Cash on delivery", "Returns & reverse logistics", "Cargo & overland", "Shipment tracking"].map((item) => (
                <li key={item} className="flex items-center gap-2"><Truck size={14} className="text-amber-300" />{item}</li>
              ))}
            </ul>
          </motion.div>

          <motion.div initial={reduceMotion ? false : { opacity: 0, y: 18 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.2 }} transition={{ delay: reduceMotion ? 0 : 0.22, duration: reduceMotion ? 0 : 0.45 }}>
            <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-amber-300">Contact</h2>
            <ul className="mt-4 space-y-3 text-sm leading-5 text-white/65">
              <li className="flex gap-2.5"><MapPin size={16} className="mt-0.5 shrink-0 text-amber-300" /><span>{COMPANY_ADDRESS}</span></li>
              {COMPANY_PHONES.map((phone) => (
                <li key={phone} className="flex gap-2.5"><Phone size={15} className="mt-0.5 shrink-0 text-amber-300" /><a className="hover:text-white" href={`tel:${phone.replace(/[^\d+]/g, "")}`}>{phone}</a></li>
              ))}
              <li className="flex gap-2.5"><Mail size={15} className="mt-0.5 shrink-0 text-amber-300" /><a className="hover:text-white" href={`mailto:${COMPANY_EMAIL}`}>{COMPANY_EMAIL}</a></li>
              <li className="flex gap-2.5"><Clock3 size={15} className="mt-0.5 shrink-0 text-amber-300" /><span>Mon–Sat, 9:00 AM–10:00 PM</span></li>
            </ul>
          </motion.div>
        </div>
        <div className="border-t border-white/10">
          <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-5 text-xs text-white/45 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
            <span>© {new Date().getFullYear()} {companyName}. All rights reserved.</span>
            <span className="inline-flex items-center gap-1.5"><ShieldCheck size={13} className="text-amber-300" /> Careful handling. Clear shipment updates.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
