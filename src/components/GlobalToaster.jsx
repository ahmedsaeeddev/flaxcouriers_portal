import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";
import { showAppToast } from "../lib/appToast";

const TOAST_EVENT = "fcs:app-toast";

const STYLES = {
  success: {
    bg: "bg-emerald-50",
    border: "border-emerald-200",
    text: "text-emerald-800",
    icon: "text-emerald-600",
    Icon: CheckCircle2,
  },
  error: {
    bg: "bg-red-50",
    border: "border-red-200",
    text: "text-red-800",
    icon: "text-red-600",
    Icon: XCircle,
  },
  warning: {
    bg: "bg-amber-50",
    border: "border-amber-200",
    text: "text-amber-800",
    icon: "text-amber-600",
    Icon: AlertTriangle,
  },
  info: {
    bg: "bg-blue-50",
    border: "border-blue-200",
    text: "text-blue-800",
    icon: "text-blue-600",
    Icon: Info,
  },
};

export default function GlobalToaster() {
  const [toasts, setToasts] = useState([]);

  const dismiss = (id) => setToasts((current) => current.filter((toast) => toast.id !== id));

  useEffect(() => {
    const handler = (event) => {
      const toast = event.detail;
      if (!toast?.message) return;
      console.log("[GlobalToaster] Toast:", toast);
      setToasts((current) => [...current.slice(-4), toast]);
      window.setTimeout(() => dismiss(toast.id), toast.duration || 4000);
    };
    window.addEventListener(TOAST_EVENT, handler);
    return () => window.removeEventListener(TOAST_EVENT, handler);
  }, []);

  useEffect(() => {
    const onError = (event) => {
      showAppToast(event.message || "Something went wrong.", "error");
    };
    const onRejection = (event) => {
      showAppToast(event.reason?.message || "Something went wrong.", "error");
    };
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);

  if (toasts.length === 0) return null;

  return createPortal(
    <div className="fixed top-4 right-4 z-[10001] flex w-[min(92vw,380px)] flex-col gap-2">
      {toasts.map((toast) => {
        const style = STYLES[toast.type] || STYLES.info;
        const Icon = style.Icon;
        return (
          <div
            key={toast.id}
            className={`flex items-start gap-3 rounded-xl border ${style.bg} ${style.border} px-4 py-3 shadow-lg animate-fadeUp`}
          >
            <Icon size={20} className={`shrink-0 mt-0.5 ${style.icon}`} />
            <p className={`flex-1 text-sm font-medium ${style.text}`}>{toast.message}</p>
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              className={`shrink-0 ${style.icon} hover:opacity-70 transition`}
              aria-label="Dismiss notification"
            >
              <X size={16} />
            </button>
          </div>
        );
      })}
    </div>,
    document.body
  );
}
