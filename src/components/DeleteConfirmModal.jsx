import React from "react";
import { createPortal } from "react-dom";
import { Loader2, Trash2, X } from "lucide-react";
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
    <div className="fixed inset-0 z-[9990] flex items-center justify-center bg-black/60 p-3 backdrop-blur-xs">
      <div className="w-full max-w-sm overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between bg-[#0A2342] px-5 py-3.5 text-white">
          <h3 className="flex items-center gap-2 text-sm font-bold">
            <Trash2 size={16} className="text-red-400" />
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

        <div className="space-y-3 p-5 text-xs text-slate-800">
          {deleting ? (
            <div className="flex flex-col items-center gap-3 py-4">
              <Loader2 size={28} className="animate-spin text-[#0A2342]" />
              <p className="font-semibold text-slate-600">{deletingText}</p>
            </div>
          ) : (
            <>
              <div className="text-sm text-slate-700">{message}</div>
              <p className="text-slate-500">This action cannot be undone.</p>
              {error && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 font-semibold text-red-700">
                  {error}
                </p>
              )}
            </>
          )}
        </div>

        {!deleting && (
          <div className="flex items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/70 px-5 py-3">
            <Button variant="ghost" onClick={onCancel}>
              Cancel
            </Button>
            <Button
              onClick={onConfirm}
              className="!bg-red-600 hover:!bg-red-700 !text-white"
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
