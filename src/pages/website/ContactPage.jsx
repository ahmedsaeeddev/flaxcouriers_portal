import React, { useContext, useState } from "react";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { db } from "../../firebase/firebase";
import {
  MapPin, Phone, Mail, Clock, Send, CheckCircle2, MessageSquare,
} from "lucide-react";
import { AppContext } from "../../context/AppContext";
import { inputCls } from "../../lib/constants";

const CONTACT_CARDS = [
  { icon: MapPin, title: "Head Office", desc: "Office # 431/C, Tariq Road, PECHS Block # 2, Liberty Signal, Near Jama Masjid Al-Mamoor, Karachi" },
  { icon: Phone, title: "Phone", desc: "+92 31-1234-8744 · +92 341-7901147" },
  { icon: Mail, title: "Email", desc: "flaxcouriers@gmail.com" },
  { icon: Clock, title: "Working Hours", desc: "Mon–Sat, 9:00 AM – 10:00 PM" },
];

export default function ContactPage() {
  const { settings, profile } = useContext(AppContext) || {};
  const NAVY = settings?.primaryColor || "#0A2342";
  const YELLOW = settings?.accentColor || "#F4C430";

  const [form, setForm] = useState({ name: "", email: "", phone: "", subject: "", message: "" });
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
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
    } catch (err) {
      setError("Could not send your message. Please try again or email us directly.");
    } finally {
      setSending(false);
    }
  };

  const cards = CONTACT_CARDS.map((c) => ({
    ...c,
    desc: c.title === "Head Office" ? (profile?.address || c.desc)
      : c.title === "Phone" ? (profile?.phone || c.desc)
      : c.title === "Email" ? (profile?.email || c.desc)
      : c.desc,
  }));

  return (
    <div>
      {/* Hero */}
      <section className="py-20 text-white" style={{ background: `linear-gradient(135deg, ${NAVY} 0%, #123566 60%, #081b36 100%)` }}>
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <span className="text-[11px] font-bold uppercase tracking-[0.25em]" style={{ color: YELLOW }}>Contact Us</span>
          <h1 className="mt-4 max-w-3xl font-display text-4xl font-extrabold leading-tight sm:text-5xl">
            We're here to help your shipments move
          </h1>
          <p className="mt-5 max-w-2xl text-[15px] leading-relaxed text-white/65">
            Questions about rates, coverage, COD settlement or API integration? Reach our team any way you like.
          </p>
        </div>
      </section>

      {/* Contact cards + form */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {cards.map((c) => (
            <div key={c.title} className="glass rounded-3xl p-6 text-center">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-lg" style={{ background: NAVY }}>
                <c.icon size={20} />
              </span>
              <h3 className="mt-4 font-display text-[14px] font-bold text-[#0A2342]">{c.title}</h3>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-slate-500">{c.desc}</p>
            </div>
          ))}
        </div>

        <div className="mt-12 grid gap-8 lg:grid-cols-[1fr_1.2fr]">
          {/* Info panel */}
          <div className="glass rounded-[28px] p-8">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl text-white" style={{ background: NAVY }}>
                <MessageSquare size={20} />
              </span>
              <div>
                <h2 className="font-display text-xl font-extrabold text-[#0A2342]">Send us a message</h2>
                <p className="text-[12px] text-slate-500">We usually reply within a few hours.</p>
              </div>
            </div>
            <ul className="mt-6 space-y-4 text-[13px] text-slate-600">
              <li className="flex gap-3"><CheckCircle2 size={16} className="mt-0.5 shrink-0" style={{ color: NAVY }} /> Quote requests answered within 2 business hours</li>
              <li className="flex gap-3"><CheckCircle2 size={16} className="mt-0.5 shrink-0" style={{ color: NAVY }} /> Dedicated account managers for volume shippers</li>
              <li className="flex gap-3"><CheckCircle2 size={16} className="mt-0.5 shrink-0" style={{ color: NAVY }} /> 24/7 helpline for active shipment issues</li>
              <li className="flex gap-3"><CheckCircle2 size={16} className="mt-0.5 shrink-0" style={{ color: NAVY }} /> Onboarding support for API integration</li>
            </ul>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="glass rounded-[28px] p-8">
            {sent ? (
              <div className="flex h-full flex-col items-center justify-center py-10 text-center">
                <span className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                  <CheckCircle2 size={32} />
                </span>
                <h3 className="mt-4 font-display text-lg font-bold text-[#0A2342]">Message sent!</h3>
                <p className="mt-1 text-sm text-slate-500">Thanks for reaching out — we'll get back to you shortly.</p>
                <button type="button" onClick={() => setSent(false)} className="mt-5 text-sm font-semibold" style={{ color: NAVY }}>
                  Send another message
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-[12px] font-semibold text-slate-600">
                    Full name *
                    <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={`mt-1.5 ${inputCls}`} placeholder="Your name" />
                  </label>
                  <label className="block text-[12px] font-semibold text-slate-600">
                    Email *
                    <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={`mt-1.5 ${inputCls}`} placeholder="you@company.com" />
                  </label>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-[12px] font-semibold text-slate-600">
                    Phone
                    <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={`mt-1.5 ${inputCls}`} placeholder="03xx xxxxxxx" />
                  </label>
                  <label className="block text-[12px] font-semibold text-slate-600">
                    Subject
                    <input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className={`mt-1.5 ${inputCls}`} placeholder="e.g. Rate quote" />
                  </label>
                </div>
                <label className="block text-[12px] font-semibold text-slate-600">
                  Message *
                  <textarea required rows={5} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className={`mt-1.5 resize-none ${inputCls}`} placeholder="How can we help?" />
                </label>
                {error && <p role="alert" className="rounded-xl bg-red-50 px-3.5 py-2.5 text-[13px] text-red-700">{error}</p>}
                <button
                  type="submit"
                  disabled={sending}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-2xl px-6 py-3.5 text-sm font-bold text-white shadow-xl transition hover:brightness-105 disabled:opacity-50"
                  style={{ background: NAVY }}
                >
                  <Send size={15} /> {sending ? "Sending..." : "Send Message"}
                </button>
              </div>
            )}
          </form>
        </div>
      </section>
    </div>
  );
}
