import React, { useCallback, useContext, useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import {
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { auth } from "./firebase/firebase";
import { AppContext } from "./context/AppContext";
import Sidebar from "./components/layout/Sidebar";
import Topbar from "./components/layout/Topbar";
import LoginPage from "./pages/LoginPage";
import Dashboard from "./pages/Dashboard";
import ShipmentsPage from "./pages/ShipmentsPage";
import CreateShipment from "./pages/CreateShipment";
import BulkBooking from "./pages/BulkBooking";
import TrackShipment from "./pages/TrackShipment";
import PickupsPage from "./pages/PickupsPage";
import PickupSheetPage from "./pages/PickupSheetPage";
import ThirdPartyRidersPage from "./pages/ThirdPartyRidersPage";
import DeliverySheetsPage from "./pages/DeliverySheetsPage";
import DeliverySheetPreview from "./pages/DeliverySheetPreview";
import DeliveryStatusPage from "./pages/DeliveryStatusPage";
import CustomersPage from "./pages/CustomersPage";
import CODPage from "./pages/CODPage";
import BillingPage from "./pages/BillingPage";
import AdminBillingPage from "./pages/AdminBillingPage";
import ShipperParcelAdvicePage from "./pages/ShipperParcelAdvicePage";
import AdminParcelAdvicePage from "./pages/AdminParcelAdvicePage";
import PaymentsPage from "./pages/PaymentsPage";
import Invoices from "./pages/Invoices";
import InvoiceListPage from "./pages/InvoiceListPage";
import InvoiceFormPage from "./pages/InvoiceFormPage";
import Reports from "./pages/Reports";
import ActivityLogsPage from "./pages/ActivityLogsPage";
import ReturnSheetsPage from "./pages/ReturnSheetsPage";
import WebsiteLayout from "./pages/website/WebsiteLayout";
import HomePage from "./pages/website/HomePage";
import AboutPage from "./pages/website/AboutPage";
import ServicesPage from "./pages/website/ServicesPage";
import ContactPage from "./pages/website/ContactPage";
import SignupPage from "./pages/website/SignupPage";
import PublicTrackPage from "./pages/website/PublicTrackPage";
import SignupRequestsPage from "./pages/SignupRequestsPage";
import ApiIntegration from "./pages/ApiIntegration";
import SupportTickets from "./pages/SupportTickets";
import SettingsPage from "./pages/SettingsPage";
import ProfilePage from "./pages/ProfilePage";
import CommandPalette from "./components/CommandPalette";
import GlobalToaster from "./components/GlobalToaster";
import AreaPage from "./pages/AreaPage";
import ReasonsPage from "./pages/ReasonsPage";
import { BRAND_LOGO_URL, PAGE_TITLES } from "./lib/constants";

const PAGE_PATHS = {
  dashboard: "/dashboard",
  shipments: "/shipments",
  create: "/shipments/create",
  bulk: "/shipments/bulk",
  area: "/area",
  reasons: "/reasons",
  "pickup-sheet": "/pickup-sheet",
  "third-party-riders": "/third-party-riders",
  "delivery-sheets": "/delivery-sheets",
  "delivery-status": "/delivery-status",
  track: "/track",
  pickups: "/pickups",
  customers: "/shipper",
  "signup-requests": "/signup-requests",
  cod: "/cod",
  billing: "/billing",
  "parcel-advice": "/parcel-advice",
  payments: "/payments",
  invoices: "/invoices",
  "invoices/add": "/invoices/add",
  "invoices/edit": "/invoices/:id/edit",
  reports: "/reports",
  "activity-logs": "/activity-logs",
  "return-sheets": "/return-sheets",
  api: "/integrations/api",
  support: "/support",
  settings: "/settings",
  profile: "/profile",
};

function LoadingScreen({ logoUrl }) {
  const [progress, setProgress] = useState(0);
  
  useEffect(() => {
    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          clearInterval(interval);
          return 100;
        }
        return prev + Math.random() * 15;
      });
    }, 100);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: "#0A2342" }}>
      <div className="flex flex-col items-center gap-4 w-64">
        <div className="w-12 h-12 rounded-2xl flex items-center justify-center bg-white p-1.5">
          <img src={logoUrl} alt="Flax Couriers" className="h-full w-full object-contain" />
        </div>
        <div className="w-full">
          <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
            <div 
              className="h-full bg-yellow-400 transition-all duration-300 ease-out"
              style={{ width: `${Math.min(progress, 100)}%` }}
            />
          </div>
          <p className="text-white/50 text-xs mt-2 text-center">Connecting to Flax Couriers... {Math.round(progress)}%</p>
        </div>
      </div>
    </div>
  );
}

