import React, { useContext, useState } from "react";
import { Plus, X, Download } from "lucide-react";
import TableShell from "../components/ui/TableShell";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import Field from "../components/ui/Field";
import { AppContext } from "../context/AppContext";
import { inputCls } from "../lib/constants";
import { exportToCSV } from "../lib/pdfGenerator";

const PAYMENT_METHODS = ["Bank Transfer", "Cash", "Cheque", "Online Payment", "Wallet"];

export default function PaymentsPage({ go }) {
  const { payments, customers, invoices, addPayment } = useContext(AppContext);
  const [searchValue, setSearchValue] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Form fields
  const [customerId, setCustomerId] = useState("");
  const [amount, setAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Bank Transfer");
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split("T")[0]);
  const [reference, setReference] = useState("");

  const filteredPayments = payments.filter((payment) => {
    const s = searchValue.toLowerCase();
    return (
      (payment.id && payment.id.toLowerCase().includes(s)) ||
      (payment.customerName && payment.customerName.toLowerCase().includes(s)) ||
      (payment.reference && payment.reference.toLowerCase().includes(s))
    );
  });

  const selectedCustomer = customers.find((c) => c._docId === customerId);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedCustomer) {
      alert("Please select a customer");
      return;
    }
    if (!amount || parseFloat(amount) <= 0) {
      alert("Please enter a valid payment amount");
      return;
    }

    setSubmitting(true);
    try {
      // Auto-allocate to oldest unpaid invoices
      const customerInvoices = invoices
        .filter((inv) => inv.shipperId === selectedCustomer._docId && inv.status !== "Paid")
        .sort((a, b) => new Date(a.date) - new Date(b.date));

      const allocations = [];
      let remainingAmount = parseFloat(amount);

      for (const invoice of customerInvoices) {
        if (remainingAmount <= 0) break;
        const invoiceAmount = parseFloat(String(invoice.amount || "").replace(/[^\d.-]/g, "")) || 0;
        const allocated = Math.min(remainingAmount, invoiceAmount);
        if (allocated > 0) {
          allocations.push({
            invoiceId: invoice.id,
            amount: allocated,
          });
          remainingAmount -= allocated;
        }
      }

      await addPayment({
        customerId: selectedCustomer._docId,
        customerName: selectedCustomer.name || selectedCustomer.company,
        amount: parseFloat(amount),
        paymentMethod,
        paymentDate,
        reference,
        invoiceAllocations: allocations,
      });

      // Reset form
      setCustomerId("");
      setAmount("");
      setPaymentMethod("Bank Transfer");
      setPaymentDate(new Date().toISOString().split("T")[0]);
      setReference("");
      setShowModal(false);
    } catch (error) {
      console.error("Error adding payment:", error);
      alert("Failed to record payment. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative space-y-6 p-5 lg:p-8">
      <TableShell
        title="Payments"
        subtitle="Record and track customer payments"
        actions={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => exportToCSV(
              `payments-${new Date().toISOString().slice(0, 10)}.csv`,
              ["Payment ID", "Customer", "Amount", "Method", "Date", "Reference", "Status", "Invoices"],
              filteredPayments.map((p) => [p.id, p.customerName, p.amount, p.paymentMethod, p.paymentDate, p.reference || "", p.status, (p.allocatedInvoices || []).join("; ")])
            )}>
              <Download size={15} /> Export
            </Button>
            <Button onClick={() => setShowModal(true)}>
              <Plus size={16} /> Record Payment
            </Button>
          </div>
        }
        searchValue={searchValue}
        onSearchChange={(e) => setSearchValue(e.target.value)}
        searchPlaceholder="Search payments..."
        columns={["Payment ID", "Customer", "Amount", "Method", "Date", "Reference", "Status"]}
        rows={filteredPayments}
        renderRow={(payment) => (
          <tr key={payment._docId} className="border-b border-slate-50 hover:bg-slate-50/60">
            <td className="py-3.5 pr-4 font-semibold text-[#0A2342]">{payment.id}</td>
            <td className="py-3.5 pr-4 text-slate-600">{payment.customerName}</td>
            <td className="py-3.5 pr-4 font-medium text-emerald-600">Rs {payment.amount.toLocaleString()}</td>
            <td className="py-3.5 pr-4 text-slate-600">{payment.paymentMethod}</td>
            <td className="py-3.5 pr-4 text-slate-600">{payment.paymentDate}</td>
            <td className="py-3.5 pr-4 text-slate-500">{payment.reference || "—"}</td>
            <td className="py-3.5">
              <span className="px-2 py-1 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700">
                {payment.status}
              </span>
            </td>
          </tr>
        )}
      />

      {/* Add Payment Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0" onClick={() => !submitting && setShowModal(false)} />
          <Card className="p-6 w-full max-w-md relative z-10 animate-fadeUp">
            <div className="flex items-center justify-between mb-4 border-b border-slate-100 pb-3">
              <h3 className="font-display font-bold text-[#0A2342] text-[16px]">Record Payment</h3>
              <button onClick={() => !submitting && setShowModal(false)} className="text-slate-400 hover:text-slate-600">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <Field label="Customer *">
                <select
                  required
                  value={customerId}
                  onChange={(e) => setCustomerId(e.target.value)}
                  className={inputCls}
                >
                  <option value="">Select Customer</option>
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
                <Field label="Amount (Rs) *">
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
                <Field label="Payment Method">
                  <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className={inputCls}>
                    {PAYMENT_METHODS.map((method) => <option key={method}>{method}</option>)}
                  </select>
                </Field>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <Field label="Payment Date">
                  <input
                    type="date"
                    value={paymentDate}
                    onChange={(e) => setPaymentDate(e.target.value)}
                    className={inputCls}
                  />
                </Field>
                <Field label="Reference">
                  <input
                    value={reference}
                    onChange={(e) => setReference(e.target.value)}
                    className={inputCls}
                    placeholder="Transaction reference"
                  />
                </Field>
              </div>

              {selectedCustomer && (
                <div className="p-3 bg-slate-50 rounded-lg text-sm">
                  <p className="text-slate-600">
                    <strong>Customer:</strong> {selectedCustomer.name || selectedCustomer.company}
                  </p>
                  <p className="text-slate-600">
                    <strong>Account #:</strong> {selectedCustomer.accNum || "N/A"}
                  </p>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <Button type="button" variant="ghost" onClick={() => setShowModal(false)} disabled={submitting}>
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? "Recording..." : "Record Payment"}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
