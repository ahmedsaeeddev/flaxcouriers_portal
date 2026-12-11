import React from "react";
import { createPortal } from "react-dom";
import { Loader2, Trash2, X, AlertTriangle } from "lucide-react";
import Button from "./ui/Button";

export default function DeleteConfirmModal({
  open = false,
  title = "Delete Shipment",
  message,
  confirmLabel = "Delete",
  deleting = false,
  deletingText = "Deleting...",
  error = "",
  onCancel,
  onConfirm,
}) {
  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-[9990] flex items-center justify-center bg-black/60 p-3 backdrop-blur-xs animate-fadeIn">
      <div className="w-full max-w-sm overflow-hidden rounded-2xl border border-red-200 bg-white shadow-2xl animate-scaleIn">
        <div className="flex items-center justify-between bg-gradient-to-r from-red-600 to-red-700 px-5 py-3.5 text-white">
          <h3 className="flex items-center gap-2 text-sm font-bold">
            <AlertTriangle size={16} className="text-yellow-300" />
            <span>{title}</span>
          </h3>
          <button
            type="button"
            onClick={onCancel}
            disabled={deleting}
            className="text-white/60 transition hover:text-white disabled:opacity-40"
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-4 p-5 text-xs text-slate-800">
          {deleting ? (
            <div className="flex flex-col items-center gap-3 py-6">
              <Loader2 size={32} className="animate-spin text-red-600" />
              <p className="font-semibold text-slate-600">{deletingText}</p>
            </div>
          ) : (
            <>
              <div className="flex items-start gap-3">
                <div className="mt-0.5 shrink-0 w-10 h-10 rounded-full bg-red-50 border border-red-100 flex items-center justify-center">
                  <Trash2 size={18} className="text-red-500" />
                </div>
                <div className="flex-1">
                  <p className="text-sm text-slate-700 leading-relaxed">{message}</p>
                  <p className="mt-2 text-slate-500 italic">This action cannot be undone.</p>
                </div>
              </div>
              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 font-semibold text-red-700 text-xs">
                  {error}
                </div>
              )}
            </>
          )}
        </div>

        {!deleting && (
          <div className="flex items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/70 px-5 py-3">
            <Button variant="ghost" onClick={onCancel} className="!text-slate-600 hover:!bg-slate-100">
              Cancel
            </Button>
            <Button
              onClick={onConfirm}
              className="!bg-red-600 hover:!bg-red-700 !text-white shadow-md"
            >
              <Trash2 size={15} />
              {confirmLabel}
            </Button>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
