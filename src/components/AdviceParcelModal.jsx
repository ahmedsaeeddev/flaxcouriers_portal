import React, { useContext, useState } from "react";
import { X, Package, User, MapPin, Weight, CreditCard, Zap } from "lucide-react";
import { AppContext } from "../context/AppContext";
import Card from "./ui/Card";
import Button from "./ui/Button";
import Field from "./ui/Card";
import { TPL_COURIERS, SHIPMENT_STATUSES } from "../lib/constants";

const CITIES = ["Karachi", "Lahore", "Islamabad", "Faisalabad", "Rawalpindi", "Multan", "Peshawar", "Quetta"];

export default function AdviceParcelModal({ isOpen, onClose }) {
  const { addShipment, customers, currentUser, currentShipper, userRole } = useContext(AppContext);
  const isAdmin = userRole === "admin";
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    customer: "",
    consignee: "",
    consigneePhone: "",
    address: "",
    city: "Karachi",
    weight: "1.0",
    codAmount: "0",
    courier: "self",
    rush: false,
  });

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!form.consignee || !form.consigneePhone || !form.address || !form.city) {
      setError("Please fill in all required fields.");
      return;
    }

    setSubmitting(true);
    try {
      const customer = customers.find((c) => c._docId === form.customer) || currentShipper;
      await addShipment({
        receiverName: form.consignee,
        receiverPhone: form.consigneePhone,
        receiverAddress: form.address,
        city: form.city,
        weight: parseFloat(form.weight) || 1,
        codAmount: parseFloat(form.codAmount) || 0,
        deliveryCharges: 0, // Will be calculated
        serviceType: form.rush ? "Express" : "Standard",
        senderName: customer?.name || currentUser?.displayName || "Admin",
        senderEmail: customer?.email || currentUser?.email || "",
        senderPhone: customer?.phone || "",
        senderAddress: customer?.address || "",
        originCity: "Karachi",
        instructions: form.rush ? "RUSH DELIVERY" : "",
      });
      onClose();
      setForm({
        customer: "",
        consignee: "",
        consigneePhone: "",
        address: "",
        city: "Karachi",
        weight: "1.0",
        codAmount: "0",
        courier: "self",
        rush: false,
      });
    } catch (err) {
      setError(err.message || "Failed to create shipment.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <Package size={20} className="text-[#0A2342]" />
            <h3 className="font-bold text-[#0A2342]">Advice Parcel</h3>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg">
              {error}
            </div>
          )}

          {isAdmin && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Customer</label>
              <select
                value={form.customer}
                onChange={(e) => handleChange("customer", e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              >
                <option value="">Select customer...</option>
                {customers.map((c) => (
                  <option key={c._docId} value={c._docId}>{c.name}</option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Consignee *</label>
              <input
                value={form.consignee}
                onChange={(e) => handleChange("consignee", e.target.value)}
                placeholder="Full name"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Phone *</label>
              <input
                value={form.consigneePhone}
                onChange={(e) => handleChange("consigneePhone", e.target.value)}
                placeholder="03XX-XXXXXXX"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Address *</label>
            <input
              value={form.address}
              onChange={(e) => handleChange("address", e.target.value)}
              placeholder="Full delivery address"
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">City *</label>
              <select
                value={form.city}
                onChange={(e) => handleChange("city", e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                required
              >
                {CITIES.map((city) => (
                  <option key={city} value={city}>{city}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Weight (kg)</label>
              <input
                type="number"
                step="0.1"
                min="0.1"
                value={form.weight}
                onChange={(e) => handleChange("weight", e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">COD Amount (PKR)</label>
              <input
                type="number"
                min="0"
                value={form.codAmount}
                onChange={(e) => handleChange("codAmount", e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Courier</label>
              <select
                value={form.courier}
                onChange={(e) => handleChange("courier", e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              >
                {TPL_COURIERS.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="rush"
              checked={form.rush}
              onChange={(e) => handleChange("rush", e.target.checked)}
              className="w-4 h-4 rounded border-slate-300"
            />
            <label htmlFor="rush" className="flex items-center gap-2 text-sm text-slate-700">
              <Zap size={14} className="text-amber-500" />
              Rush Delivery
            </label>
          </div>

          <div className="flex gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose} className="flex-1">
              Cancel
            </Button>
            <Button type="submit" disabled={submitting} className="flex-1 !bg-[#F4C430] !text-[#0A2342]">
              {submitting ? "Creating..." : "Create Parcel"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
