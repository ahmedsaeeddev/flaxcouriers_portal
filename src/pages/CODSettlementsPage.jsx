import React, { useContext, useState, useMemo } from "react";
import { Plus, X, CheckCircle, Clock } from "lucide-react";
import TableShell from "../components/ui/TableShell";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import Field from "../components/ui/Field";
import { AppContext } from "../context/AppContext";
import { inputCls } from "../lib/constants";
import { exportToCSV } from "../lib/pdfGenerator";

export default function CODSettlementsPage({ go }) {
  const { codSettlements, customers, shipments, createCodSettlement, updateCodSettlement } = useContext(AppContext);
  const [searchValue, setSearchValue] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Form fields
  const [shipperId, setShipperId] = useState("");
  const [periodFrom, setPeriodFrom] = useState("");
  const [periodTo, setPeriodTo] = useState("");

  const filteredSettlements = codSettlements.filter((settlement) => {
    const s = searchValue.toLowerCase();
    return (
      (settlement.id && settlement.id.toLowerCase().includes(s)) ||
      (settlement.shipperName && settlement.shipperName.toLowerCase().includes(s))
    );
  });

  const selectedShipper = customers.find((c) => c._docId === shipperId);

  // Calculate COD for selected shipper and period
  const codCalculation = useMemo(() => {
    if (!selectedShipper || !periodFrom || !periodTo) return null;

    const shipperShipments = shipments.filter((s) => {
      const shipmentDate = new Date(s.date || Date.now());
      return (
        (s.shipperAccNum === selectedShipper.accNum ||
         s.sender === selectedShipper.name ||
         s.sender === selectedShipper.company) &&
        shipmentDate >= new Date(periodFrom) &&
        shipmentDate <= new Date(periodTo) &&
        s.status === "Delivered"
      );
    });

    const totalCOD = shipperShipments.reduce((sum, s) => {
      const codAmount = parseFloat(String(s.cod || "").replace(/[^\d.-]/g, "")) || 0;
      return sum + codAmount;
    }, 0);

    // Estimate charges (10% of COD as placeholder)
    const totalCharges = totalCOD * 0.1;
    const netPayable = totalCOD - totalCharges;

    return {
      shipmentCount: shipperShipments.length,
      totalCOD,
      totalCharges,
      netPayable,
    };
  }, [selectedShipper, periodFrom, periodTo, shipments]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedShipper) {
      alert("Please select a shipper");
      return;
    }
    if (!periodFrom || !periodTo) {
      alert("Please select period dates");
      return;
    }
    if (!codCalculation) {
      alert("No delivered shipments found for this period");
      return;
    }

    setSubmitting(true);
    try {
      await createCodSettlement({
        shipperId: selectedShipper._docId,
        shipperName: selectedShipper.name || selectedShipper.company,
        periodFrom,
        periodTo,
        totalCOD: codCalculation.totalCOD,
        totalCharges: codCalculation.totalCharges,
        netPayable: codCalculation.netPayable,
        shipmentCount: codCalculation.shipmentCount,
      });

      // Reset form
      setShipperId("");
      setPeriodFrom("");
      setPeriodTo("");
      setShowModal(false);
    } catch (error) {
      console.error("Error creating COD settlement:", error);
      alert("Failed to create COD settlement. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleMarkPaid = async (settlement) => {
    if (confirm(`Mark settlement ${settlement.id} as paid?`)) {
      try {
        await updateCodSettlement(settlement._docId, {
          status: "Paid",
          paidAt: Date.now(),
          paidBy: "admin",
        });
      } catch (error) {
        console.error("Error updating settlement:", error);
        alert("Failed to update settlement. Please try again.");
      }
    }
  };

  return (
    <div className="relative space-y-6 p-5 lg:p-8">
      <TableShell
        title="COD Settlements"
        subtitle="Rider cash reconciliation and merchant payouts"
        actions={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => exportToCSV(
              `cod-settlements-${new Date().toISOString().slice(0, 10)}.csv`,
              ["Settlement ID", "Shipper", "Period", "Total COD", "Deduction", "Net Payable", "Status"],
              filteredSettlements.map((s) => [s.id, s.shipperName, `${s.periodStart} to ${s.periodEnd}`, s.totalCOD, s.deductionAmount, s.netPayable, s.status])
            )}>
              <Download size={15} /> Export
            </Button>
            <Button onClick={() => setShowModal(true)}>
              <Plus size={16} /> Create Settlement
            </Button>
          </div>
        }
        searchValue={searchValue}
        onSearchChange={(e) => setSearchValue(e.target.value)}
        searchPlaceholder="Search settlements..."
        columns={["Settlement ID", "Shipper", "Period", "Shipments", "Total COD", "Charges", "Net Payable", "Status", "Actions"]}
        rows={filteredSettlements}
        renderRow={(settlement) => (
          <tr key={settlement._docId} className="border-b border-slate-50 hover:bg-slate-50/60">
            <td className="py-3.5 pr-4 font-semibold text-[#0A2342]">{settlement.id}</td>
            <td className="py-3.5 pr-4 text-slate-600">{settlement.shipperName}</td>
            <td className="py-3.5 pr-4 text-slate-600">
              {settlement.periodFrom} to {settlement.periodTo}
            </td>
            <td className="py-3.5 pr-4 text-slate-600">{settlement.shipmentCount}</td>
            <td className="py-3.5 pr-4 font-medium text-[#0A2342]">Rs {settlement.totalCOD.toLocaleString()}</td>
            <td className="py-3.5 pr-4 text-slate-600">Rs {settlement.totalCharges.toLocaleString()}</td>
            <td className="py-3.5 pr-4 font-bold text-emerald-600">Rs {settlement.netPayable.toLocaleString()}</td>
            <td className="py-3.5 pr-4">
              <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                settlement.status === "Paid" ? "bg-emerald-100 text-emerald-700" :
                settlement.status === "Pending" ? "bg-amber-100 text-amber-700" :
                "bg-slate-100 text-slate-600"
              }`}>
                {settlement.status}
              </span>
            </td>
            <td className="py-3.5">
              {settlement.status === "Pending" && (
                <Button
                  size="sm"
                  onClick={() => handleMarkPaid(settlement)}
                >
                  <CheckCircle size={14} /> Mark Paid
                </Button>
              )}
            </td>
          </tr>
        )}
      />

      {/* Create Settlement Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0" onClick={() => !submitting && setShowModal(false)} />
          <Card className="p-6 w-full max-w-lg relative z-10 animate-fadeUp">
            <div className="flex items-center justify-between mb-4 border-b border-slate-100 pb-3">
              <h3 className="font-display font-bold text-[#0A2342] text-[16px]">Create COD Settlement</h3>
              <button onClick={() => !submitting && setShowModal(false)} className="text-slate-400 hover:text-slate-600">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <Field label="Shipper / Merchant *">
                <select
                  required
                  value={shipperId}
                  onChange={(e) => setShipperId(e.target.value)}
                  className={inputCls}
                >
                  <option value="">Select Shipper</option>
                  {customers
                    .filter((c) => c.role === "client" || c.role === "shipper" || c.accNum)
                    .map((customer) => (
                      <option key={customer._docId} value={customer._docId}>
                        {customer.name || customer.company}
                        {customer.accNum ? ` (Acc #${customer.accNum})` : ""}
                      </option>
                    ))}
                </select>
              </Field>

              <div className="grid grid-cols-2 gap-4">
                <Field label="Period From *">
                  <input
                    type="date"
                    required
                    value={periodFrom}
                    onChange={(e) => setPeriodFrom(e.target.value)}
                    className={inputCls}
                  />
                </Field>
                <Field label="Period To *">
                  <input
                    type="date"
                    required
                    value={periodTo}
                    onChange={(e) => setPeriodTo(e.target.value)}
                    className={inputCls}
                  />
                </Field>
              </div>

              {codCalculation && (
                <div className="p-4 bg-slate-50 rounded-lg space-y-2">
                  <h4 className="font-semibold text-sm text-[#0A2342]">Settlement Preview</h4>
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div>
                      <p className="text-slate-500">Shipments:</p>
                      <p className="font-medium text-[#0A2342]">{codCalculation.shipmentCount}</p>
                    </div>
                    <div>
                      <p className="text-slate-500">Total COD:</p>
                      <p className="font-medium text-[#0A2342]">Rs {codCalculation.totalCOD.toLocaleString()}</p>
                    </div>
                    <div>
                      <p className="text-slate-500">Charges (10%):</p>
                      <p className="font-medium text-red-600">-Rs {codCalculation.totalCharges.toLocaleString()}</p>
                    </div>
                    <div>
                      <p className="text-slate-500">Net Payable:</p>
                      <p className="font-bold text-emerald-600">Rs {codCalculation.netPayable.toLocaleString()}</p>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <Button type="button" variant="ghost" onClick={() => setShowModal(false)} disabled={submitting}>
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting || !codCalculation}>
                  {submitting ? "Creating..." : "Create Settlement"}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
