import React, { useContext, useMemo, useState } from "react";
import TableShell from "../components/ui/TableShell";
import { AppContext } from "../context/AppContext";
import { inputCls } from "../lib/constants";

const ACTION_STYLES = {
  CREATE: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  UPDATE: "bg-blue-50 text-blue-700 ring-blue-200",
  DELETE: "bg-red-50 text-red-700 ring-red-200",
};

const formatCreatedAt = (log) => {
  if (log.createdAtISO) {
    const parsed = new Date(log.createdAtISO);
    if (!Number.isNaN(parsed.getTime())) return parsed.toLocaleString();
  }
  if (log.createdAt) return new Date(log.createdAt).toLocaleString();
  return "—";
};

const detailsText = (details) => {
  if (!details) return "—";
  if (typeof details === "string") return details;
  try {
    return JSON.stringify(details);
  } catch {
    return String(details);
  }
};

export default function ActivityLogsPage() {
  const { activityLogs = [], userRole } = useContext(AppContext);
  const [searchValue, setSearchValue] = useState("");
  const [actionFilter, setActionFilter] = useState("all");
  const [objectFilter, setObjectFilter] = useState("all");
  const [userFilter, setUserFilter] = useState("all");

  const objectTypes = useMemo(
    () => [...new Set(activityLogs.map((log) => log.objectType).filter(Boolean))].sort(),
    [activityLogs]
  );
  const users = useMemo(
    () => [...new Set(activityLogs.map((log) => log.user).filter(Boolean))].sort(),
    [activityLogs]
  );
  const actions = useMemo(
    () => [...new Set(activityLogs.map((log) => log.actionType).filter(Boolean))].sort(),
    [activityLogs]
  );

  const filteredLogs = useMemo(() => {
    const q = searchValue.trim().toLowerCase();
    return activityLogs.filter((log) => {
      if (actionFilter !== "all" && log.actionType !== actionFilter) return false;
      if (objectFilter !== "all" && log.objectType !== objectFilter) return false;
      if (userFilter !== "all" && log.user !== userFilter) return false;
      if (!q) return true;
      const haystack = [
        log.user,
        log.userRole,
        log.actionType,
        log.objectType,
        log.objectId,
        log.objectRepr,
        log.ipAddress,
        log.method,
        detailsText(log.details),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [activityLogs, searchValue, actionFilter, objectFilter, userFilter]);

  if (userRole !== "admin") return null;

  return (
    <TableShell
      title="User Activity Log"
      subtitle="Audit trail of admin and shipper actions across the portal"
      searchValue={searchValue}
      onSearchChange={(e) => setSearchValue(e.target.value)}
      searchPlaceholder="Search by user, object, action or details..."
      pageSize={50}
      filters={
        <>
          <select value={actionFilter} onChange={(e) => setActionFilter(e.target.value)} className={`${inputCls} !w-auto !py-2 text-xs`}>
            <option value="all">All actions</option>
            {actions.map((action) => <option key={action} value={action}>{action}</option>)}
          </select>
          <select value={objectFilter} onChange={(e) => setObjectFilter(e.target.value)} className={`${inputCls} !w-auto !py-2 text-xs`}>
            <option value="all">All object types</option>
            {objectTypes.map((type) => <option key={type} value={type}>{type}</option>)}
          </select>
          <select value={userFilter} onChange={(e) => setUserFilter(e.target.value)} className={`${inputCls} !w-auto !py-2 text-xs`}>
            <option value="all">All users</option>
            {users.map((user) => <option key={user} value={user}>{user}</option>)}
          </select>
        </>
      }
      columns={["Created at", "User", "Action Type", "Object type", "Object id", "Object repr", "Ip address", "Method", "Details"]}
      rows={filteredLogs}
      renderRow={(log, i) => {
        const details = detailsText(log.details);
        const actionStyle = ACTION_STYLES[log.actionType] || "bg-slate-50 text-slate-600 ring-slate-200";
        return (
          <tr key={log._docId || i} className="border-b border-slate-50 hover:bg-slate-50/60 transition-colors align-top">
            <td className="py-3 pr-4 text-slate-500 whitespace-nowrap">{formatCreatedAt(log)}</td>
            <td className="py-3 pr-4">
              <div className="font-semibold text-[#0A2342]">{log.user || "—"}</div>
              {log.userRole && <div className="text-[10px] text-slate-400 uppercase">{log.userRole}</div>}
            </td>
            <td className="py-3 pr-4">
              <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ring-1 ${actionStyle}`}>
                {log.actionType || "UPDATE"}
              </span>
            </td>
            <td className="py-3 pr-4 text-slate-600">{log.objectType || "—"}</td>
            <td className="py-3 pr-4 font-mono text-[11px] text-slate-600">{log.objectId || "—"}</td>
            <td className="py-3 pr-4 text-slate-600 max-w-[180px] truncate" title={log.objectRepr}>{log.objectRepr || "—"}</td>
            <td className="py-3 pr-4 font-mono text-[11px] text-slate-500">{log.ipAddress || "—"}</td>
            <td className="py-3 pr-4 text-slate-500">{log.method || "WEB"}</td>
            <td className="py-3 min-w-[260px]">
              <span className="block max-w-[360px] truncate text-[11px] text-slate-500" title={details}>
                {details}
              </span>
            </td>
          </tr>
        );
      }}
    />
  );
}
