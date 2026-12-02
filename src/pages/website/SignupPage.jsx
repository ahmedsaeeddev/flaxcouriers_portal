import React, { useState, useContext } from "react";
import { Link } from "react-router-dom";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../../firebase/firebase";
import { AppContext } from "../../context/AppContext";
import { UserPlus, Mail, Phone, Building2, MapPin, CheckCircle2, ArrowRight, AlertCircle, RefreshCcw } from "lucide-react";
import Button from "../../components/ui/Button";
import Field from "../../components/ui/Field";
import { inputCls } from "../../lib/constants";

const CITIES = ["Karachi","Lahore","Islamabad","Faisalabad","Multan","Peshawar","Quetta","Gujrat","Khairpur","Sialkot","Rawalpindi","Other"];

export default function SignupPage() {
  const { settings } = useContext(AppContext);
  const [form, setForm] = useState({
    name: "", company: "", email: "", phone: "", city: "Karachi", message: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim() || !form.phone.trim()) {
      setError("Name, email and phone are required.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      setError("Please enter a valid email address.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      await addDoc(collection(db, "signupRequests"), {
        ...form,
        email: form.email.trim().toLowerCase(),
        status: "Pending",
        source: "website",
        createdAt: serverTimestamp(),
      });
      setDone(true);
    } catch (err) {
      setError("Failed to submit request. Please try again or call us directly.");
    } finally {
      setLoading(false);
    }
  };

  if (done) {
    return (
      <div className="min-h-screen flex items-center justify-center px-6 bg-[#F8F9FA]">
        <div className="glass rounded-3xl p-10 max-w-md w-full text-center space-y-5 animate-fadeUp">
          <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle2 size={32} />
          </div>
          <div>
            <h2 className="font-display text-xl font-bold text-[#0A2342]">Request received!</h2>
            <p className="text-slate-500 text-sm mt-2">
              Thanks {form.name.split(" ")[0]} — our team will review your shipper account request and contact you at{" "}
              <span className="font-semibold">{form.email}</span> shortly.
            </p>
          </div>
          <div className="flex gap-3 justify-center">
            <Link to="/"><Button variant="secondary" className="!rounded-xl">Back to Home</Button></Link>
            <Link to="/login"><Button className="!rounded-xl !bg-[#0A2342] !text-white">Go to Login</Button></Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F9FA] px-6 py-12">
      <div className="max-w-xl mx-auto">
        <Link to="/" className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-[#0A2342] mb-8 transition-colors">
          ← Back to website
        </Link>

        <div className="glass rounded-3xl overflow-hidden animate-fadeUp">
          <div className="bg-gradient-to-r from-[#0A2342] to-[#12315c] px-8 py-7 text-white">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-white/10 flex items-center justify-center">
                <UserPlus size={22} className="text-[#F4C430]" />
              </div>
              <div>
                <h1 className="font-display font-bold text-lg">Open a Shipper Account</h1>
                <p className="text-white/60 text-xs mt-0.5">Request access to {settings.companyName || "Flax Couriers"} portal</p>
              </div>
            </div>
          </div>

          <form onSubmit={submit} className="p-8 space-y-4">
            {error && (
              <div className="flex items-center gap-2.5 bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-[13px]">
                <AlertCircle size={15} className="shrink-0" />{error}
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="Full Name *">
                <input required value={form.name} onChange={set("name")} className={inputCls} placeholder="Your name" />
              </Field>
              <Field label="Company / Store Name">
                <div className="relative">
                  <Building2 size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input value={form.company} onChange={set("company")} className={`${inputCls} pl-10`} placeholder="Business name" />
                </div>
              </Field>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="Email Address *">
                <div className="relative">
                  <Mail size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input type="email" required value={form.email} onChange={set("email")} className={`${inputCls} pl-10`} placeholder="you@company.com" />
                </div>
              </Field>
              <Field label="Phone / WhatsApp *">
                <div className="relative">
                  <Phone size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input required value={form.phone} onChange={set("phone")} className={`${inputCls} pl-10`} placeholder="03xx xxxxxxx" />
                </div>
              </Field>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="City">
                <div className="relative">
                  <MapPin size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <select value={form.city} onChange={set("city")} className={`${inputCls} pl-10`}>
                    {CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </Field>
              <Field label="Estimated Monthly Parcels">
                <select className={inputCls} defaultValue="10-50">
                  <option value="1-10">1 – 10</option>
                  <option value="10-50">10 – 50</option>
                  <option value="50-200">50 – 200</option>
                  <option value="200+">200+</option>
                </select>
              </Field>
            </div>

            <Field label="Anything we should know?">
              <textarea rows={3} value={form.message} onChange={set("message")} className={inputCls} placeholder="Business type, integration needs, special requirements…" />
            </Field>

            <Button type="submit" disabled={loading} className="w-full !py-3 !rounded-xl !bg-[#0A2342] !text-white hover:!bg-[#12315c]">
              {loading ? <RefreshCcw size={16} className="animate-spin" /> : <>Submit Account Request <ArrowRight size={16} /></>}
            </Button>

            <p className="text-center text-[11px] text-slate-400">
              Already have an account? <Link to="/login" className="font-semibold text-[#0A2342] hover:text-[#F4C430]">Sign in</Link>
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}
