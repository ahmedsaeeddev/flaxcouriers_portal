import React, { useContext, useMemo, useState } from "react";
import { Wallet, Plus, X, CheckCircle2, AlertTriangle } from "lucide-react";
import TableShell from "../components/ui/TableShell";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import Field from "../components/ui/Field";
import { AppContext } from "../context/AppContext";
import { inputCls } from "../lib/constants";

const codAmount = (s) => {
  const raw = s.codAmount ?? s.cod ?? 0;
  return Number(String(raw).replace(/[^\d.-]/g, "")) || 0;
};

export default function RiderSettlementsPage() {
  const {
    shipments = [],
    deliverySheets = [],
    thirdPartyRiders = [],
    riderSettlements = [],
    createRiderSettlement,
    updateRiderSettlement,
  } = useContext(AppContext);

  const [searchValue, setSearchValue] = useState("");
  const [cashInputs, setCashInputs] = useState({});
  const [showModal, setShowModal] = useState(false);
  const [settleTarget, setSettleTarget] = useState(null);
  const [submittedCash, setSubmittedCash] = useState("");
  const [depositRef, setDepositRef] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Expected COD per rider: delivered shipments with released COD, grouped by delivery sheet rider
  const riderGroups = useMemo(() => {
    const sheetById = {};
    deliverySheets.forEach((ds) => {
      sheetById[ds.id] = ds;
      if (ds._docId) sheetById[ds._docId] = ds;
    });

    const groups = {};
    shipments.forEach((s) => {
      const isDelivered = s.status === "Delivered";
      const codReleased = s.codStatus === "Released" || s.codReleased === true;
      if (!isDelivered || !codReleased) return;
      const amount = codAmount(s);
      if (amount <= 0) return;

      const sheet = sheetById[s.deliverySheetId];
      let riderName = s.riderName || sheet?.riderName || "";
      let riderPhone = s.riderPhone || sheet?.riderPhone || "";
      if (!riderName && s.riderId) {
        const rider = thirdPartyRiders.find((r) => r._docId === s.riderId || r.id === s.riderId);
        riderName = rider?.name || "";
        riderPhone = rider?.phone || "";
      }
      if (!riderName) riderName = "Unassigned";

      const key = riderName;
      if (!groups[key]) {
        groups[key] = { riderName, riderPhone, parcels: [], totalCOD: 0, shipmentIds: [] };
      }
      groups[key].parcels.push(s);
      groups[key].totalCOD += amount;
      groups[key].shipmentIds.push(s.id);
    });

    return Object.values(groups).sort((a, b) => b.totalCOD - a.totalCOD);
  }, [shipments, deliverySheets, thirdPartyRiders]);

  const filteredGroups = riderGroups.filter((g) => {
    const s = searchValue.toLowerCase();
    return g.riderName.toLowerCase().includes(s) || (g.riderPhone || "").includes(s);
  });

  const filteredSettlements = riderSettlements
    .filter((r) => {
      const s = searchValue.toLowerCase();
      return (r.id || "").toLowerCase().includes(s) || (r.riderName || "").toLowerCase().includes(s);
    })
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

  const openSettle = (group) => {
    setSettleTarget(group);
    setSubmittedCash(String(group.totalCOD));
    setDepositRef("");
    setNotes("");
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!settleTarget) return;
    const submitted = parseFloat(submittedCash) || 0;
    const expected = settleTarget.totalCOD;
    const shortage = expected - submitted;
    setSubmitting(true);
    try {
      await createRiderSettlement({
        riderName: settleTarget.riderName,
        riderPhone: settleTarget.riderPhone,
        expectedCOD: expected,
        submittedCash: submitted,
        shortage: shortage,
        parcelCount: settleTarget.parcels.length,
        shipmentIds: settleTarget.shipmentIds,
        depositRef,
        notes,
      });
      setShowModal(false);
      setSettleTarget(null);
      setCashInputs({});
    } catch (err) {
      console.error("Settlement failed:", err);
      alert("Failed to create settlement. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const markDeposited = async (settlement) => {
    const ref = window.prompt("Enter bank deposit reference:", settlement.depositRef || "");
    if (ref === null) return;
    try {
      await updateRiderSettlement(settlement._docId, {
        status: "Deposited",
        depositRef: ref,
        depositedAt: Date.now(),
      });
    } catch (err) {
      console.error(err);
      alert("Failed to update settlement.");
    }
  };

  return (
    <div className="relative space-y-6 p-5 lg:p-8">
      <Card className="p-4 flex flex-wrap items-center gap-4 bg-gradient-to-r from-[#0A2342] to-[#123566] text-white">
        <Wallet size={22} className="text-[#F4C430]" />
        <div className="flex-1">
          <h2 className="font-display font-bold text-[15px]">Rider Cash Settlement</h2>
          <p className="text-[12px] text-white/60">
            Reconcile cash collected by riders against delivered COD shipments — flag shortages before closing.
          </p>
        </div>
        <div className="flex gap-6 text-center">
          <div>
            <p className="font-display text-xl font-extrabold text-[#F4C430]">{riderGroups.length}</p>
            <p className="text-[10px] uppercase tracking-wider text-white/50">Riders Pending</p>
          </div>
          <div>
            <p className="font-display text-xl font-extrabold">
              Rs {riderGroups.reduce((s, g) => s + g.totalCOD, 0).toLocaleString()}
            </p>
            <p className="text-[10px] uppercase tracking-wider text-white/50">COD Outstanding</p>
          </div>
        </div>
      </Card>

      <TableShell
        title="Expected COD by Rider"
        subtitle="Delivered parcels with released COD, grouped by assigned rider"
        searchValue={searchValue}
        onSearchChange={(e) => setSearchValue(e.target.value)}
        searchPlaceholder="Search rider..."
        columns={["Rider", "Phone", "Parcels", "Expected COD (Rs)", "Cash Submitted (Rs)", "Difference", "Actions"]}
        rows={filteredGroups}
        renderRow={(group) => {
          const submitted = parseFloat(cashInputs[group.riderName]) || 0;
          const diff = group.totalCOD - submitted;
          return (
            <tr key={group.riderName} className="border-b border-slate-50 hover:bg-slate-50/60">
              <td className="py-3.5 pr-4 font-semibold text-[#0A2342]">{group.riderName}</td>
              <td className="py-3.5 pr-4 text-slate-600">{group.riderPhone || "—"}</td>
              <td className="py-3.5 pr-4 text-slate-600">{group.parcels.length}</td>
              <td className="py-3.5 pr-4 font-bold text-slate-800">{group.totalCOD.toLocaleString()}</td>
              <td className="py-3.5 pr-4">
                <input
                  type="number"
                  value={cashInputs[group.riderName] ?? ""}
                  onChange={(e) => setCashInputs((prev) => ({ ...prev, [group.riderName]: e.target.value }))}
                  placeholder="0"
                  className="w-28 px-2 py-1 text-xs rounded-lg ring-1 ring-slate-200 outline-none focus:ring-[#F4C430]"
                />
              </td>
              <td className="py-3.5 pr-4">
                {submitted > 0 && (
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold ${
                    diff > 0
                      ? "bg-red-100 text-red-700"
                      : diff < 0
                      ? "bg-blue-100 text-blue-700"
                      : "bg-emerald-100 text-emerald-700"
                  }`}>
                    {diff > 0 && <AlertTriangle size={11} />}
                    {diff > 0 ? `Short ${diff.toLocaleString()}` : diff < 0 ? `Excess ${Math.abs(diff).toLocaleString()}` : "Balanced"}
                  </span>
                )}
              </td>
              <td className="py-3.5">
                <Button variant="outline" className="!py-1 !px-2.5 !text-[11px]" onClick={() => openSettle(group)}>
                  <Plus size={12} /> Settle
                </Button>
              </td>
            </tr>
          );
        }}
      />

      {/* Settlement History */}
      <TableShell
        title="Settlement History"
        subtitle="Recorded rider cash settlements and bank deposits"
        columns={["ID", "Rider", "Date", "Expected", "Submitted", "Short/Excess", "Status", "Deposit Ref", "Actions"]}
        rows={filteredSettlements}
        renderRow={(r) => (
          <tr key={r._docId} className="border-b border-slate-50 hover:bg-slate-50/60">
            <td className="py-3.5 pr-4 font-semibold text-[#0A2342]">{r.id}</td>
            <td className="py-3.5 pr-4 text-slate-600">{r.riderName}</td>
            <td className="py-3.5 pr-4 text-slate-500">{r.date}</td>
            <td className="py-3.5 pr-4 text-slate-700">{Number(r.expectedCOD || 0).toLocaleString()}</td>
            <td className="py-3.5 pr-4 text-slate-700">{Number(r.submittedCash || 0).toLocaleString()}</td>
            <td className={`py-3.5 pr-4 font-bold ${Number(r.shortage) > 0 ? "text-red-600" : "text-emerald-600"}`}>
              {Number(r.shortage) > 0 ? `-${Number(r.shortage).toLocaleString()}` : Number(r.shortage) < 0 ? `+${Math.abs(Number(r.shortage)).toLocaleString()}` : "—"}
            </td>
            <td className="py-3.5 pr-4">
              <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                r.status === "Deposited" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"
              }`}>
                {r.status}
              </span>
            </td>
            <td className="py-3.5 pr-4 text-slate-500">{r.depositRef || "—"}</td>
            <td className="py-3.5">
              {r.status === "Pending" && (
                <button
                  onClick={() => markDeposited(r)}
                  className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-[11px] font-bold hover:bg-emerald-100 inline-flex items-center gap-1"
                >
                  <CheckCircle2 size={12} /> Deposit
                </button>
              )}
            </td>
          </tr>
        )}
      />

      {/* Settle Modal */}
      {showModal && settleTarget && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0" onClick={() => !submitting && setShowModal(false)} />
          <Card className="p-6 w-full max-w-md relative z-10 animate-fadeUp">
            <div className="flex items-center justify-between mb-4 border-b border-slate-100 pb-3">
              <h3 className="font-display font-bold text-[#0A2342] text-[16px]">Settle — {settleTarget.riderName}</h3>
              <button onClick={() => !submitting && setShowModal(false)} className="text-slate-400 hover:text-slate-600">
                <X size={18} />
              </button>
            </div>

            <div className="mb-4 p-3 bg-slate-50 rounded-xl text-sm space-y-1">
              <p className="text-slate-600"><strong>Parcels:</strong> {settleTarget.parcels.length}</p>
              <p className="text-slate-600"><strong>Expected COD:</strong> Rs {settleTarget.totalCOD.toLocaleString()}</p>
              {submittedCash !== "" && parseFloat(submittedCash) !== settleTarget.totalCOD && (
                <p className={`font-bold ${settleTarget.totalCOD - (parseFloat(submittedCash) || 0) > 0 ? "text-red-600" : "text-blue-600"}`}>
                  Difference: Rs {(settleTarget.totalCOD - (parseFloat(submittedCash) || 0)).toLocaleString()}
                </p>
              )}
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <Field label="Cash Submitted (Rs) *">
                <input
                  type="number"
                  required
                  value={submittedCash}
                  onChange={(e) => setSubmittedCash(e.target.value)}
                  className={inputCls}
                  min="0"
                  step="0.01"
                />
              </Field>
              <Field label="Bank Deposit Reference">
                <input value={depositRef} onChange={(e) => setDepositRef(e.target.value)} className={inputCls} placeholder="e.g. HBL deposit slip #" />
              </Field>
              <Field label="Notes">
                <input value={notes} onChange={(e) => setNotes(e.target.value)} className={inputCls} placeholder="Shortage reason, penalties..." />
              </Field>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <Button type="button" variant="ghost" onClick={() => setShowModal(false)} disabled={submitting}>
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? "Saving..." : "Record Settlement"}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
