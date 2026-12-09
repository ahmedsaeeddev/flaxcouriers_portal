import React, { useContext, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2, Clock3, Mail, MapPin, MessageSquare, Phone, Send } from "lucide-react";
import { AppContext } from "../../context/AppContext";
import { db } from "../../firebase/firebase";
import { inputCls, COMPANY_ADDRESS, COMPANY_EMAIL, COMPANY_PHONES } from "../../lib/constants";
import SeoHead from "../../components/website/SeoHead";
import { Eyebrow, fieldFocusMotion, PrimaryLink, Reveal, StaggerGroup, StaggerItem } from "../../components/website/SiteUi";

export default function ContactPage() {
  const { settings } = useContext(AppContext) || {};
  const companyName = settings?.companyName || "Flax Couriers";
  const reduceMotion = useReducedMotion();
  const [form, setForm] = useState({ name: "", email: "", phone: "", subject: "", message: "" });
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    if (!form.name.trim() || !form.email.trim() || !form.message.trim()) {
      setError("Please fill in your name, email and message.");
      return;
    }

    setSending(true);
    try {
      await addDoc(collection(db, "contactMessages"), {
        ...form,
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
        subject: form.subject.trim() || "General inquiry",
        message: form.message.trim(),
        status: "New",
        createdAt: serverTimestamp(),
      });
      setSent(true);
      setForm({ name: "", email: "", phone: "", subject: "", message: "" });
    } catch (submitError) {
      console.error("Unable to submit contact message", submitError);
      setError("Could not send your message. Please try again or email us directly.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="overflow-hidden">
      <SeoHead
        title="Contact Flax Couriers"
        description="Contact Flax Couriers about courier rates, delivery coverage, COD services, shipper accounts, or shipment support."
      />

      <section className="bg-[#f3f0e9]">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[1fr_auto] lg:items-end lg:px-8 lg:py-24">
          <Reveal>
            <Eyebrow>Contact</Eyebrow>
            <h1 className="mt-5 max-w-4xl font-display text-4xl font-bold leading-[1.05] tracking-[-0.04em] text-[#102642] sm:text-5xl lg:text-6xl">
              Have a parcel question?<br /><span className="text-[#bc8500]">Let’s sort it out.</span>
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-slate-600">
              Ask about a delivery, your route, COD, or getting started with a shipper account.
            </p>
          </Reveal>
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, rotate: -8, scale: 0.9 }}
            whileInView={{ opacity: 1, rotate: 0, scale: 1 }}
            viewport={{ once: true }}
            transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 100, damping: 15 }}
            className="hidden h-24 w-24 place-items-center rounded-full border border-[#102642]/20 text-[#102642] lg:grid"
          >
            <motion.div animate={reduceMotion ? undefined : { rotate: [0, -6, 6, 0] }} transition={{ duration: 5, repeat: Infinity }}>
              <MessageSquare size={29} strokeWidth={1.4} />
            </motion.div>
          </motion.div>
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-12 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[0.8fr_1.2fr] lg:px-8">
        <div>
          <Reveal>
            <Eyebrow>Reach us directly</Eyebrow>
            <h2 className="mt-4 font-display text-2xl font-bold text-[#102642]">The details</h2>
            <p className="mt-3 max-w-sm text-sm leading-6 text-slate-600">Choose a contact method, or send a note using the form. Include a tracking number if your question is about a parcel.</p>
          </Reveal>

          <StaggerGroup className="mt-7 border-y border-[#102642]/15">
            <StaggerItem>
              <div className="flex gap-4 border-b border-[#102642]/10 py-5">
                <MapPin size={18} className="mt-0.5 shrink-0 text-amber-700" />
                <div><h3 className="text-xs font-bold uppercase tracking-[0.12em] text-slate-500">Office</h3><p className="mt-1.5 text-sm leading-6 text-[#102642]">{COMPANY_ADDRESS}</p></div>
              </div>
            </StaggerItem>
            <StaggerItem>
              <div className="flex gap-4 border-b border-[#102642]/10 py-5">
                <Phone size={18} className="mt-0.5 shrink-0 text-amber-700" />
                <div><h3 className="text-xs font-bold uppercase tracking-[0.12em] text-slate-500">Phone</h3><div className="mt-1.5 space-y-1 text-sm text-[#102642]">{COMPANY_PHONES.map((phone) => <a key={phone} className="block hover:text-amber-700" href={`tel:${phone.replace(/[^\d+]/g, "")}`}>{phone}</a>)}</div></div>
              </div>
            </StaggerItem>
            <StaggerItem>
              <div className="flex gap-4 border-b border-[#102642]/10 py-5">
                <Mail size={18} className="mt-0.5 shrink-0 text-amber-700" />
                <div><h3 className="text-xs font-bold uppercase tracking-[0.12em] text-slate-500">Email</h3><a className="mt-1.5 block text-sm text-[#102642] hover:text-amber-700" href={`mailto:${COMPANY_EMAIL}`}>{COMPANY_EMAIL}</a></div>
              </div>
            </StaggerItem>
            <StaggerItem>
              <div className="flex gap-4 py-5">
                <Clock3 size={18} className="mt-0.5 shrink-0 text-amber-700" />
                <div><h3 className="text-xs font-bold uppercase tracking-[0.12em] text-slate-500">Working hours</h3><p className="mt-1.5 text-sm text-[#102642]">Monday–Saturday, 9:00 AM–10:00 PM</p></div>
              </div>
            </StaggerItem>
          </StaggerGroup>

          <Reveal delay={0.15}>
            <Link to="/tracking" className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-[#102642] hover:text-amber-700">Looking for a parcel update? Track it here <ArrowRight size={14} /></Link>
          </Reveal>
        </div>

        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 22 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 75, damping: 18 }}
          className="rounded-[1.75rem] bg-white p-6 shadow-[0_24px_70px_-45px_rgba(16,38,66,.5)] ring-1 ring-[#102642]/[0.07] sm:p-9"
        >
          <AnimatePresence mode="wait" initial={false}>
            {sent ? (
              <motion.div
                key="sent"
                initial={reduceMotion ? false : { opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
                transition={{ duration: reduceMotion ? 0 : 0.25 }}
                className="flex min-h-[430px] flex-col items-center justify-center text-center"
              >
                <motion.span
                  initial={reduceMotion ? false : { scale: 0.6, rotate: -18 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 150, damping: 12 }}
                  className="grid h-16 w-16 place-items-center rounded-full bg-[#e8f1e9] text-emerald-700"
                >
                  <CheckCircle2 size={30} />
                </motion.span>
                <h2 className="mt-5 font-display text-2xl font-bold text-[#102642]">Thanks for reaching out.</h2>
                <p className="mt-2 max-w-sm text-sm leading-6 text-slate-600">Your message is with our team. We’ll use the contact details you supplied to follow up.</p>
                <button type="button" onClick={() => setSent(false)} className="mt-6 border-b border-amber-500 pb-1 text-sm font-bold text-[#102642]">Send another message</button>
              </motion.div>
            ) : (
              <motion.form key="form" onSubmit={handleSubmit} initial={reduceMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={reduceMotion ? undefined : { opacity: 0 }} className="space-y-4">
                <div className="mb-6 flex items-start justify-between gap-5 border-b border-slate-100 pb-5">
                  <div><h2 className="font-display text-xl font-bold text-[#102642]">Write to {companyName}</h2><p className="mt-1 text-sm text-slate-500">Fields marked * are required.</p></div>
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#f3f0e9] text-[#102642]"><MessageSquare size={18} /></span>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-xs font-bold text-slate-700">Full name *
                    <motion.input required autoComplete="name" value={form.name} onChange={update("name")} whileFocus={reduceMotion ? undefined : fieldFocusMotion} className={`mt-2 ${inputCls}`} placeholder="Your name" />
                  </label>
                  <label className="block text-xs font-bold text-slate-700">Email *
                    <motion.input required type="email" autoComplete="email" value={form.email} onChange={update("email")} whileFocus={reduceMotion ? undefined : fieldFocusMotion} className={`mt-2 ${inputCls}`} placeholder="you@company.com" />
                  </label>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-xs font-bold text-slate-700">Phone
                    <motion.input autoComplete="tel" value={form.phone} onChange={update("phone")} whileFocus={reduceMotion ? undefined : fieldFocusMotion} className={`mt-2 ${inputCls}`} placeholder="03xx xxxxxxx" />
                  </label>
                  <label className="block text-xs font-bold text-slate-700">Subject
                    <motion.input value={form.subject} onChange={update("subject")} whileFocus={reduceMotion ? undefined : fieldFocusMotion} className={`mt-2 ${inputCls}`} placeholder="Rates, account, delivery..." />
                  </label>
                </div>
                <label className="block text-xs font-bold text-slate-700">Message *
                  <motion.textarea required rows={6} value={form.message} onChange={update("message")} whileFocus={reduceMotion ? undefined : fieldFocusMotion} className={`mt-2 resize-y ${inputCls}`} placeholder="What can we help with?" />
                </label>
                <AnimatePresence>
                  {error && <motion.p key="error" role="alert" initial={reduceMotion ? false : { opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={reduceMotion ? undefined : { opacity: 0, height: 0 }} className="overflow-hidden rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</motion.p>}
                </AnimatePresence>
                <motion.button
                  type="submit"
                  disabled={sending}
                  whileHover={reduceMotion || sending ? undefined : { y: -2 }}
                  whileTap={reduceMotion || sending ? undefined : { scale: 0.99 }}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#102642] px-5 py-3.5 text-sm font-bold text-white transition hover:bg-[#23466b] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Send size={15} />{sending ? "Sending..." : "Send message"}
                </motion.button>
                <p className="text-center text-xs text-slate-500">Your details will only be used to respond to this inquiry.</p>
              </motion.form>
            )}
          </AnimatePresence>
        </motion.div>
      </section>
    </div>
  );
}
