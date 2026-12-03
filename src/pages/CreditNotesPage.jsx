import React, { useContext, useMemo, useState } from "react";
import { Plus, X, FileText, CheckCircle2, XCircle } from "lucide-react";
import TableShell from "../components/ui/TableShell";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import Field from "../components/ui/Field";
import { AppContext } from "../context/AppContext";
import { inputCls } from "../lib/constants";

const NOTE_TYPES = [
  { key: "credit", label: "Credit Note", collection: "creditNotes", add: "addCreditNote", update: "updateCreditNoteStatus", prefix: "CN-" },
  { key: "debit", label: "Debit Note", collection: "debitNotes", add: "addDebitNote", update: "updateDebitNoteStatus", prefix: "DN-" },
];

export default function CreditNotesPage({ go }) {
  const {
    creditNotes = [],
    debitNotes = [],
    invoices = [],
    customers = [],
    addCreditNote,
    addDebitNote,
    updateCreditNoteStatus,
    updateDebitNoteStatus,
  } = useContext(AppContext);

  const [tab, setTab] = useState("credit");
  const [searchValue, setSearchValue] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [noteType, setNoteType] = useState("credit");
  const [invoiceId, setInvoiceId] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");

  const activeCfg = NOTE_TYPES.find((n) => n.key === noteType);
  const notes = noteType === "credit" ? creditNotes : debitNotes;

  const shippers = useMemo(
    () => customers.filter((c) => c.role === "client" || c.role === "shipper" || c.accNum),
    [customers]
  );

  const filtered = notes.filter((n) => {
    const s = searchValue.toLowerCase();
    return (
      (n.id || "").toLowerCase().includes(s) ||
      (n.customerName || "").toLowerCase().includes(s) ||
      (n.reason || "").toLowerCase().includes(s) ||
      (n.invoiceId || "").toLowerCase().includes(s)
    );
  });

  const selectedInvoice = invoices.find((i) => i.id === invoiceId);
  const selectedCustomer = shippers.find((c) => c._docId === customerId);

  const handleInvoiceChange = (id) => {
    setInvoiceId(id);
    const inv = invoices.find((i) => i.id === id);
    if (inv) {
      setCustomerId(inv.shipperId || "");
      const amt = parseFloat(String(inv.amount || inv.total || "").replace(/[^\d.-]/g, "")) || 0;
      if (amt > 0) setAmount(String(amt));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedCustomer && !selectedInvoice) {
      alert("Select an invoice or customer");
      return;
    }
    if (!amount || parseFloat(amount) <= 0) {
      alert("Enter a valid amount");
      return;
    }
    if (!reason.trim()) {
      alert("Reason is required");
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        invoiceId: invoiceId || "",
        customerId: selectedCustomer?._docId || selectedInvoice?.shipperId || "",
        customerName:
          selectedCustomer?.company ||
          selectedCustomer?.name ||
          selectedInvoice?.cust ||
          selectedInvoice?.customer ||
          "Customer",
        amount: parseFloat(amount),
        reason: reason.trim(),
      };
      if (noteType === "credit") await addCreditNote(payload);
      else await addDebitNote(payload);
      setInvoiceId("");
      setCustomerId("");
      setAmount("");
      setReason("");
      setShowModal(false);
    } catch (err) {
      console.error("Note creation failed:", err);
      alert("Failed to create note. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatus = async (note) => {
    const updater = noteType === "credit" ? updateCreditNoteStatus : updateDebitNoteStatus;
    const next = note.status === "Approved" ? "Cancelled" : "Approved";
    if (next === "Cancelled" && !window.confirm(`Cancel ${note.id}?`)) return;
    try {
      await updater(note._docId, next);
    } catch (err) {
      console.error(err);
      alert("Failed to update note status.");
    }
  };

  return (
    <div className="relative space-y-6 p-5 lg:p-8">
      <div className="flex flex-wrap items-center gap-2">
        {NOTE_TYPES.map((n) => (
          <button
            key={n.key}
            onClick={() => { setTab(n.key); setNoteType(n.key); setSearchValue(""); }}
            className={`px-4 py-2 rounded-xl text-[13px] font-bold transition ${
              tab === n.key
                ? "bg-[#0A2342] text-white"
                : "bg-white text-slate-600 ring-1 ring-slate-200 hover:ring-[#F4C430]"
            }`}
          >
            {n.label}s ({(n.key === "credit" ? creditNotes : debitNotes).length})
          </button>
        ))}
      </div>

      <TableShell
        title={activeCfg.label + "s"}
        subtitle="Adjustments against invoices — approved notes adjust the customer ledger"
        actions={
          <Button onClick={() => { setNoteType(tab); setShowModal(true); }}>
            <Plus size={16} /> New {activeCfg.label}
          </Button>
        }
        searchValue={searchValue}
        onSearchChange={(e) => setSearchValue(e.target.value)}
        searchPlaceholder={`Search ${activeCfg.label.toLowerCase()}s...`}
        columns={["Note ID", "Invoice", "Customer", "Amount", "Reason", "Status", "Date", "Actions"]}
        rows={filtered}
        renderRow={(note) => (
          <tr key={note._docId} className="border-b border-slate-50 hover:bg-slate-50/60">
            <td className="py-3.5 pr-4 font-semibold text-[#0A2342]">{note.id}</td>
            <td className="py-3.5 pr-4 text-slate-600">{note.invoiceId || "—"}</td>
            <td className="py-3.5 pr-4 text-slate-600">{note.customerName || "—"}</td>
            <td className={`py-3.5 pr-4 font-bold ${noteType === "credit" ? "text-emerald-600" : "text-red-600"}`}>
              {noteType === "credit" ? "-" : "+"}Rs {Number(note.amount || 0).toLocaleString()}
            </td>
            <td className="py-3.5 pr-4 text-slate-500 max-w-[200px] truncate" title={note.reason}>{note.reason}</td>
            <td className="py-3.5 pr-4">
              <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                note.status === "Approved"
                  ? "bg-emerald-100 text-emerald-700"
                  : note.status === "Cancelled"
                  ? "bg-red-100 text-red-600"
                  : "bg-amber-100 text-amber-700"
              }`}>
                {note.status}
              </span>
            </td>
            <td className="py-3.5 pr-4 text-slate-500">{note.createdAt ? new Date(note.createdAt).toLocaleDateString() : "—"}</td>
            <td className="py-3.5">
              {note.status === "Draft" && (
                <div className="flex gap-1.5">
                  <button
                    onClick={() => handleStatus(note)}
                    title="Approve"
                    className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600 hover:bg-emerald-100"
                  >
                    <CheckCircle2 size={15} />
                  </button>
                  <button
                    onClick={() => handleStatus(note)}
                    title="Cancel"
                    className="p-1.5 rounded-lg bg-red-50 text-red-500 hover:bg-red-100"
                  >
                    <XCircle size={15} />
                  </button>
                </div>
              )}
            </td>
          </tr>
        )}
      />

      {/* Create Note Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0" onClick={() => !submitting && setShowModal(false)} />
          <Card className="p-6 w-full max-w-md relative z-10 animate-fadeUp">
            <div className="flex items-center justify-between mb-4 border-b border-slate-100 pb-3">
              <h3 className="font-display font-bold text-[#0A2342] text-[16px] flex items-center gap-2">
                <FileText size={18} /> New {activeCfg.label}
              </h3>
              <button onClick={() => !submitting && setShowModal(false)} className="text-slate-400 hover:text-slate-600">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <Field label="Type">
                <select value={noteType} onChange={(e) => setNoteType(e.target.value)} className={inputCls}>
                  <option value="credit">Credit Note (reduce amount owed)</option>
                  <option value="debit">Debit Note (additional charge)</option>
                </select>
              </Field>

              <Field label="Invoice (optional)">
                <select value={invoiceId} onChange={(e) => handleInvoiceChange(e.target.value)} className={inputCls}>
                  <option value="">— Select invoice —</option>
                  {invoices.map((inv) => (
                    <option key={inv.id || inv._docId} value={inv.id}>
                      {inv.id} — {inv.cust || inv.customer || ""} ({inv.amount || inv.total || ""})
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Customer *">
                <select
                  required={!invoiceId}
                  value={customerId}
                  onChange={(e) => setCustomerId(e.target.value)}
                  className={inputCls}
                >
                  <option value="">Select Customer</option>
                  {shippers.map((c) => (
                    <option key={c._docId} value={c._docId}>
                      {c.company || c.name}
                      {c.accNum ? ` (Acc #${c.accNum})` : ""}
                    </option>
                  ))}
                </select>
              </Field>

              <div className="grid grid-cols-2 gap-4">
                <Field label={`Amount (Rs) *`}>
                  <input
                    type="number"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className={inputCls}
                    min="0"
                    step="0.01"
                  />
                </Field>
              </div>

              <Field label="Reason *">
                <textarea
                  required
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className={inputCls}
                  rows={3}
                  placeholder="e.g. Weight dispute adjustment, service failure claim, missed COD fee..."
                />
              </Field>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <Button type="button" variant="ghost" onClick={() => setShowModal(false)} disabled={submitting}>
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? "Creating..." : `Create ${activeCfg.label}`}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
