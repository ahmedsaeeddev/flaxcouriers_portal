import React, { useState, useContext, useCallback } from "react";
import {
  Plus, Eye, X, Trash2, Edit, Key, Copy, Check,
  ShieldCheck, UserPlus, AlertCircle, RefreshCcw, Hash, Monitor
} from "lucide-react";
import { createUserWithEmailAndPassword } from "firebase/auth";
import { secondaryAuth } from "../firebase/firebase";
import ShipperPortalPreview from "../components/ShipperPortalPreview";
import TableShell from "../components/ui/TableShell";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import Field from "../components/ui/Field";
import { AppContext } from "../context/AppContext";
import { inputCls } from "../lib/constants";
import { exportToCSV } from "../lib/pdfGenerator";
import { Download } from "lucide-react";

const CITIES = ["Karachi","Lahore","Islamabad","Faisalabad","Multan","Peshawar","Quetta","Gujrat","Khairpur","Sialkot","Rawalpindi"];

const getShipperKey = (shipper) =>
  String(shipper._docId || shipper.accNum || shipper.email || shipper.name || "");

function isOwnShipperRecord(customer, shipper) {
  if (!customer || !shipper) return false;
  const key = getShipperKey(customer);
  const selfKey = getShipperKey(shipper);
  if (key && selfKey && key === selfKey) return true;
  const acc = String(customer.accNum || "").trim();
  const selfAcc = String(shipper.accNum || "").trim();
  if (acc && selfAcc && acc === selfAcc) return true;
  const email = String(customer.email || "").trim().toLowerCase();
  const selfEmail = String(shipper.email || "").trim().toLowerCase();
  return Boolean(email && selfEmail && email === selfEmail);
}

