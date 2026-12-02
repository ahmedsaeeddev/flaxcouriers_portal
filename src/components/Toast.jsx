import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { CheckCircle, X } from "lucide-react";

export default function Toast({
  open = false,
  message = "",
  type = "success",
  duration = 3000,
  onClose,
}) {
  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => {
      onClose?.();
    }, duration);
    return () => clearTimeout(timer);
  }, [open, duration, onClose]);

  if (!open) return null;

  const colors = {
    success: {
      bg: "bg-emerald-50",
      border: "border-emerald-200",
      icon: "text-emerald-600",
      text: "text-emerald-800",
    },
    error: {
      bg: "bg-red-50",
      border: "border-red-200",
      icon: "text-red-600",
      text: "text-red-800",
    },
    info: {
      bg: "bg-blue-50",
      border: "border-blue-200",
      icon: "text-blue-600",
      text: "text-blue-800",
    },
  };

  const style = colors[type] || colors.success;

  return createPortal(
    <div className="fixed top-20 right-4 z-[10000] animate-fadeIn">
      <div className={`flex items-start gap-3 rounded-xl border ${style.bg} ${style.border} px-4 py-3 shadow-lg max-w-sm`}>
        <CheckCircle size={20} className={`shrink-0 mt-0.5 ${style.icon}`} />
        <div className="flex-1">
          <p className={`text-sm font-medium ${style.text}`}>{message}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className={`shrink-0 ${style.icon} hover:opacity-70 transition`}
        >
          <X size={16} />
        </button>
      </div>
    </div>,
    document.body
  );
}
