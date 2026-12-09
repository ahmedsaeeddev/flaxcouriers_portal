import React, { useEffect, useMemo, useState } from "react";
import {
  FileText,
  LayoutDashboard,
  LifeBuoy,
  Package,
  Truck,
  User,
  X,
} from "lucide-react";

const TABS = [
  { id: "overview", label: "Overview", Icon: LayoutDashboard },
  { id: "shipments", label: "Shipments", Icon: Package },
  { id: "pickups", label: "Pickups", Icon: Truck },
  { id: "invoices", label: "Invoices", Icon: FileText },
  { id: "support", label: "Support", Icon: LifeBuoy },
  { id: "profile", label: "Profile", Icon: User },
];

function isOwnedByShipper(record, shipper) {
  if (!record || !shipper) return false;

  const shipperEmail = String(shipper.email || "").trim().toLowerCase();
  const recordEmails = [
    record.email,
    record.senderEmail,
    record.customerEmail,
    record.shipperEmail,
  ].map((value) => String(value || "").trim().toLowerCase());
  if (shipperEmail && recordEmails.includes(shipperEmail)) return true;

  const shipperUid = String(shipper.uid || "").trim();
  const recordUids = [record.uid, record.shipperUid, record.customerUid]
    .map((value) => String(value || "").trim());
  if (shipperUid && recordUids.includes(shipperUid)) return true;

  const shipperDocId = String(shipper._docId || "").trim();
  const recordIds = [record.shipperId, record.customerId]
    .map((value) => String(value || "").trim());
  if (shipperDocId && recordIds.includes(shipperDocId)) return true;

  const shipperAccount = String(shipper.accNum || "").trim();
  const recordAccounts = [
    record.shipperAccNum,
    record.shipperAccount,
    record.customerAccNum,
    record.accountNumber,
    record.shipperId,
    record.customerId,
  ].map((value) => String(value || "").trim());
  return Boolean(shipperAccount && recordAccounts.includes(shipperAccount));
}

function formatDate(value) {
  if (!value) return "—";
  const date = typeof value.toDate === "function" ? value.toDate() : new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString();
}

function formatAmount(value) {
  if (value === undefined || value === null || value === "") return "—";
  if (typeof value === "number") return `Rs ${value.toLocaleString()}`;
  return String(value);
}