function getCustomerCreatedAt(customer) {
  const value = customer.createdAt || customer.createdOn || customer.joinedAt;
  if (!value) return null;
  const date = typeof value.toDate === "function"
    ? value.toDate()
    : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export default function CustomersPage() {
  const {
    customers,
    shipments,
    pickups,
    invoices,
    tickets,
    addShipper,
    updateCustomer,
    deleteCustomer,
    userRole,
    currentShipper,
  } = useContext(AppContext);
  const [searchValue, setSearchValue]     = useState("");
  const [statusFilter, setStatusFilter]   = useState("all");
  const [cityFilter, setCityFilter]       = useState("all");
  const [branchFilter, setBranchFilter]   = useState("all");
  const [fromDateFilter, setFromDateFilter] = useState("");
  const [showAddModal, setShowAddModal]   = useState(false);
  const [selectedCust, setSelectedCust]  = useState(null);
  const [editCust, setEditCust]          = useState(null);
  const [createdCreds, setCreatedCreds]  = useState(null);
  const [copied, setCopied]              = useState(false);
  const [submitting, setSubmitting]      = useState(false);
  const [previewShipper, setPreviewShipper] = useState(null);
  const [portalError, setPortalError]    = useState("");
  const [formError, setFormError]        = useState("");

  // Form fields
  const [name, setName]       = useState("");
  const [email, setEmail]     = useState("");
  const [password, setPassword] = useState("FlaxStore@2026");
  const [phone, setPhone]     = useState("");
  const [city, setCity]       = useState("Karachi");
  const [address, setAddress] = useState("");
  const closePreview = useCallback(() => setPreviewShipper(null), []);

  const cities = [...new Set(customers.map((customer) => customer.city).filter(Boolean))].sort();
  const branches = [...new Set(customers.map((customer) => customer.branch).filter(Boolean))].sort();
  const filteredCustomers = customers.filter((r) => {
    // Show as shipper if: type is shipper, role is client/shipper, has accNum, OR is legacy without explicit type
    const isShipper = r.type === "shipper" || r.role === "client" ||
      r.role === "shipper" || Boolean(r.accNum) ||
      (!r.type && !r.role && !r.accNum); // Legacy records without any type field
    if (!isShipper) {
      console.log("[CustomersPage] Filtered out non-shipper:", r.email, r._docId, { type: r.type, role: r.role, accNum: r.accNum });
      return false;
    }

    const s = searchValue.toLowerCase();
    const searchMatches = [
      r.name, r.company, r.brandName, r.email, r.city, r.branch, r.phone,
      r.accNum, r.cnic, r.customerCNIC, r.bankIBN, r.bankIban, r.salesPerson,
    ].some((value) => String(value || "").toLowerCase().includes(s));
    const customerStatus = String(r.status || "Active").toLowerCase();
    const createdAt = getCustomerCreatedAt(r);
    return searchMatches &&
      (statusFilter === "all" || customerStatus === statusFilter) &&
      (cityFilter === "all" || r.city === cityFilter) &&
      (branchFilter === "all" || r.branch === branchFilter) &&
      (!fromDateFilter || (createdAt && createdAt >= new Date(`${fromDateFilter}T00:00:00`)));
  });

  // Receiver customers (created per-shipment) must never leak into a
  // shipper portal — non-admin roles only see their own account record.
  const visibleCustomers = userRole === "admin"
    ? filteredCustomers
    : filteredCustomers.filter((customer) => {
        const isOwn = isOwnShipperRecord(customer, currentShipper);
        if (!isOwn) {
          console.log("[CustomersPage] Filtered out non-own shipper:", customer.email, customer._docId, customer.accNum);
        }
        return isOwn;
      });

  // ── Create shipper: Firebase Auth (secondary) + Firestore ──────────────────
  const handleAddShipper = async (e) => {
    e.preventDefault();
    setFormError("");
    if (!name || !email || !phone || !password) {
      setFormError("Please fill in all required fields.");
      return;
    }
    if (password.length < 6) {
      setFormError("Password must be at least 6 characters.");
      return;
    }
    setSubmitting(true);

    try {
      // Step 1: Create Firebase Auth account using secondary app so admin stays logged in
      await createUserWithEmailAndPassword(secondaryAuth, email.trim(), password);
      // Sign out the secondary app immediately after account creation
      await secondaryAuth.signOut();

      // Step 2: Generate unique account number
      const accNum = "57" + Math.floor(1000 + Math.random() * 8999);

      // Step 3: Save to Firestore customers collection
      await addShipper({
        name:    name.trim(),
        email:   email.trim().toLowerCase(),
        phone,
        city,
        address: address || city,
        accNum,
        company: name.trim(),
      });

      // Step 4: Show credentials banner
      setCreatedCreds({ name: name.trim(), email: email.trim(), password, accNum });

      // Reset form
      setName(""); setEmail(""); setPassword("FlaxStore@2026");
      setPhone(""); setAddress(""); setCity("Karachi");
      setShowAddModal(false);

    } catch (err) {
      const msgs = {
        "auth/email-already-in-use": "This email is already registered. Use a different email.",
        "auth/invalid-email":        "Invalid email format. Please check and try again.",
        "auth/weak-password":        "Password is too weak — use at least 6 characters.",
        "auth/network-request-failed": "Network error. Check your internet connection.",
      };
      setFormError(msgs[err.code] || `Firebase error: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyCredentials = () => {
    if (!createdCreds) return;
    const text = `FLAX COURIERS — SHIPPER PORTAL ACCESS\nWebsite: https://portal.flaxcouriers.com\nAccount #: ${createdCreds.accNum}\nEmail: ${createdCreds.email}\nPassword: ${createdCreds.password}\n\nLogin with Account # OR Email + Password`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleEditSave = async (e) => {
    e.preventDefault();
    if (!editCust?._docId) return;
    await updateCustomer(editCust._docId, {
      name:    editCust.name,
      email:   editCust.email,
      phone:   editCust.phone,
      city:    editCust.city,
      address: editCust.address,
    });
    setEditCust(null);
  };

  const handleStatusChange = async (shipper, status) => {
    try {
      await updateCustomer(shipper._docId, { status });
      setPortalError("");
    } catch (error) {
      setPortalError(error.message || "Could not update shipper status.");
    }
  };

  return (
    <div className="relative space-y-6 p-5 lg:p-8">

      {/* ── Credentials Success Banner ── */}
      {createdCreds && (
        <Card className="p-5 bg-gradient-to-r from-emerald-900 to-[#0A2342] text-white animate-fadeUp">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 mb-2">
                <span className="p-1 rounded-lg bg-emerald-500/20 text-emerald-400"><ShieldCheck size={16} /></span>
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">Firebase Auth Account Created!</span>
              </div>
              <h3 className="font-display font-bold text-lg">{createdCreds.name} — Acc #{createdCreds.accNum}</h3>
              <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-white/80 font-mono pt-1">
                <span>Login Email: <strong className="text-white">{createdCreds.email}</strong></span>
                <span>Account #: <strong className="text-amber-300">{createdCreds.accNum}</strong></span>
                <span>Password: <strong className="text-white">{createdCreds.password}</strong></span>
              </div>
              <p className="text-[11px] text-white/50 mt-1">Shipper can login with Account # OR Email + Password</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button onClick={handleCopyCredentials} className="!bg-emerald-500 hover:!bg-emerald-600 !text-white text-xs font-bold">
                {copied ? <><Check size={14} /> Copied!</> : <><Copy size={14} /> Copy Credentials</>}
              </Button>
              <button onClick={() => setCreatedCreds(null)} className="text-white/40 hover:text-white text-xs px-2">✕</button>
            </div>
          </div>
        </Card>
      )}

      {/* ── Table ── */}
      {portalError && (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle size={16} className="mt-0.5 shrink-0" />
          {portalError}
        </div>
      )}
      <TableShell
        title={userRole === "admin" ? "Shipper & Merchant Directory" : "My Merchant Account"}
        subtitle={userRole === "admin" ? "Manage shipper accounts, bookings, status and COD balances" : "View your account details"}
        actions={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => exportToCSV(
              `customers-${new Date().toISOString().slice(0, 10)}.csv`,
              ["Name", "Account #", "Email", "Phone", "City", "Orders", "COD Balance"],
              visibleCustomers.map((c) => [c.name, c.accNum || "", c.email || "", c.phone || "", c.city || "", c.orders || 0, c.cod || ""])
            )}>
              <Download size={15} /> Export
            </Button>
            {userRole === "admin" && (
              <Button onClick={() => { setShowAddModal(true); setFormError(""); }}>
                <UserPlus size={16} /> Add New Shipper
              </Button>
            )}
          </div>
        }
        searchValue={searchValue}
        onSearchChange={(e) => setSearchValue(e.target.value)}
        searchPlaceholder="Search by ID, name, brand, email, phone..."
        filters={
          userRole === "admin" && (
            <div className="flex flex-wrap gap-2">
              <select
                value={cityFilter}
                onChange={(e) => setCityFilter(e.target.value)}
                aria-label="Filter by city"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600"
              >
                <option value="all">All cities</option>
                {cities.map((cityName) => <option key={cityName} value={cityName}>{cityName}</option>)}
              </select>
              <select
                value={branchFilter}
                onChange={(e) => setBranchFilter(e.target.value)}
                aria-label="Filter by branch"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600"
              >
                <option value="all">All branches</option>
                {branches.map((branchName) => <option key={branchName} value={branchName}>{branchName}</option>)}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter by shipper status"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600"
              >
                <option value="all">All statuses</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
              <input
                type="date"
                value={fromDateFilter}
                onChange={(e) => setFromDateFilter(e.target.value)}
                aria-label="Filter shippers created from date"
                title="From date"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600"
              />
            </div>
          )
        }
        columns={["Shipper", "Account #", "Brand", "Email", "Phone", "CNIC", "Bank IBAN", "Sales Person", "Branch / City", "Status", "Orders", "COD Balance", "Actions"]}
        rows={visibleCustomers}
        renderRow={(r) => (
          <tr key={r._docId || r.email} className="border-b border-slate-50 hover:bg-slate-50/60 transition-colors">
            <td className="py-3.5 pr-4">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-[#0A2342] text-amber-300 font-bold flex items-center justify-center text-xs shrink-0">
                  {r.name ? r.name.slice(0, 2).toUpperCase() : "SH"}
                </div>
                <span className="font-semibold text-[#0A2342] text-sm">{r.name}</span>
              </div>
            </td>
            <td className="py-3.5 pr-4">
              <span className="font-mono text-xs bg-amber-50 text-amber-700 px-2 py-0.5 rounded-lg border border-amber-200">
                #{r.accNum || "—"}
              </span>
            </td>
            <td className="py-3.5 text-slate-600 text-sm pr-4">{r.brandName || r.company || "—"}</td>
            <td className="py-3.5 text-slate-500 text-xs pr-4 font-mono">{r.email || "—"}</td>
            <td className="py-3.5 text-slate-500 text-sm pr-4">{r.phone || "—"}</td>
            <td className="py-3.5 text-slate-500 text-xs pr-4 font-mono">{r.cnic || r.customerCNIC || "—"}</td>
            <td className="py-3.5 text-slate-500 text-xs pr-4 font-mono">{r.bankIBN || r.bankIban || "—"}</td>
            <td className="py-3.5 text-slate-500 text-xs pr-4">{r.salesPerson || "—"}</td>
            <td className="py-3.5 text-slate-500 text-sm pr-4">{r.branch || r.city || "—"}</td>
            <td className="py-3.5 pr-4">
              {userRole === "admin" && r._docId ? (
                <select
                  aria-label={`Status for ${r.name || "shipper"}`}
                  value={String(r.status || "Active").toLowerCase() === "inactive" ? "Inactive" : "Active"}
                  onChange={(e) => handleStatusChange(r, e.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-700"
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              ) : (
                <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                  String(r.status || "Active").toLowerCase() === "inactive"
                    ? "bg-slate-100 text-slate-600"
                    : "bg-emerald-50 text-emerald-700"
                }`}>
                  {r.status || "Active"}
                </span>
              )}
            </td>
            <td className="py-3.5 text-slate-500 font-medium pr-4">{r.orders || 0}</td>
            <td className="py-3.5 font-bold text-emerald-700 pr-4">{r.cod || "Rs 0"}</td>
            <td className="py-3.5">
              <div className="flex items-center gap-1">
                {userRole === "admin" && (
                  <button
                    onClick={() => setPreviewShipper(r)}
                    className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50"
                    title="Preview shipper portal (read-only)"
                    aria-label={`Preview ${r.name || "shipper"} portal`}
                  >
                    <Monitor size={15} />
                  </button>
                )}
                <button onClick={() => setSelectedCust(r)} className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-[#0A2342]" title="View">
                  <Eye size={15} />
                </button>
                {userRole === "admin" && (
                  <>
                    <button onClick={() => setEditCust(r)} className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-[#0A2342]" title="Edit">
                      <Edit size={15} />
                    </button>
                    {r._docId && (
                      <button
                        onClick={() => { if (confirm(`Delete ${r.name}?`)) deleteCustomer(r._docId); }}
                        className="p-1.5 hover:bg-red-50 rounded-lg text-slate-400 hover:text-red-600"
                        title="Delete"
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </>
                )}
              </div>
            </td>
          </tr>
        )}
      />

      {/* ── Add Shipper Modal ── */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0" onClick={() => !submitting && setShowAddModal(false)} />
          <Card className="p-6 w-full max-w-lg relative z-10 animate-fadeUp space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-display font-bold text-[#0A2342] text-[17px]">Create Shipper Account</h3>
                <p className="text-[12px] text-slate-400">Creates a Firebase Auth login + Firestore shipper record</p>
              </div>
              <button disabled={submitting} onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-slate-600 disabled:opacity-40">
                <X size={18} />
              </button>
            </div>

            {formError && (
              <div className="flex items-start gap-2 bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-[13px]">
                <AlertCircle size={15} className="shrink-0 mt-0.5" />
                {formError}
              </div>
            )}

            <form onSubmit={handleAddShipper} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <Field label="Business / Merchant Name *">
                  <input required value={name} onChange={(e) => setName(e.target.value)} className={inputCls} placeholder="Fashion Store Karachi" />
                </Field>
                <Field label="Contact Phone *">
                  <input required value={phone} onChange={(e) => setPhone(e.target.value)} className={inputCls} placeholder="0300-1112223" />
                </Field>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <Field label="Login Email *">
                  <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} placeholder="shipper@store.com" />
                </Field>
                <Field label="Login Password *">
                  <input required value={password} onChange={(e) => setPassword(e.target.value)} className={inputCls} placeholder="Min 6 chars" />
                </Field>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <Field label="City">
                  <select value={city} onChange={(e) => setCity(e.target.value)} className={inputCls}>
                    {CITIES.map((c) => <option key={c}>{c}</option>)}
                  </select>
                </Field>
                <Field label="Pickup Address">
                  <input value={address} onChange={(e) => setAddress(e.target.value)} className={inputCls} placeholder="Shop 4, Tariq Road" />
                </Field>
              </div>

              <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-[12px] text-blue-700 flex items-start gap-2">
                <Hash size={13} className="shrink-0 mt-0.5" />
                <span>An Account # (User ID) will be auto-generated. Shipper can log in with either <strong>Account #</strong> or <strong>Email</strong> + Password.</span>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <Button type="button" variant="ghost" disabled={submitting} onClick={() => setShowAddModal(false)}>Cancel</Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? <><RefreshCcw size={14} className="animate-spin" /> Creating... 85%</> : <><ShieldCheck size={14} /> Create Account</>}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {/* ── View Shipper Modal ── */}
      {selectedCust && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0" onClick={() => setSelectedCust(null)} />
          <Card className="p-6 w-full max-w-md relative z-10 animate-fadeUp space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display font-bold text-[#0A2342] text-[16px]">Shipper Account Card</h3>
              <button onClick={() => setSelectedCust(null)} className="text-slate-400 hover:text-slate-600"><X size={18} /></button>
            </div>
            <div className="space-y-2.5 text-sm text-slate-700 bg-slate-50 p-4 rounded-xl">
              {[
                ["Name",       selectedCust.name],
                ["Account #",  selectedCust.accNum || "—"],
                ["Email",      selectedCust.email  || "—"],
                ["Phone",      selectedCust.phone  || "—"],
                ["City",       selectedCust.city   || "—"],
                ["Address",    selectedCust.address || "—"],
                ["Orders",     selectedCust.orders || 0],
                ["COD Balance",selectedCust.cod || "Rs 0"],
              ].map(([label, val]) => (
                <div key={label} className="flex justify-between border-b border-slate-100 pb-2 last:border-0">
                  <span className="text-slate-400">{label}:</span>
                  <span className="font-semibold text-[#0A2342]">{val}</span>
                </div>
              ))}
            </div>
            <div className="flex justify-end">
              <Button variant="ghost" onClick={() => setSelectedCust(null)}>Close</Button>
            </div>
          </Card>
        </div>
      )}

      {previewShipper && (
        <ShipperPortalPreview
          shipper={previewShipper}
          shipments={shipments}
          pickups={pickups}
          invoices={invoices}
          tickets={tickets}
          onClose={closePreview}
        />
      )}

      {/* ── Edit Shipper Modal ── */}
      {editCust && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0" onClick={() => setEditCust(null)} />
          <Card className="p-6 w-full max-w-md relative z-10 animate-fadeUp space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display font-bold text-[#0A2342] text-[16px]">Edit Shipper Profile</h3>
              <button onClick={() => setEditCust(null)} className="text-slate-400 hover:text-slate-600"><X size={18} /></button>
            </div>
            <form onSubmit={handleEditSave} className="space-y-4">
              <Field label="Business Name">
                <input required value={editCust.name} onChange={(e) => setEditCust({ ...editCust, name: e.target.value })} className={inputCls} />
              </Field>
              <Field label="Email">
                <input required type="email" value={editCust.email || ""} onChange={(e) => setEditCust({ ...editCust, email: e.target.value })} className={inputCls} />
              </Field>
              <Field label="Phone">
                <input required value={editCust.phone} onChange={(e) => setEditCust({ ...editCust, phone: e.target.value })} className={inputCls} />
              </Field>
              <Field label="City">
                <select value={editCust.city} onChange={(e) => setEditCust({ ...editCust, city: e.target.value })} className={inputCls}>
                  {CITIES.map((c) => <option key={c}>{c}</option>)}
                </select>
              </Field>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <Button type="button" variant="ghost" onClick={() => setEditCust(null)}>Cancel</Button>
                <Button type="submit">Save Changes</Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
