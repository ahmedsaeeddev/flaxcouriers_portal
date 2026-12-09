import React, { useContext, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { AlertCircle, ArrowRight, Building2, CheckCircle2, Mail, MapPin, Phone, RefreshCw, UserPlus } from "lucide-react";
import { AppContext } from "../../context/AppContext";
import { db } from "../../firebase/firebase";
import { inputCls } from "../../lib/constants";
import SeoHead from "../../components/website/SeoHead";
import { Eyebrow, fieldFocusMotion, Reveal } from "../../components/website/SiteUi";

const CITIES = ["Karachi", "Lahore", "Islamabad", "Faisalabad", "Multan", "Peshawar", "Quetta", "Gujrat", "Khairpur", "Sialkot", "Rawalpindi", "Other"];

export default function SignupPage() {
  const { settings } = useContext(AppContext) || {};
  const companyName = settings?.companyName || "Flax Couriers";
  const reduceMotion = useReducedMotion();
  const [form, setForm] = useState({ name: "", company: "", email: "", phone: "", city: "Karachi", message: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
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
    } catch (submitError) {
      console.error("Unable to submit shipper account request", submitError);
      setError("We couldn't submit your request. Please try again or contact our team directly.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <SeoHead
        title="Request a Shipper Account"
        description="Request a Flax Couriers shipper account. Share your business and contact details so the team can follow up about account access."
        noindex
      />
      <section className="overflow-hidden bg-[#f3f0e9]">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[0.85fr_1.15fr] lg:items-center lg:px-8">
          <Reveal>
            <Eyebrow>Shipper accounts</Eyebrow>
            <h1 className="mt-5 max-w-xl font-display text-4xl font-bold leading-[1.05] tracking-[-0.04em] text-[#102642] sm:text-5xl">Tell us what you ship.</h1>
            <p className="mt-5 max-w-lg text-base leading-7 text-slate-600">Share a few details and the {companyName} team will get back to you about setting up a shipper account.</p>
            <div className="mt-8 space-y-4">
              {[
                "Your contact details",
                "Your business and city",
                "A note about your shipping needs",
              ].map((text, index) => (
                <motion.div
                  key={text}
                  initial={reduceMotion ? false : { opacity: 0, x: -12 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: reduceMotion ? 0 : index * 0.12 }}
                  className="flex items-center gap-3 text-sm font-medium text-slate-600"
                >
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-[#102642] text-[10px] font-bold text-amber-300">0{index + 1}</span>{text}
                </motion.div>
              ))}
            </div>
            <p className="mt-8 text-sm text-slate-500">Already have an account? <Link to="/login" className="font-bold text-[#102642] underline decoration-amber-500 underline-offset-4">Sign in</Link></p>
          </Reveal>

          <Reveal delay={0.1}>
            <AnimatePresence mode="wait" initial={false}>
            {done ? (
              <motion.div
                key="success"
                initial={reduceMotion ? false : { opacity: 0, y: 15, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
                transition={{ duration: reduceMotion ? 0 : 0.25 }}
                className="rounded-[1.75rem] bg-white p-7 text-center shadow-[0_24px_70px_-45px_rgba(16,38,66,.5)] ring-1 ring-[#102642]/[0.07] sm:p-10"
              >
                <motion.span
                  initial={reduceMotion ? false : { scale: 0.6, rotate: -18 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 150, damping: 12 }}
                  className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[#e8f1e9] text-emerald-700"
                >
                  <CheckCircle2 size={30} />
                </motion.span>
                <h2 className="mt-5 font-display text-2xl font-bold text-[#102642]">Thanks, {form.name.split(" ")[0]}.</h2>
                <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-slate-600">
                  Your account request is with our team. We’ll follow up at <strong className="text-[#102642]">{form.email}</strong>.
                </p>
                <div className="mt-7 flex flex-wrap justify-center gap-3">
                  <Link to="/" className="rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold text-[#102642] hover:bg-slate-50">Back to home</Link>
                  <Link to="/login" className="inline-flex items-center gap-2 rounded-xl bg-[#102642] px-4 py-3 text-sm font-bold text-white hover:bg-[#183b61]">Go to login <ArrowRight size={14} /></Link>
                </div>
              </motion.div>
            ) : (
              <motion.form
                key="form"
                onSubmit={submit}
                initial={reduceMotion ? false : { opacity: 0, x: 22 }}
                animate={{ opacity: 1, x: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, x: -12 }}
                transition={{ duration: reduceMotion ? 0 : 0.28 }}
                className="rounded-[1.75rem] bg-white p-6 shadow-[0_24px_70px_-45px_rgba(16,38,66,.5)] ring-1 ring-[#102642]/[0.07] sm:p-8"
              >
                <div className="flex items-center gap-3 border-b border-slate-100 pb-5">
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-amber-100 text-amber-700"><UserPlus size={20} /></span>
                  <div><h2 className="font-display text-xl font-extrabold text-[#102642]">Request shipper access</h2><p className="mt-1 text-xs text-slate-500">Fields marked * are required.</p></div>
                </div>

                <div className="mt-6 space-y-4">
                  <AnimatePresence>
                    {error && <motion.div role="alert" initial={reduceMotion ? false : { opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={reduceMotion ? undefined : { opacity: 0, height: 0 }} className="flex items-start gap-2.5 overflow-hidden rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"><AlertCircle size={16} className="mt-0.5 shrink-0" />{error}</motion.div>}
                  </AnimatePresence>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block text-xs font-bold text-slate-700">Full name *
                      <motion.input required autoComplete="name" value={form.name} onChange={update("name")} whileFocus={reduceMotion ? undefined : fieldFocusMotion} className={`mt-2 ${inputCls}`} placeholder="Your name" />
                    </label>
                    <label className="block text-xs font-bold text-slate-700">Business name
                      <span className="relative mt-2 block">
                        <Building2 size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <motion.input autoComplete="organization" value={form.company} onChange={update("company")} whileFocus={reduceMotion ? undefined : fieldFocusMotion} className={`${inputCls} pl-10`} placeholder="Store or company" />
                      </span>
                    </label>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block text-xs font-bold text-slate-700">Email address *
                      <span className="relative mt-2 block">
                        <Mail size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <motion.input required type="email" autoComplete="email" value={form.email} onChange={update("email")} whileFocus={reduceMotion ? undefined : fieldFocusMotion} className={`${inputCls} pl-10`} placeholder="you@company.com" />
                      </span>
                    </label>
                    <label className="block text-xs font-bold text-slate-700">Phone / WhatsApp *
                      <span className="relative mt-2 block">
                        <Phone size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <motion.input required autoComplete="tel" value={form.phone} onChange={update("phone")} whileFocus={reduceMotion ? undefined : fieldFocusMotion} className={`${inputCls} pl-10`} placeholder="03xx xxxxxxx" />
                      </span>
                    </label>
                  </div>
                  <label className="block text-xs font-bold text-slate-700">City
                    <span className="relative mt-2 block">
                      <MapPin size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                      <motion.select value={form.city} onChange={update("city")} whileFocus={reduceMotion ? undefined : fieldFocusMotion} className={`${inputCls} pl-10`}>
                        {CITIES.map((city) => <option key={city} value={city}>{city}</option>)}
                      </motion.select>
                    </span>
                  </label>
                  <label className="block text-xs font-bold text-slate-700">How can we help?
                    <motion.textarea rows={4} value={form.message} onChange={update("message")} whileFocus={reduceMotion ? undefined : fieldFocusMotion} className={`mt-2 resize-y ${inputCls}`} placeholder="Tell us about your shipping needs or questions." />
                  </label>
                  <motion.button type="submit" disabled={loading} whileHover={reduceMotion || loading ? undefined : { y: -2 }} whileTap={reduceMotion || loading ? undefined : { scale: 0.99 }} className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#102642] px-5 py-3.5 text-sm font-bold text-white transition hover:bg-[#23466b] disabled:cursor-not-allowed disabled:opacity-60">
                    {loading ? <><RefreshCw size={15} className="animate-spin" /> Submitting request...</> : <>Submit account request <ArrowRight size={15} /></>}
                  </motion.button>
                  <p className="text-center text-xs text-slate-500">Your information is sent to our team to review this request.</p>
                </div>
              </motion.form>
            )}
            </AnimatePresence>
          </Reveal>
        </div>
      </section>
    </div>
  );
}