function DataTable({ columns, rows, emptyText, renderRow }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-400">
          <tr>{columns.map((column) => <th key={column} className="px-4 py-3 font-semibold">{column}</th>)}</tr>
        </thead>
        <tbody>
          {rows.length ? rows.map(renderRow) : (
            <tr>
              <td colSpan={columns.length} className="px-4 py-10 text-center text-sm text-slate-400">
                {emptyText}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export default function ShipperPortalPreview({
  shipper,
  shipments = [],
  pickups = [],
  invoices = [],
  tickets = [],
  onClose,
}) {
  const [activeTab, setActiveTab] = useState("overview");
  const data = useMemo(() => ({
    shipments: shipments.filter((record) => isOwnedByShipper(record, shipper)),
    pickups: pickups.filter((record) => isOwnedByShipper(record, shipper)),
    invoices: invoices.filter((record) => isOwnedByShipper(record, shipper)),
    tickets: tickets.filter((record) => isOwnedByShipper(record, shipper)),
  }), [shipper, shipments, pickups, invoices, tickets]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const deliveredCount = data.shipments.filter((shipment) => shipment.status === "Delivered").length;
  const openShipments = data.shipments.length - deliveredCount;
  const title = TABS.find((tab) => tab.id === activeTab)?.label || "Overview";

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`Read-only portal preview for ${shipper.name || shipper.company || "shipper"}`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="flex h-[94vh] max-h-[900px] w-full max-w-[1320px] overflow-hidden rounded-2xl bg-slate-50 shadow-2xl">
        <aside className="hidden w-60 shrink-0 flex-col bg-[#0A2342] text-white sm:flex">
          <div className="border-b border-white/10 px-5 py-5">
            <div className="font-display text-sm font-bold tracking-widest">FLAX COURIERS</div>
            <div className="mt-1 text-[10px] uppercase tracking-[0.18em] text-white/45">Shipper portal preview</div>
          </div>
          <nav className="flex-1 space-y-1 px-3 py-5" aria-label="Preview sections">
            {TABS.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition ${
                  activeTab === id ? "bg-white/15 text-white" : "text-white/65 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon size={16} />
                {label}
              </button>
            ))}
          </nav>
          <div className="m-3 rounded-xl border border-amber-300/20 bg-amber-300/10 p-3 text-[11px] leading-relaxed text-amber-100">
            Read-only preview. No shipper sign-in or account changes are made.
          </div>
        </aside>

        <section className="flex min-w-0 flex-1 flex-col">
          <header className="flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-700">Read-only preview</div>
              <div className="truncate text-sm font-semibold text-slate-800">
                {shipper.name || shipper.company || "Shipper"}
                {shipper.accNum ? <span className="ml-2 font-mono text-xs font-normal text-slate-400">#{shipper.accNum}</span> : null}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="flex shrink-0 items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              <X size={15} /> Close preview
            </button>
          </header>

          <div className="flex gap-2 overflow-x-auto border-b border-slate-200 bg-white px-4 py-2 sm:hidden">
            {TABS.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`shrink-0 rounded-lg px-3 py-2 text-xs font-semibold ${
                  activeTab === id ? "bg-[#0A2342] text-white" : "bg-slate-100 text-slate-600"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <main className="flex-1 overflow-y-auto p-4 sm:p-6">
            <div className="mb-5">
              <h2 className="font-display text-xl font-bold text-[#0A2342]">Merchant {title}</h2>
              <p className="mt-1 text-xs text-slate-500">
                This is a snapshot of the portal view. Actions are disabled in preview.
              </p>
            </div>

            {activeTab === "overview" && (
              <div className="space-y-5">
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  {[
                    ["Total shipments", data.shipments.length],
                    ["Open shipments", openShipments],
                    ["Delivered", deliveredCount],
                    ["COD balance", shipper.cod || "Rs 0"],
                  ].map(([label, value]) => (
                    <div key={label} className="rounded-xl border border-slate-200 bg-white p-4">
                      <div className="text-xs text-slate-500">{label}</div>
                      <div className="mt-2 text-xl font-bold text-[#0A2342]">{value}</div>
                    </div>
                  ))}
                </div>
                <section>
                  <h3 className="mb-3 text-sm font-bold text-slate-700">Recent shipments</h3>
                  <ShipmentTable rows={data.shipments.slice(0, 8)} />
                </section>
              </div>
            )}

            {activeTab === "shipments" && <ShipmentTable rows={data.shipments} />}
            {activeTab === "pickups" && (
              <DataTable
                columns={["Pickup", "Contact", "Date", "Time", "Status", "Address"]}
                rows={data.pickups}
                emptyText="No pickup requests for this shipper."
                renderRow={(row, index) => (
                  <tr key={row._docId || row.id || index} className="border-t border-slate-100 text-slate-600">
                    <td className="px-4 py-3 font-semibold text-[#0A2342]">{row.id || "—"}</td>
                    <td className="px-4 py-3">{row.contact || "—"}</td>
                    <td className="px-4 py-3">{row.date || "—"}</td>
                    <td className="px-4 py-3">{row.time || "—"}</td>
                    <td className="px-4 py-3">{row.status || "—"}</td>
                    <td className="px-4 py-3">{row.address || "—"}</td>
                  </tr>
                )}
              />
            )}
            {activeTab === "invoices" && (
              <DataTable
                columns={["Invoice", "Amount", "Status", "Date"]}
                rows={data.invoices}
                emptyText="No invoices for this shipper."
                renderRow={(row, index) => (
                  <tr key={row._docId || row.id || index} className="border-t border-slate-100 text-slate-600">
                    <td className="px-4 py-3 font-semibold text-[#0A2342]">{row.invoiceNo || row.id || "—"}</td>
                    <td className="px-4 py-3">{formatAmount(row.amount || row.netTotal)}</td>
                    <td className="px-4 py-3">{row.paymentStatus || row.status || "—"}</td>
                    <td className="px-4 py-3">{row.date || formatDate(row.createdAt)}</td>
                  </tr>
                )}
              />
            )}
            {activeTab === "support" && (
              <DataTable
                columns={["Ticket", "Subject", "Status", "Date"]}
                rows={data.tickets}
                emptyText="No support tickets for this shipper."
                renderRow={(row, index) => (
                  <tr key={row._docId || row.id || index} className="border-t border-slate-100 text-slate-600">
                    <td className="px-4 py-3 font-semibold text-[#0A2342]">{row.id || "—"}</td>
                    <td className="px-4 py-3">{row.subj || "—"}</td>
                    <td className="px-4 py-3">{row.status || "—"}</td>
                    <td className="px-4 py-3">{row.date || formatDate(row.createdAt)}</td>
                  </tr>
                )}
              />
            )}
            {activeTab === "profile" && (
              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  ["Business name", shipper.company || shipper.name],
                  ["Account number", shipper.accNum],
                  ["Login email", shipper.email],
                  ["Phone", shipper.phone],
                  ["City", shipper.city],
                  ["Branch", shipper.branch],
                  ["Address", shipper.address],
                  ["Status", shipper.status || "Active"],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-xl border border-slate-200 bg-white p-4">
                    <div className="text-xs text-slate-400">{label}</div>
                    <div className="mt-1 break-words text-sm font-semibold text-slate-700">{value || "—"}</div>
                  </div>
                ))}
              </div>
            )}
          </main>
        </section>
      </div>
    </div>
  );
}

function ShipmentTable({ rows }) {
  return (
    <DataTable
      columns={["Tracking ID", "Receiver", "City", "Status", "Date", "COD"]}
      rows={rows}
      emptyText="No shipments for this shipper."
      renderRow={(row, index) => (
        <tr key={row._docId || row.id || index} className="border-t border-slate-100 text-slate-600">
          <td className="px-4 py-3 font-mono text-xs font-semibold text-[#0A2342]">{row.id || row.trackingNo || "—"}</td>
          <td className="px-4 py-3">{row.cust || row.receiverName || "—"}</td>
          <td className="px-4 py-3">{row.city || "—"}</td>
          <td className="px-4 py-3">{row.status || "—"}</td>
          <td className="px-4 py-3">{row.date || formatDate(row.createdAt)}</td>
          <td className="px-4 py-3">{formatAmount(row.cod)}</td>
        </tr>
      )}
    />
  );
}
