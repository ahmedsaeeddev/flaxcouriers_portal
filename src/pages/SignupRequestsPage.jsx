import React, { useState, useEffect, useContext } from "react";
import { collection, query, orderBy, onSnapshot, doc, updateDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../firebase/firebase";
import { AppContext } from "../context/AppContext";
import { createUserWithEmailAndPassword } from "firebase/auth";
import { secondaryAuth } from "../firebase/firebase";
import {
  UserPlus, Mail, Phone, Building2, MapPin, Clock, CheckCircle2,
  XCircle, Eye, RefreshCcw, AlertCircle, KeyRound, Trash2
} from "lucide-react";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import { inputCls } from "../lib/constants";

const STATUS_STYLES = {
  Pending:   { bg: "bg-amber-50",   text: "text-amber-700",   border: "border-amber-200" },
  Approved:  { bg: "bg-emerald-50", text: "text-emerald-700", border: "border-emerald-200" },
  Rejected:  { bg: "bg-red-50",     text: "text-red-700",     border: "border-red-200" },
};

export default function SignupRequestsPage() {
  const { addShipper } = useContext(AppContext);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("Pending");
  const [selected, setSelected] = useState(null);
  const [acting, setActing] = useState(null); // request id being processed
  const [error, setError] = useState("");
  const [password, setPassword] = useState("FlaxStore@2026");
  const [createdCreds, setCreatedCreds] = useState(null);

  useEffect(() => {
    const q = query(collection(db, "signupRequests"), orderBy("createdAt", "desc"));
    const unsub = onSnapshot(q, (snap) => {
      setRequests(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      setLoading(false);
    }, () => setLoading(false));
    return unsub;
  }, []);

  const filtered = requests.filter((r) => !filter || r.status === filter);
  const counts = {
    All: requests.length,
    Pending: requests.filter((r) => r.status === "Pending").length,
    Approved: requests.filter((r) => r.status === "Approved").length,
    Rejected: requests.filter((r) => r.status === "Rejected").length,
  };

  const setStatus = async (req, status) => {
    try {
      await updateDoc(doc(db, "signupRequests", req.id), { status, reviewedAt: serverTimestamp() });
    } catch (e) { /* ignore */ }
  };

  const approve = async (req) => {
    if (!req.email) { setError("Request has no email — cannot create account."); return; }
    setActing(req.id);
    setError("");
    try {
      const cred = await createUserWithEmailAndPassword(secondaryAuth, req.email, password);
      const accNum = "57" + Math.floor(1000 + Math.random() * 8999);
      await addShipper({
        name: req.name || req.company || req.email,
        accNum,
        email: req.email,
        phone: req.phone || "",
        city: req.city || "",
        company: req.company || "",
        userId: cred.user.uid,
      });
      await setStatus(req, "Approved");
      setCreatedCreds({ email: req.email, password, accNum });
      setSelected(null);
    } catch (e) {
      setError(`Approval failed: ${e.code === "auth/email-already-in-use" ? "Email already has an account." : e.message}`);
    } finally {
      setActing(null);
    }
  };

  const reject = async (req) => {
    setActing(req.id);
    await setStatus(req, "Rejected");
    setSelected(null);
    setActing(null);
  };

  const fmtDate = (ts) => {
    if (!ts) return "—";
    const d = ts.toDate ? ts.toDate() : new Date(ts);
    return d.toLocaleString("en-PK", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  };

  return (
    <div className="p-3 lg:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-[#0A2342]">Signup Requests</h2>
          <p className="text-slate-500 text-xs mt-0.5">Review shipper account applications from the website</p>
        </div>
        <div className="flex gap-1.5 flex-wrap">
          {["Pending", "Approved", "Rejected", "All"].map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                filter === f ? "bg-[#0A2342] text-white" : "bg-white border border-slate-200 text-slate-600 hover:border-[#F4C430]"
              }`}
            >
              {f} ({counts[f]})
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2.5 bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-[13px]">
          <AlertCircle size={15} className="shrink-0" />{error}
        </div>
      )}

      {createdCreds && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 text-[13px] text-emerald-800 flex items-center justify-between gap-3">
          <span>Account created for <b>{createdCreds.email}</b> — Acc# <b>{createdCreds.accNum}</b> · temp password: <code className="bg-white px-2 py-0.5 rounded border">{createdCreds.password}</code></span>
          <button onClick={() => setCreatedCreds(null)} className="text-emerald-600 hover:text-emerald-800"><XCircle size={16} /></button>
        </div>
      )}

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 text-slate-400 gap-3">
          <div className="w-64">
            <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden mb-2">
              <div 
                className="h-full bg-[#F4C430] animate-pulse"
                style={{ width: '55%' }}
              />
            </div>
            <p className="text-center text-sm">Loading requests... 55%</p>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <Card className="!p-12 text-center">
          <UserPlus size={36} className="mx-auto text-slate-300 mb-3" />
          <p className="text-slate-500 font-medium">No {filter === "All" ? "" : filter.toLowerCase()} signup requests</p>
          <p className="text-slate-400 text-xs mt-1">Requests submitted via the website will appear here.</p>
        </Card>
      ) : (
        <Card className="!p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  {["Name", "Company", "Contact", "City", "Source", "Submitted", "Status", "Actions"].map((h) => (
                    <th key={h} className="px-4 py-3 text-left text-[11px] font-bold text-slate-500 uppercase tracking-wide">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="px-4 py-3 font-semibold text-[#0A2342]">{r.name || "—"}</td>
                    <td className="px-4 py-3 text-slate-600">{r.company || "—"}</td>
                    <td className="px-4 py-3">
                      <div className="text-xs text-slate-600">{r.email}</div>
                      <div className="text-[11px] text-slate-400">{r.phone}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{r.city || "—"}</td>
                    <td className="px-4 py-3 text-[11px] text-slate-400 capitalize">{r.source || "—"}</td>
                    <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">{fmtDate(r.createdAt)}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border ${STATUS_STYLES[r.status] || STATUS_STYLES.Pending.bg + " " + STATUS_STYLES.Pending.text + " " + STATUS_STYLES.Pending.border}`}>
                        <Clock size={10} />{r.status || "Pending"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <Button variant="ghost" className="!px-2.5 !py-1.5 !text-xs" onClick={() => setSelected(r)}>
                        <Eye size={13} /> Review
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Review modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm" onClick={() => !acting && setSelected(null)}>
          <div className="glass rounded-2xl w-full max-w-lg overflow-hidden animate-fadeUp" onClick={(e) => e.stopPropagation()}>
            <div className="bg-gradient-to-r from-[#0A2342] to-[#12315c] px-6 py-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <UserPlus size={18} className="text-[#F4C430]" />
                <span className="font-display font-bold text-sm">Signup Request</span>
              </div>
              <button onClick={() => !acting && setSelected(null)} className="text-white/60 hover:text-white"><XCircle size={18} /></button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3 text-sm">
                {[
                  ["Name", selected.name], ["Company", selected.company],
                  ["Email", selected.email], ["Phone", selected.phone],
                  ["City", selected.city], ["Submitted", fmtDate(selected.createdAt)],
                ].map(([k, v]) => (
                  <div key={k} className="bg-slate-50 rounded-xl px-3 py-2.5">
                    <div className="text-[10px] font-bold text-slate-400 uppercase">{k}</div>
                    <div className="font-semibold text-[#0A2342] mt-0.5 truncate">{v || "—"}</div>
                  </div>
                ))}
              </div>
              {selected.message && (
                <div className="bg-slate-50 rounded-xl px-4 py-3 text-sm text-slate-600">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Message</span>
                  {selected.message}
                </div>
              )}

              {selected.status === "Pending" && (
                <div className="space-y-3 pt-1 border-t border-slate-100">
                  <div>
                    <label className="text-[11px] font-bold text-slate-500 uppercase">Temporary Password for new account</label>
                    <div className="relative mt-1">
                      <KeyRound size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input value={password} onChange={(e) => setPassword(e.target.value)} className={`${inputCls} pl-9`} />
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button onClick={() => approve(selected)} disabled={!!acting} className="flex-1 !bg-emerald-600 !text-white hover:!bg-emerald-700">
                      {acting === selected.id ? <RefreshCcw size={14} className="animate-spin" /> : <><CheckCircle2 size={14} /> Approve & Create Account</>}
                    </Button>
                    <Button onClick={() => reject(selected)} disabled={!!acting} variant="secondary" className="!text-red-600 !border-red-200 hover:!bg-red-50">
                      <XCircle size={14} /> Reject
                    </Button>
                  </div>
                </div>
              )}

              {selected.status !== "Pending" && (
                <div className={`text-center py-3 rounded-xl text-sm font-bold ${
                  selected.status === "Approved" ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
                }`}>
                  {selected.status === "Approved" ? "✓ Account approved" : "✕ Request rejected"}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
