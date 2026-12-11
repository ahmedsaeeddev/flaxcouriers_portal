import React, { useContext } from "react";
import { signOut } from "firebase/auth";
import { auth } from "../../firebase/firebase";
import {
  LayoutDashboard, Package, PackagePlus, PackageSearch, ClipboardList, Truck, Users, Wallet,
  FileText, BarChart3, Plug, LifeBuoy, Settings, User, LogOut, X, Boxes,
  ShieldCheck, ShoppingBag, Globe, Activity, UserPlus,
} from "lucide-react";
import { AppContext } from "../../context/AppContext";
import { ACTIVE_SHIPMENT_STATUSES, FAILED_DELIVERY_STATUSES, RETURN_SHIPMENT_STATUSES } from "../../lib/constants";
import { useLanguage } from "../../context/LanguageContext";
import { ADMIN_NAV_SECTIONS, BRAND_LOGO_URL, CLIENT_NAV_SECTIONS } from "../../lib/constants";

const ICONS = {
  LayoutDashboard, Package, PackagePlus, PackageSearch, ClipboardList, Truck, Users, Wallet,
  FileText, BarChart3, Plug, LifeBuoy, Settings, User, Boxes, Activity, UserPlus,
};

export default function Sidebar({ page, setPage, open, setOpen, collapsed, setCollapsed }) {
  const {
    settings,
    userRole,
    shipments = [],
    invoices = [],
    signupRequests = [],
    billingRequests = [],
    parcelAdviceRequests = [],
  } = useContext(AppContext);
  const { language, toggleLanguage, t } = useLanguage();

  // Alert counts for nav badges
  const failedCount = shipments.filter((s) => FAILED_DELIVERY_STATUSES.includes(s.status)).length;
  const overdueCount = invoices.filter((inv) => {
    if (!inv.dueDate || inv.status === "Paid" || inv.status === "Cancelled") return false;
    const due = new Date(inv.dueDate);
    return !isNaN(due) && due < new Date(new Date().toDateString());
  }).length;
  const pendingSignupCount = (signupRequests || []).filter((r) => r.status === "Pending" || !r.status).length;
  const pendingBillingCount = (billingRequests || []).filter((request) => request.status === "Pending").length;
  const pendingParcelAdviceCount = (parcelAdviceRequests || []).filter((request) => request.status === "Pending").length;
  const badgeCounts = {
    shipments: failedCount,
    invoices: overdueCount,
    "signup-requests": pendingSignupCount,
    billing: pendingBillingCount,
    "parcel-advice": pendingParcelAdviceCount,
  };
  const NAVY   = settings.primaryColor || "#0A2342";
  const YELLOW = settings.accentColor  || "#F4C430";
  const logoUrl = settings.logoUrl || BRAND_LOGO_URL;

  const words       = (settings.companyName || "Flax Couriers").split(" ");
  const firstWord   = words[0] || "FLAX";
  const restOfWords = words.slice(1).join(" ") || "COURIERS";

  const handleLogout = async () => {
    try {
      localStorage.removeItem("fcs_role");
      await signOut(auth);
    } catch (err) { console.error("Logout failed:", err); }
  };

  const navSections = userRole === "admin" ? ADMIN_NAV_SECTIONS : CLIENT_NAV_SECTIONS;

  return (
    <>
      {open && <div className="fixed inset-0 bg-black/40 z-30 lg:hidden" onClick={() => setOpen(false)} />}
      <aside
        className={`fixed z-40 lg:z-0 top-0 left-0 h-full w-[260px] text-white flex flex-col transition-transform duration-300 backdrop-blur-2xl ${
          open ? "translate-x-0" : "-translate-x-full"
        } ${collapsed ? "lg:-translate-x-full" : "lg:translate-x-0"}`}
        style={{
          background: `linear-gradient(180deg, ${NAVY}E6 0%, #081b36F2 100%)`,
          borderRight: "1px solid rgba(255,255,255,0.08)",
          boxShadow: "inset -1px 0 0 rgba(255,255,255,0.05), 12px 0 40px -18px rgba(0,0,0,0.5)",
        }}
      >
        {/* Brand + Close */}
        <div className="flex items-center gap-3 px-5 pt-5 pb-4">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center bg-white p-1.5 shadow-lg ring-1 ring-white/20"
          >
            <img src={logoUrl} alt="Flax Couriers" className="h-full w-full object-contain" />
          </div>
          <div className="min-w-0">
            <div className="font-display font-bold text-[15px] leading-none tracking-wide uppercase truncate">{firstWord}</div>
            <div className="text-[10px] tracking-[0.2em] text-white/50 mt-1 uppercase truncate">{restOfWords}</div>
          </div>
          <button
            onClick={() => { setOpen(false); setCollapsed?.(true); }}
            aria-label="Close sidebar"
            className="ml-auto w-7 h-7 rounded-lg flex items-center justify-center text-white/50 hover:text-white hover:bg-white/10 transition-all"
          >
            <X size={16} />
          </button>
        </div>
        <div className="mx-5 mb-3 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent" />

        {/* Role Badge */}
        <div className="px-3 mb-3">
          <div className={`w-full p-2.5 rounded-xl border flex items-center gap-2 ${
            userRole === "admin"
              ? "bg-amber-400/10 border-amber-400/20"
              : "bg-emerald-400/10 border-emerald-400/20"
          }`}>
            <div className="flex items-center gap-2">
              {userRole === "admin"
                ? <ShieldCheck size={14} className="text-amber-300 shrink-0" />
                : <ShoppingBag size={14} className="text-emerald-300 shrink-0" />
              }
              <div>
                <span className="block text-[11px] font-bold text-white uppercase tracking-wider">
                  {userRole === "admin" ? t("Ops Admin Portal") : t("Shipper / Merchant")}
                </span>
                <span className="block text-[9px] text-white/40">
                  {userRole === "admin" ? t("Full courier ops access") : t("Parcel booking & tracking")}
                </span>
              </div>
            </div>
          </div>
        </div>

        {userRole === "admin" && (
          <div className="px-3 pb-2">
            <button
              onClick={() => { setPage("billing"); setOpen(false); }}
              aria-current={page === "billing" ? "page" : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-semibold transition-all ${
                page === "billing"
                  ? "text-white shadow-md"
                  : "text-white/80 hover:text-white hover:bg-white/10"
              }`}
              style={page === "billing" ? { background: `${YELLOW}1f` } : {}}
            >
              <Wallet size={16} style={{ color: YELLOW }} />
              <span>Billing &amp; Requests</span>
            </button>
          </div>
        )}

        {/* Nav Items */}
        <nav className="flex-1 overflow-y-auto scrollbar-thin px-3 pb-4 space-y-4">
          {navSections.map((sec) => (
            <div key={sec.section}>
              <div className="px-3 mb-1 text-[10px] font-bold tracking-[0.14em] text-white/35 uppercase">
                {t(sec.section)}
              </div>
              {sec.items.map((item) => {
                const active = page === item.id;
                const Icon = ICONS[item.icon];
                return (
                  <button
                    key={item.id}
                    onClick={() => { setPage(item.id); setOpen(false); }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-medium mb-0.5 transition-all relative group ${
                      active
                        ? "text-white shadow-md"
                        : "text-white/60 hover:text-white hover:bg-white/5 hover:translate-x-0.5"
                    }`}
                    style={active ? { background: `${YELLOW}1f` } : {}}
                  >
                    {active && <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full" style={{ background: YELLOW }} />}
                    <Icon size={16} strokeWidth={2} className={active ? "" : "opacity-80"} style={active ? { color: YELLOW } : {}} />
                    <span className="truncate">{t(item.label)}</span>
                    {badgeCounts[item.id] > 0 && (
                      <span className="ml-auto min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold grid place-items-center shrink-0">
                        {badgeCounts[item.id]}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Language Switch & Logout Footer */}
        <div className="p-3 border-t border-white/10 space-y-1">
          <button
            onClick={toggleLanguage}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-[12px] font-medium text-white/70 hover:text-white hover:bg-white/5 transition-all"
          >
            <span className="flex items-center gap-2">
              <Globe size={15} className="text-amber-400" />
              <span>{t("Language")}: <strong className="text-white">{language === "ur" ? "Roman Urdu" : "English"}</strong></span>
            </span>
            <span className="text-[10px] bg-white/10 px-2 py-0.5 rounded-full text-white/80">
              {language === "ur" ? "EN mein badlein" : "Roman Urdu"}
            </span>
          </button>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-medium text-white/60 hover:text-red-400 hover:bg-red-500/10 transition-all"
          >
            <LogOut size={16} /> {t("Logout")}
          </button>
        </div>
      </aside>
    </>
  );
}
