import React, { useContext, useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Menu, X, Phone, Mail, MapPin, Facebook, Instagram, Linkedin,
  ArrowRight, ShieldCheck, Truck, Moon, Sun, Clock,
} from "lucide-react";
import { AppContext } from "../../context/AppContext";
import { BRAND_LOGO_URL, COMPANY_ADDRESS, COMPANY_EMAIL, COMPANY_PHONES } from "../../lib/constants";

const NAV_LINKS = [
  { to: "/", label: "Home" },
  { to: "/about", label: "About Us" },
  { to: "/services", label: "Services" },
  { to: "/tracking", label: "Track Parcel" },
  { to: "/contact", label: "Contact" },
];

export default function WebsiteLayout({ authed = false }) {
  const { settings } = useContext(AppContext) || {};
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [dark, setDark] = useState(() => localStorage.getItem("fcs_website_dark") === "1");
  const toggleDark = () => {
    setDark((d) => {
      localStorage.setItem("fcs_website_dark", d ? "0" : "1");
      return !d;
    });
  };

  const NAVY = settings?.primaryColor || "#0A2342";
  const YELLOW = settings?.accentColor || "#F4C430";
  const logoUrl = settings?.logoUrl || BRAND_LOGO_URL;
  const companyName = settings?.companyName || "Flax Couriers";

  return (
    <div className={`min-h-screen flex flex-col ${dark ? "website-dark" : ""} bg-[#F8F9FA]`}>
      {/* ── Top contact strip ── */}
      <div className="hidden bg-[#071527] text-white/70 md:block">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2 text-[12px] sm:px-6 lg:px-8">
          <div className="flex items-center gap-5">
            {COMPANY_PHONES.map((phone) => (
              <a key={phone} href={`tel:${phone.replace(/[^\d+]/g, "")}`} className="flex items-center gap-1.5 transition hover:text-white">
                <Phone size={12} style={{ color: YELLOW }} /> {phone}
              </a>
            ))}
          </div>
          <div className="flex items-center gap-5">
            <span className="flex items-center gap-1.5">
              <Clock size={12} style={{ color: YELLOW }} /> Mon – Sat, 9 AM – 10 PM
            </span>
            <a href={`mailto:${COMPANY_EMAIL}`} className="flex items-center gap-1.5 transition hover:text-white">
              <Mail size={12} style={{ color: YELLOW }} /> {COMPANY_EMAIL}
            </a>
          </div>
        </div>
      </div>

      {/* ── Navbar ── */}
      <header className="sticky top-0 z-50 border-b border-white/10 backdrop-blur-2xl" style={{ background: `${NAVY}F2` }}>
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white p-1 shadow-lg">
              <img src={logoUrl} alt={companyName} className="h-full w-full object-contain" />
            </span>
            <span className="leading-tight">
              <span className="block font-display text-[15px] font-bold uppercase tracking-wide text-white">{companyName}</span>
              <span className="block text-[9px] uppercase tracking-[0.22em] text-white/50">Courier &amp; Logistics</span>
            </span>
          </Link>

          {/* Desktop nav */}
          <nav className="hidden items-center gap-1 md:flex">
            {NAV_LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to === "/"}
                className={({ isActive }) =>
                  `rounded-xl px-4 py-2 text-[13.5px] font-medium transition-all ${
                    isActive ? "text-[#0A2342]" : "text-white/70 hover:bg-white/10 hover:text-white"
                  }`
                }
                style={({ isActive }) => isActive ? { background: YELLOW } : {}}
              >
                {link.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <button
              onClick={toggleDark}
              aria-label="Toggle dark mode"
              className="w-9 h-9 rounded-xl grid place-items-center text-white/70 hover:text-white hover:bg-white/10 ring-1 ring-white/20 transition"
            >
              {dark ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            {authed ? (
              <button
                onClick={() => navigate("/dashboard")}
                className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-[13px] font-bold text-white ring-1 ring-white/25 transition hover:bg-white/10"
              >
                <ShieldCheck size={15} /> Dashboard
              </button>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-xl px-4 py-2 text-[13px] font-semibold text-white/80 transition hover:text-white"
                >
                  Login
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-[13px] font-bold shadow-lg transition hover:brightness-105"
                  style={{ background: `linear-gradient(135deg, ${YELLOW}, ${YELLOW})`, color: NAVY }}
                >
                  Get Started <ArrowRight size={14} />
                </Link>
              </>
            )}
          </div>

          {/* Mobile toggle */}
          <button
            className="rounded-xl p-2 text-white md:hidden"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>

        {/* Mobile menu */}
        {mobileOpen && (
          <div className="border-t border-white/10 px-4 pb-4 pt-2 md:hidden">
            {NAV_LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to === "/"}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `block rounded-xl px-4 py-3 text-sm font-medium ${isActive ? "text-[#0A2342]" : "text-white/75 hover:bg-white/10"}`
                }
                style={({ isActive }) => isActive ? { background: YELLOW } : {}}
              >
                {link.label}
              </NavLink>
            ))}
            <div className="mt-2 flex gap-2 border-t border-white/10 pt-3">
              {authed ? (
                <button
                  onClick={() => { setMobileOpen(false); navigate("/dashboard"); }}
                  className="flex-1 rounded-xl py-2.5 text-sm font-bold text-white ring-1 ring-white/25"
                >
                  Go to Dashboard
                </button>
              ) : (
                <>
                  <Link to="/login" onClick={() => setMobileOpen(false)} className="flex-1 rounded-xl py-2.5 text-center text-sm font-semibold text-white/80 ring-1 ring-white/20">
                    Login
                  </Link>
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="flex-1 rounded-xl py-2.5 text-center text-sm font-bold text-[#0A2342]"
                    style={{ background: YELLOW }}
                  >
                    Get Started
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* ── Page content ── */}
      <main className="flex-1"><Outlet /></main>

      {/* ── Footer ── */}
      <footer className="text-white" style={{ background: `linear-gradient(180deg, ${NAVY} 0%, #081b36 100%)` }}>
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white p-1">
                <img src={logoUrl} alt={companyName} className="h-full w-full object-contain" />
              </span>
              <span className="font-display text-[15px] font-bold uppercase tracking-wide">{companyName}</span>
            </div>
            <p className="mt-4 text-[13px] leading-relaxed text-white/55">
              Fast, reliable courier &amp; logistics services across Pakistan — express delivery, COD collection, and real-time tracking.
            </p>
            <div className="mt-4 flex gap-2">
              {[
                { Icon: Facebook, href: "https://www.facebook.com/p/Flax-Courier-Service-61575207500027/", label: "Facebook" },
                { Icon: Instagram, href: "https://instagram.com/flaxcouriers", label: "Instagram" },
                { Icon: Linkedin, href: "https://www.linkedin.com/company/flaxcourierservice/", label: "LinkedIn" },
              ].map(({ Icon, href, label }) => (
                <a key={label} href={href} target="_blank" rel="noopener noreferrer" className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-white/70 transition hover:bg-white/20 hover:text-white" aria-label={label}>
                  <Icon size={16} />
                </a>
              ))}
            </div>
          </div>

          <div>
            <h3 className="text-[13px] font-bold uppercase tracking-wider text-white/90">Quick Links</h3>
            <ul className="mt-4 space-y-2.5 text-[13px] text-white/55">
              {NAV_LINKS.map((link) => (
                <li key={link.to}>
                  <Link to={link.to} className="transition hover:text-white">{link.label}</Link>
                </li>
              ))}
              <li><Link to="/tracking" className="transition hover:text-white">Track Your Parcel</Link></li>
              <li><Link to="/login" className="transition hover:text-white">Client Login</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-[13px] font-bold uppercase tracking-wider text-white/90">Our Services</h3>
            <ul className="mt-4 space-y-2.5 text-[13px] text-white/55">
              {["Express Overnight", "Same-Day Delivery", "Cargo & Logistics", "COD Collection", "Return Services", "API Integration"].map((s) => (
                <li key={s} className="flex items-center gap-2">
                  <Truck size={13} style={{ color: YELLOW }} /> {s}
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-[13px] font-bold uppercase tracking-wider text-white/90">Contact Us</h3>
            <ul className="mt-4 space-y-3 text-[13px] text-white/55">
              <li className="flex items-start gap-2.5">
                <MapPin size={15} className="mt-0.5 shrink-0" style={{ color: YELLOW }} />
                <span>{COMPANY_ADDRESS}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone size={15} className="shrink-0" style={{ color: YELLOW }} />
                <span className="flex flex-col gap-1">
                  {COMPANY_PHONES.map((phone) => (
                    <a key={phone} href={`tel:${phone.replace(/[^\d+]/g, "")}`} className="transition hover:text-white">{phone}</a>
                  ))}
                </span>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail size={15} className="shrink-0" style={{ color: YELLOW }} />
                <a href={`mailto:${COMPANY_EMAIL}`} className="transition hover:text-white">{COMPANY_EMAIL}</a>
              </li>
              <li className="flex items-center gap-2.5">
                <Clock size={15} className="shrink-0" style={{ color: YELLOW }} />
                <span>Mon – Sat, 9:00 AM – 10:00 PM</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-white/10">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-5 text-[12px] text-white/40 sm:flex-row sm:px-6 lg:px-8">
            <span>© {new Date().getFullYear()} {companyName}. All rights reserved.</span>
            <span className="flex items-center gap-1.5">
              <ShieldCheck size={13} style={{ color: YELLOW }} /> Trusted courier partner across Pakistan
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
