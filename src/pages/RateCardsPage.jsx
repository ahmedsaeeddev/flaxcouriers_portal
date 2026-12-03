import React, { useContext, useState } from "react";
import { Plus, Edit, Trash2, X, Save } from "lucide-react";
import TableShell from "../components/ui/TableShell";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import Field from "../components/ui/Field";
import { AppContext } from "../context/AppContext";
import { inputCls } from "../lib/constants";

const CITIES = ["Karachi", "Lahore", "Islamabad", "Faisalabad", "Multan", "Peshawar", "Quetta", "Gujrat", "Khairpur", "Sialkot", "Rawalpindi"];
const SERVICE_TYPES = ["Standard", "Express", "Overnight", "Same Day", "Logistics"];

export default function RateCardsPage({ go }) {
  const { rateCards, addRateCard, updateRateCard, deleteRateCard } = useContext(AppContext);
  const [searchValue, setSearchValue] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editingCard, setEditingCard] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Form fields
  const [name, setName] = useState("");
  const [zone, setZone] = useState("Karachi");
  const [minWeight, setMinWeight] = useState("0");
  const [maxWeight, setMaxWeight] = useState("999");
  const [serviceType, setServiceType] = useState("Standard");
  const [baseRate, setBaseRate] = useState("200");
  const [weightPerKgRate, setWeightPerKgRate] = useState("60");
  const [codFeePercent, setCodFeePercent] = useState("1.5");
  const [codFeeMin, setCodFeeMin] = useState("30");
  const [returnCharge, setReturnCharge] = useState("150");
  const [reattemptCharge, setReattemptCharge] = useState("100");
  const [active, setActive] = useState(true);

  const filteredCards = rateCards.filter((card) => {
    const s = searchValue.toLowerCase();
    return (
      (card.name && card.name.toLowerCase().includes(s)) ||
      (card.zone && card.zone.toLowerCase().includes(s)) ||
      (card.serviceType && card.serviceType.toLowerCase().includes(s))
    );
  });

  const resetForm = () => {
    setName("");
    setZone("Karachi");
    setMinWeight("0");
    setMaxWeight("999");
    setServiceType("Standard");
    setBaseRate("200");
    setWeightPerKgRate("60");
    setCodFeePercent("1.5");
    setCodFeeMin("30");
    setReturnCharge("150");
    setReattemptCharge("100");
    setActive(true);
    setEditingCard(null);
  };

  const handleEdit = (card) => {
    setEditingCard(card);
    setName(card.name || "");
    setZone(card.zone || "Karachi");
    setMinWeight(String(card.minWeight || 0));
    setMaxWeight(String(card.maxWeight || 999));
    setServiceType(card.serviceType || "Standard");
    setBaseRate(String(card.baseRate || 200));
    setWeightPerKgRate(String(card.weightPerKgRate || 60));
    setCodFeePercent(String(card.codFeePercent || 1.5));
    setCodFeeMin(String(card.codFeeMin || 30));
    setReturnCharge(String(card.returnCharge || 150));
    setReattemptCharge(String(card.reattemptCharge || 100));
    setActive(card.active !== false);
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      alert("Please enter rate card name");
      return;
    }

    setSubmitting(true);
    try {
      const cardData = {
        name: name.trim(),
        zone,
        minWeight: parseFloat(minWeight) || 0,
        maxWeight: parseFloat(maxWeight) || 999,
        serviceType,
        baseRate: parseFloat(baseRate) || 0,
        weightPerKgRate: parseFloat(weightPerKgRate) || 0,
        codFeePercent: parseFloat(codFeePercent) || 0,
        codFeeMin: parseFloat(codFeeMin) || 0,
        returnCharge: parseFloat(returnCharge) || 0,
        reattemptCharge: parseFloat(reattemptCharge) || 0,
        active,
      };

      if (editingCard) {
        await updateRateCard(editingCard._docId, cardData);
      } else {
        await addRateCard(cardData);
      }

      resetForm();
      setShowModal(false);
    } catch (error) {
      console.error("Error saving rate card:", error);
      alert("Failed to save rate card. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (card) => {
    if (confirm(`Delete rate card "${card.name}"?`)) {
      try {
        await deleteRateCard(card._docId);
      } catch (error) {
        console.error("Error deleting rate card:", error);
        alert("Failed to delete rate card. Please try again.");
      }
    }
  };

  return (
    <div className="relative space-y-6 p-5 lg:p-8">
      <TableShell
        title="Rate Cards"
        subtitle="Manage pricing rules for different zones, weights, and service types"
        actions={
          <Button onClick={() => { resetForm(); setShowModal(true); }}>
            <Plus size={16} /> Add Rate Card
          </Button>
        }
        searchValue={searchValue}
        onSearchChange={(e) => setSearchValue(e.target.value)}
        searchPlaceholder="Search rate cards..."
        columns={["Name", "Zone", "Weight Range", "Service Type", "Base Rate", "COD Fee %", "Status", "Actions"]}
        rows={filteredCards}
        renderRow={(card) => (
          <tr key={card._docId} className="border-b border-slate-50 hover:bg-slate-50/60">
            <td className="py-3.5 pr-4 font-semibold text-[#0A2342]">{card.name}</td>
            <td className="py-3.5 pr-4 text-slate-600">{card.zone}</td>
            <td className="py-3.5 pr-4 text-slate-600">
              {card.minWeight} - {card.maxWeight} kg
            </td>
            <td className="py-3.5 pr-4 text-slate-600">{card.serviceType}</td>
            <td className="py-3.5 pr-4 font-medium text-[#0A2342]">Rs {card.baseRate}</td>
            <td className="py-3.5 pr-4 text-slate-600">{card.codFeePercent}%</td>
            <td className="py-3.5 pr-4">
              <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                card.active ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"
              }`}>
                {card.active ? "Active" : "Inactive"}
              </span>
            </td>
            <td className="py-3.5">
              <div className="flex items-center gap-1">
                <button
                  onClick={() => handleEdit(card)}
                  className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-[#0A2342]"
                  title="Edit"
                >
                  <Edit size={15} />
                </button>
                <button
                  onClick={() => handleDelete(card)}
                  className="p-1.5 hover:bg-red-50 rounded-lg text-slate-400 hover:text-red-600"
                  title="Delete"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </td>
          </tr>
        )}
      />

      {/* Add/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0" onClick={() => !submitting && setShowModal(false)} />
          <Card className="p-6 w-full max-w-2xl relative z-10 animate-fadeUp max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4 border-b border-slate-100 pb-3">
              <h3 className="font-display font-bold text-[#0A2342] text-[16px]">
                {editingCard ? "Edit Rate Card" : "Add Rate Card"}
              </h3>
              <button onClick={() => !submitting && setShowModal(false)} className="text-slate-400 hover:text-slate-600">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <Field label="Rate Card Name *">
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className={inputCls}
                    placeholder="e.g., Karachi Standard"
                  />
                </Field>
                <Field label="Zone / City">
                  <select value={zone} onChange={(e) => setZone(e.target.value)} className={inputCls}>
                    {CITIES.map((city) => <option key={city}>{city}</option>)}
                  </select>
                </Field>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <Field label="Min Weight (kg)">
                  <input
                    type="number"
                    value={minWeight}
                    onChange={(e) => setMinWeight(e.target.value)}
                    className={inputCls}
                    min="0"
                    step="0.1"
                  />
                </Field>
                <Field label="Max Weight (kg)">
                  <input
                    type="number"
                    value={maxWeight}
                    onChange={(e) => setMaxWeight(e.target.value)}
                    className={inputCls}
                    min="0"
                    step="0.1"
                  />
                </Field>
                <Field label="Service Type">
                  <select value={serviceType} onChange={(e) => setServiceType(e.target.value)} className={inputCls}>
                    {SERVICE_TYPES.map((type) => <option key={type}>{type}</option>)}
                  </select>
                </Field>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <Field label="Base Rate (Rs)">
                  <input
                    type="number"
                    value={baseRate}
                    onChange={(e) => setBaseRate(e.target.value)}
                    className={inputCls}
                    min="0"
                  />
                </Field>
                <Field label="Weight/Per Kg (Rs)">
                  <input
                    type="number"
                    value={weightPerKgRate}
                    onChange={(e) => setWeightPerKgRate(e.target.value)}
                    className={inputCls}
                    min="0"
                  />
                </Field>
                <Field label="COD Fee %">
                  <input
                    type="number"
                    value={codFeePercent}
                    onChange={(e) => setCodFeePercent(e.target.value)}
                    className={inputCls}
                    min="0"
                    step="0.1"
                  />
                </Field>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <Field label="COD Fee Min (Rs)">
                  <input
                    type="number"
                    value={codFeeMin}
                    onChange={(e) => setCodFeeMin(e.target.value)}
                    className={inputCls}
                    min="0"
                  />
                </Field>
                <Field label="Return Charge (Rs)">
                  <input
                    type="number"
                    value={returnCharge}
                    onChange={(e) => setReturnCharge(e.target.value)}
                    className={inputCls}
                    min="0"
                  />
                </Field>
                <Field label="Reattempt Charge (Rs)">
                  <input
                    type="number"
                    value={reattemptCharge}
                    onChange={(e) => setReattemptCharge(e.target.value)}
                    className={inputCls}
                    min="0"
                  />
                </Field>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="active"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                  className="w-4 h-4"
                />
                <label htmlFor="active" className="text-sm text-slate-700">Active</label>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <Button type="button" variant="ghost" onClick={() => setShowModal(false)} disabled={submitting}>
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? "Saving..." : editingCard ? "Update" : "Create"}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
