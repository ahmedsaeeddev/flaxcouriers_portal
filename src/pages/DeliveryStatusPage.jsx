import React, { useContext, useMemo, useState } from "react";
import { AppContext } from "../context/AppContext";
import TableShell from "../components/ui/TableShell";
import Toast from "../components/Toast";
import { SHIPMENT_STATUS_OPTIONS } from "../lib/constants";

const isPaid = (shipment) =>
  shipment.codStatus === "Released" || shipment.codReleased === true;

export default function DeliveryStatusPage() {
  const { shipments, deliverySheets, returnSheets, adminUpdateShipment } = useContext(AppContext);
  const [searchValue, setSearchValue] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [paymentFilter, setPaymentFilter] = useState("All");
  const [sheetFilter, setSheetFilter] = useState("All");
  const [savingKey, setSavingKey] = useState("");
  const [toast, setToast] = useState({ open: false, message: "", type: "success" });

  const showToast = (message, type = "success") => setToast({ open: true, message, type });
  const closeToast = () => setToast((prev) => ({ ...prev, open: false }));

  const sheetByShipment = useMemo(() => {
    const map = new Map();
    [...deliverySheets, ...returnSheets].forEach((sheet) => {
      (sheet.parcels || []).forEach((parcel) => {
        if (parcel.shipmentId && !map.has(parcel.shipmentId)) {
          map.set(parcel.shipmentId, sheet);
        }
      });
    });
    return map;
  }, [deliverySheets, returnSheets]);

  const rows = useMemo(() => {
    const query = searchValue.trim().toLowerCase();
    return shipments.filter((shipment) => {
      if (query) {
        const haystack = [
          shipment.id,
          shipment.cust,
          shipment.receiverPhone,
          shipment.sender,
          shipment.city,
          shipment.deliverySheetId,
        ].some((value) => String(value || "").toLowerCase().includes(query));
        if (!haystack) return false;
      }
      if (statusFilter !== "All" && shipment.status !== statusFilter) return false;
      if (paymentFilter !== "All" && (isPaid(shipment) ? "Paid" : "Unpaid") !== paymentFilter) return false;
      if (sheetFilter !== "All") {
        const sheet = sheetByShipment.get(shipment.id);
        const sheetState = sheet ? sheet.status : "None";
        if (sheetFilter === "No Sheet" ? Boolean(sheet) : sheetState !== sheetFilter) return false;
      }
      return true;
    });
  }, [shipments, searchValue, statusFilter, paymentFilter, sheetFilter, sheetByShipment]);

  const handleStatusChange = async (shipment, nextStatus) => {
    if (!nextStatus || nextStatus === shipment.status) return;
    const key = `${shipment.id}:status`;
    setSavingKey(key);
    try {
      await adminUpdateShipment(shipment.id, { status: nextStatus });
      showToast(`Parcel ${shipment.id} status updated to ${nextStatus}.`);
    } catch (error) {
      showToast(error.message || "Could not update shipment status.", "error");
    } finally {
      setSavingKey("");
    }
  };

  const handlePaymentChange = async (shipment, nextPayment) => {
    const current = isPaid(shipment) ? "Paid" : "Unpaid";
    if (!nextPayment || nextPayment === current) return;
    const key = `${shipment.id}:payment`;
    setSavingKey(key);
    try {
      await adminUpdateShipment(shipment.id, { paymentStatus: nextPayment });
      showToast(`Parcel ${shipment.id} marked ${nextPayment}.`);
    } catch (error) {
      showToast(error.message || "Could not update payment status.", "error");
    } finally {
      setSavingKey("");
    }
  };

  const selectCls = "rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-700 outline-none focus:border-[#F4C430] disabled:opacity-50";

  return (
    <div className="relative">
      <TableShell
        title="Delivery Status & Payments"
        subtitle="Admin override — update parcel status and COD payment anytime, even on closed sheets"
        searchValue={searchValue}
        onSearchChange={(e) => setSearchValue(e.target.value)}
        searchPlaceholder="Search tracking ID, consignee, phone, shipper..."
        filters={
          <>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={selectCls} aria-label="Filter by status">
              <option value="All">All statuses</option>
              {SHIPMENT_STATUS_OPTIONS.map((status) => (
                <option key={status} value={status}>{status}</option>
              ))}
            </select>
            <select value={paymentFilter} onChange={(e) => setPaymentFilter(e.target.value)} className={selectCls} aria-label="Filter by payment">
              <option value="All">All payments</option>
              <option value="Paid">Paid</option>
              <option value="Unpaid">Unpaid</option>
            </select>
            <select value={sheetFilter} onChange={(e) => setSheetFilter(e.target.value)} className={selectCls} aria-label="Filter by sheet">
              <option value="All">All sheets</option>
              <option value="Open">Open sheet</option>
              <option value="Close">Closed sheet</option>
              <option value="No Sheet">No sheet</option>
            </select>
          </>
        }
        columns={["Tracking ID", "Consignee", "City", "Shipper", "COD", "Delivery Status", "Payment", "Sheet"]}
        rows={rows}
        renderRow={(shipment) => {
          const sheet = sheetByShipment.get(shipment.id);
          const paid = isPaid(shipment);
          const busy = savingKey.startsWith(`${shipment.id}:`);
          return (
            <tr key={shipment.id} className="border-b border-slate-50 hover:bg-slate-50/60">
              <td className="py-3.5 pr-4">
                <p className="font-semibold text-[#0A2342]">{shipment.id}</p>
                <p className="text-[11px] text-slate-400">{shipment.date || "—"}</p>
              </td>
              <td className="py-3.5 pr-4">
                <p className="text-slate-700">{shipment.cust || "—"}</p>
                <p className="text-[11px] text-slate-400">{shipment.receiverPhone || ""}</p>
              </td>
              <td className="py-3.5 pr-4 text-slate-600">{shipment.city || "—"}</td>
              <td className="py-3.5 pr-4 text-slate-600">{shipment.sender || "—"}</td>
              <td className="py-3.5 pr-4 font-medium text-[#0A2342]">{shipment.cod || "Rs 0"}</td>
              <td className="py-3.5 pr-4">
                <select
                  value={shipment.status}
                  disabled={busy}
                  onChange={(e) => handleStatusChange(shipment, e.target.value)}
                  className={selectCls}
                  aria-label={`Delivery status for ${shipment.id}`}
                >
                  {SHIPMENT_STATUS_OPTIONS.map((status) => (
                    <option key={status} value={status}>{status}</option>
                  ))}
                </select>
                {busy && <p className="mt-1 text-[10px] text-slate-400">Saving…</p>}
              </td>
              <td className="py-3.5 pr-4">
                <select
                  value={paid ? "Paid" : "Unpaid"}
                  disabled={busy}
                  onChange={(e) => handlePaymentChange(shipment, e.target.value)}
                  className={selectCls}
                  aria-label={`Payment status for ${shipment.id}`}
                >
                  <option value="Unpaid">Unpaid</option>
                  <option value="Paid">Paid</option>
                </select>
              </td>
              <td className="py-3.5">
                {sheet ? (
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-[#0A2342]">{sheet.id}</p>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ring-1 ring-inset ${
                      sheet.status === "Open"
                        ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                        : "bg-slate-100 text-slate-600 ring-slate-200"
                    }`}>
                      {sheet.status}
                    </span>
                  </div>
                ) : shipment.deliverySheetId ? (
                  <p className="text-xs text-slate-500">{shipment.deliverySheetId}</p>
                ) : (
                  <span className="text-[11px] text-slate-400">—</span>
                )}
              </td>
            </tr>
          );
        }}
      />
      <Toast open={toast.open} message={toast.message} type={toast.type} onClose={closeToast} />
    </div>
  );
}