function PortalLayout() {
  const { userRole } = useContext(AppContext);
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [dark, setDark] = useState(() => localStorage.getItem("fcs_dark_mode") === "1");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    localStorage.setItem("fcs_dark_mode", dark ? "1" : "0");
  }, [dark]);

  const currentPath = location.pathname.replace(/\/+$/, "") || "/";
  const page = Object.keys(PAGE_PATHS).find(
    (pageId) => PAGE_PATHS[pageId] === currentPath
  ) || (currentPath.startsWith("/delivery-sheets/") ? "delivery-sheets" : currentPath.startsWith("/invoices/") ? "invoices" : "dashboard");

  const go = useCallback((pageId) => {
    navigate(PAGE_PATHS[pageId] || PAGE_PATHS.dashboard);
  }, [navigate]);

  useEffect(() => {
    setLoading(true);
    const timeout = window.setTimeout(() => setLoading(false), 400);
    return () => window.clearTimeout(timeout);
  }, [location.pathname]);

  useEffect(() => {
    const handlePageChange = (event) => go(event.detail);
    window.addEventListener("fcs_change_page", handlePageChange);
    return () => window.removeEventListener("fcs_change_page", handlePageChange);
  }, [go]);

  // Global shortcuts: "/" focuses shipment search, "n" opens new booking
  useEffect(() => {
    const handler = (e) => {
      const tag = (e.target?.tagName || "").toLowerCase();
      const typing = tag === "input" || tag === "textarea" || tag === "select" || e.target?.isContentEditable;
      if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "/") {
        e.preventDefault();
        go("shipments");
        setTimeout(() => window.dispatchEvent(new Event("fcs:focus-search")), 350);
      } else if (e.key.toLowerCase() === "n") {
        e.preventDefault();
        go("shipments");
        setTimeout(() => window.dispatchEvent(new Event("fcs:new-booking")), 350);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [go]);

  if (currentPath === "/delivery-sheets/new") {
    return loading ? (
      <div className="min-h-screen bg-[#ddd] flex items-center justify-center">
        <div className="text-slate-500 text-sm">Loading...</div>
      </div>
    ) : (
      <div className="min-h-screen bg-[#ddd]">
        <Outlet />
      </div>
    );
  }

  return (
    <div className={dark ? "dark" : ""} style={{ fontFamily: '"Mona Sans", "Inter", sans-serif' }}>
      <div className="min-h-screen flex">
        <Sidebar page={page} setPage={go} open={open} setOpen={setOpen} collapsed={collapsed} setCollapsed={setCollapsed} />
        <div className={`flex-1 min-w-0 ${collapsed ? "" : "lg:pl-[260px]"}`}>
          <Topbar
            title={page === "invoices" && userRole !== "admin"
              ? "My Invoices"
              : page === "billing" && userRole === "admin"
                ? "Billing & Requests"
                : PAGE_TITLES[page][0]}
            subtitle={page === "invoices" && userRole !== "admin"
              ? "View payment status and download your invoices"
              : page === "billing" && userRole === "admin"
                ? "Review shipper billing requests and account balances"
                : PAGE_TITLES[page][1]}
            onMenu={() => { setOpen(true); setCollapsed(false); }}
            collapsed={collapsed}
            dark={dark}
            setDark={setDark}
            setPage={go}
          />
          {loading ? (
            <div className="p-5 lg:p-8 space-y-4">
              <div className="w-full max-w-xs mx-auto mb-6">
                <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-[#F4C430] animate-pulse"
                    style={{ width: '70%' }}
                  />
                </div>
                <p className="text-xs text-slate-400 text-center mt-2">Loading page... 70%</p>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {Array.from({ length: 4 }).map((_, index) => (
                  <div key={index} className="skeleton h-28 rounded-2xl" />
                ))}
              </div>
              <div className="skeleton h-72 rounded-2xl" />
            </div>
          ) : (
            <div key={page}>
              <Outlet />
            </div>
          )}
          <CommandPalette />
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const { userRole, settings } = useContext(AppContext) || {};
  const [authed, setAuthed] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const navigate = useNavigate();
  const go = useCallback((pageId) => {
    navigate(PAGE_PATHS[pageId] || PAGE_PATHS.dashboard);
  }, [navigate]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setAuthed(!!user);
      setAuthChecked(true);
    });
    return () => unsubscribe();
  }, []);

  if (!authChecked) return <LoadingScreen logoUrl={settings?.logoUrl || BRAND_LOGO_URL} />;

  return (
    <>
    <GlobalToaster />
    <Routes>
      <Route
        path="/login"
        element={authed ? <Navigate to="/dashboard" replace /> : <LoginPage />}
      />
      <Route element={<WebsiteLayout authed={authed} />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/services" element={<ServicesPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/tracking" element={<PublicTrackPage />} />
        <Route path="/signup" element={<SignupPage />} />
      </Route>
      <Route element={authed ? <Outlet /> : <Navigate to="/" replace />}>
        <Route element={<PortalLayout />}>
          <Route path="dashboard" element={<Dashboard go={go} />} />
          <Route path="shipments" element={<ShipmentsPage go={go} />} />
          <Route path="shipments/create" element={<CreateShipment go={go} />} />
          <Route
            path="shipments/bulk"
            element={userRole === "client" ? <BulkBooking go={go} /> : <Navigate to="/shipments" replace />}
          />
          <Route path="track" element={<TrackShipment go={go} />} />
          <Route
            path="area"
            element={userRole === "admin" ? <AreaPage go={go} /> : <Navigate to="/shipments" replace />}
          />
          <Route
            path="reasons"
            element={userRole === "admin" ? <ReasonsPage go={go} /> : <Navigate to="/shipments" replace />}
          />
          <Route path="pickups" element={<PickupsPage go={go} />} />
          <Route
            path="pickup-sheet"
            element={userRole === "admin" ? <PickupSheetPage /> : <Navigate to="/shipments" replace />}
          />
          <Route
            path="third-party-riders"
            element={userRole === "admin" ? <ThirdPartyRidersPage /> : <Navigate to="/shipments" replace />}
          />
          <Route
            path="delivery-sheets"
            element={userRole === "admin" ? <DeliverySheetsPage go={go} initialMode="list" /> : <Navigate to="/shipments" replace />}
          />
          <Route
            path="delivery-sheets/new"
            element={userRole === "admin" ? <DeliverySheetsPage go={go} initialMode="new" /> : <Navigate to="/shipments" replace />}
          />
          <Route
            path="delivery-sheets/:sheetDocId"
            element={userRole === "admin" ? <DeliverySheetsPage go={go} initialMode="edit" /> : <Navigate to="/shipments" replace />}
          />
          <Route
            path="delivery-sheets/preview/:sheetId"
            element={userRole === "admin" ? <DeliverySheetPreview /> : <Navigate to="/shipments" replace />}
          />
          <Route
            path="delivery-status"
            element={userRole === "admin" ? <DeliveryStatusPage /> : <Navigate to="/shipments" replace />}
          />
          <Route
            path="shipper"
            element={userRole === "admin" ? <CustomersPage /> : <Navigate to="/shipments" replace />}
          />
          <Route path="customers" element={<Navigate to="/shipper" replace />} />
          <Route
            path="signup-requests"
            element={userRole === "admin" ? <SignupRequestsPage /> : <Navigate to="/shipments" replace />}
          />
          <Route path="cod" element={<CODPage go={go} />} />
          <Route
            path="billing"
            element={userRole === "admin"
              ? <AdminBillingPage />
              : userRole === "client" ? <BillingPage /> : <Navigate to="/shipments" replace />}
          />
          <Route
            path="parcel-advice"
            element={userRole === "admin"
              ? <AdminParcelAdvicePage />
              : userRole === "client" ? <ShipperParcelAdvicePage /> : <Navigate to="/shipments" replace />}
          />
          <Route
            path="payments"
            element={userRole === "admin" ? <PaymentsPage /> : <Navigate to="/shipments" replace />}
          />
          <Route path="invoices" element={userRole === "admin" ? <InvoiceListPage /> : <Invoices go={go} />} />
          <Route
            path="invoices/add"
            element={userRole === "admin" ? <InvoiceFormPage /> : <Navigate to="/invoices" replace />}
          />
          <Route
            path="invoices/:id/edit"
            element={userRole === "admin" ? <InvoiceFormPage /> : <Navigate to="/invoices" replace />}
          />
          <Route
            path="invoices/:id/view"
            element={userRole === "admin" ? <InvoiceFormPage readOnly /> : <Navigate to="/invoices" replace />}
          />
          <Route path="invoices/:shipperId" element={userRole === "admin" ? <Invoices go={go} /> : <Navigate to="/invoices" replace />} />
          <Route path="reports" element={<Reports go={go} />} />
          <Route
            path="activity-logs"
            element={userRole === "admin" ? <ActivityLogsPage /> : <Navigate to="/shipments" replace />}
          />
          <Route
            path="return-sheets"
            element={userRole === "admin" ? <ReturnSheetsPage initialMode="list" /> : <Navigate to="/shipments" replace />}
          />
          <Route
            path="return-sheets/new"
            element={userRole === "admin" ? <ReturnSheetsPage initialMode="new" /> : <Navigate to="/shipments" replace />}
          />
          <Route
            path="return-sheets/:sheetDocId"
            element={userRole === "admin" ? <ReturnSheetsPage initialMode="edit" /> : <Navigate to="/shipments" replace />}
          />
          <Route
            path="integrations/api"
            element={userRole === "admin" ? <ApiIntegration go={go} /> : <Navigate to="/shipments" replace />}
          />
          <Route path="support" element={<SupportTickets go={go} />} />
          <Route
            path="settings"
            element={userRole === "admin" ? <SettingsPage go={go} /> : <Navigate to="/profile" replace />}
          />
          <Route path="profile" element={<ProfilePage go={go} />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to={authed ? "/dashboard" : "/"} replace />} />
    </Routes>
    </>
  );
}
