import React, { useContext, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CameraOff, CheckCircle2, QrCode, X } from "lucide-react";
import { AppContext } from "../context/AppContext";
import { PICKUP_WAITING_STATUSES } from "../lib/constants";
import { findShipmentByTrackingId } from "../lib/trackingBind";

const GOLD = "#FFC633";

function getTrackingId(payload) {
  const value = String(payload || "").trim();
  if (!value) return "";

  try {
    const url = new URL(value);
    const queryId = url.searchParams.get("cn") || url.searchParams.get("trackingId") || url.searchParams.get("id");
    if (queryId) return decodeURIComponent(queryId);
    return decodeURIComponent(url.pathname.split("/").filter(Boolean).pop() || "");
  } catch {
    return value;
  }
}

const playBeep = () => {
  try {
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    oscillator.frequency.value = 2000;
    oscillator.type = "sine";
    gainNode.gain.value = 0.08;
    oscillator.start();
    oscillator.stop(audioContext.currentTime + 0.09);
  } catch {
    // Beep is optional; scanning should still work if audio is blocked.
  }
};

const isPickupEligible = (shipment) =>
  Boolean(shipment) &&
  PICKUP_WAITING_STATUSES.includes(shipment.status) &&
  shipment.pickupStatus !== "Picked Up";

function ScannerCorner({ className, style }) {
  return (
    <span
      className={`absolute h-10 w-10 ${className}`}
      style={{
        borderColor: GOLD,
        boxShadow: "0 0 18px rgba(255,198,51,0.38)",
        ...style,
      }}
    />
  );
}

export default function RiderPickupScannerModal({
  isOpen,
  onClose,
  scannedIds = [],
  onScanShipment,
  onSubmitAll,
  submitting = false,
}) {
  const { shipments } = useContext(AppContext);
  const [manualCode, setManualCode] = useState("");
  const [scannerError, setScannerError] = useState("");
  const [scannerReady, setScannerReady] = useState(false);
  const [scannerNonce, setScannerNonce] = useState(0);
  const [scanNotice, setScanNotice] = useState("");
  const videoRef = useRef(null);
  const handlerRef = useRef(null);
  const lastScanRef = useRef("");
  const lastScanTimeoutRef = useRef(null);
  const noticeTimeoutRef = useRef(null);

  const showNotice = (message) => {
    setScanNotice(message);
    window.clearTimeout(noticeTimeoutRef.current);
    noticeTimeoutRef.current = window.setTimeout(() => setScanNotice(""), 2200);
  };

  const resolveShipment = (payload) => {
    const trackingId = getTrackingId(payload);
    if (!trackingId) return { error: "No tracking ID found in that code." };

    const shipment = findShipmentByTrackingId(shipments, trackingId);
    if (!shipment) return { error: `Parcel ${trackingId} was not found.` };
    if (!isPickupEligible(shipment)) {
      return { error: `Parcel ${shipment.id} is not waiting for pickup.` };
    }
    if (scannedIds.includes(shipment.id)) {
      return { error: `Parcel ${shipment.id} is already scanned.` };
    }
    return { shipment };
  };

  const handlePayload = (payload) => {
    const result = resolveShipment(payload);
    if (result.error) {
      showNotice(result.error);
      return;
    }

    playBeep();
    onScanShipment?.(result.shipment);
  };

  handlerRef.current = handlePayload;

  useEffect(() => {
    if (!isOpen) {
      setScannerError("");
      setScannerReady(false);
      setScanNotice("");
      setManualCode("");
      return undefined;
    }

    let controls;
    let cancelled = false;

    const startScanner = async () => {
      try {
        const { BrowserMultiFormatReader } = await import("@zxing/browser");
        if (cancelled || !videoRef.current) return;

        const reader = new BrowserMultiFormatReader();
        controls = await reader.decodeFromConstraints(
          { video: { facingMode: { ideal: "environment" } } },
          videoRef.current,
          (result) => {
            if (!result) return;
            const payload = result.getText();
            if (lastScanRef.current === payload) return;

            lastScanRef.current = payload;
            window.clearTimeout(lastScanTimeoutRef.current);
            lastScanTimeoutRef.current = window.setTimeout(() => {
              lastScanRef.current = "";
            }, 1600);
            handlerRef.current?.(payload);
          }
        );

        if (cancelled) {
          controls.stop();
          return;
        }
        setScannerReady(true);
        setScannerError("");
      } catch (error) {
        if (cancelled) return;
        setScannerReady(false);
        setScannerError(error?.message || "Camera access was blocked or unavailable.");
      }
    };

    startScanner();

    return () => {
      cancelled = true;
      controls?.stop();
      window.clearTimeout(lastScanTimeoutRef.current);
    };
  }, [isOpen, scannerNonce]);

  useEffect(() => () => {
    window.clearTimeout(lastScanTimeoutRef.current);
    window.clearTimeout(noticeTimeoutRef.current);
  }, []);

  const handleManualSubmit = (event) => {
    event.preventDefault();
    const value = manualCode.trim();
    if (!value) return;

    const result = resolveShipment(value);
    if (result.error) {
      showNotice(result.error);
      return;
    }

    playBeep();
    onScanShipment?.(result.shipment);
    setManualCode("");
  };

  const handleRetry = () => {
    setScannerError("");
    setScannerReady(false);
    setScannerNonce((value) => value + 1);
  };

  const canSubmit = scannedIds.length > 0 && !submitting;

  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/70 p-3">
      <div
        className="flex h-[566px] max-h-[calc(100vh-24px)] w-full max-w-[568px] flex-col overflow-hidden rounded-[24px] border border-[#202020] bg-[#050505] shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-label="Rider Pickup QR Scanner"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 pb-4 pt-5">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#FFC633]/35 bg-[#171203]">
              <QrCode size={20} color={GOLD} strokeWidth={2.2} />
            </div>
            <div className="min-w-0">
              <h2 className="text-[16px] font-bold leading-tight text-white">Rider Pickup QR Scanner</h2>
              <p className="mt-0.5 text-[11px] leading-snug text-slate-400">
                Point camera at each parcel's Airway Bill QR code to confirm pickup from shipper
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close scanner"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#303030] bg-[#101010] text-slate-300 transition hover:border-[#FFC633]/50 hover:text-white"
          >
            <X size={16} strokeWidth={2.4} />
          </button>
        </div>

        {/* Scanner viewport */}
        <div className="relative mx-5 mt-1 flex-1 overflow-hidden rounded-[20px] border border-[#151515] bg-black">
          {!scannerError && (
            <video
              ref={videoRef}
              muted
              playsInline
              className="absolute inset-0 h-full w-full object-cover"
            />
          )}

          {scannerError ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
              <CameraOff size={28} className="text-slate-500" />
              <p className="text-sm font-semibold text-white">Scanner unavailable</p>
              <p className="text-xs leading-relaxed text-slate-400">{scannerError}</p>
              <button
                type="button"
                onClick={handleRetry}
                className="rounded-xl border border-[#303030] bg-[#101010] px-4 py-2 text-xs font-semibold text-white"
              >
                Retry camera
              </button>
            </div>
          ) : (
            <>
              {/* Golden corner brackets only */}
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="relative h-[46%] w-[78%] max-w-[430px]">
                  <ScannerCorner
                    className="left-0 top-0 rounded-tl-[8px] border-l-[5px] border-t-[5px]"
                    style={{ borderRight: "none", borderBottom: "none", borderRadius: "10px 0 0 0" }}
                  />
                  <ScannerCorner
                    className="right-0 top-0 rounded-tr-[8px] border-r-[5px] border-t-[5px]"
                    style={{ borderLeft: "none", borderBottom: "none", borderRadius: "0 10px 0 0" }}
                  />
                  <ScannerCorner
                    className="bottom-0 left-0 rounded-bl-[8px] border-b-[5px] border-l-[5px]"
                    style={{ borderRight: "none", borderTop: "none", borderRadius: "0 0 0 10px" }}
                  />
                  <ScannerCorner
                    className="bottom-0 right-0 rounded-br-[8px] border-b-[5px] border-r-[5px]"
                    style={{ borderLeft: "none", borderTop: "none", borderRadius: "0 0 10px 0" }}
                  />
                  <div
                    className="absolute left-0 right-0 top-1/2 h-[2px] -translate-y-1/2"
                    style={{
                      background: "linear-gradient(90deg, transparent, rgba(255,198,51,0.85), transparent)",
                      boxShadow: "0 0 14px rgba(255,198,51,0.55)",
                    }}
                  />
                </div>
              </div>

              {scanNotice && (
                <div className="absolute left-1/2 top-4 z-10 w-max max-w-[85%] -translate-x-1/2 rounded-xl border border-[#3a2b00] bg-[#0b0b0b]/90 px-3 py-2 text-center text-[11px] font-medium text-[#FFD977] shadow-lg">
                  {scanNotice}
                </div>
              )}
            </>
          )}
        </div>

        {/* Status */}
        <div className="flex items-center gap-2 px-6 pb-3 pt-3">
          <span className="h-2 w-2 rounded-full bg-[#00D6A0] shadow-[0_0_10px_rgba(0,214,160,0.8)]" />
          <span className="text-[11px] text-slate-400">
            {scannerReady && !scannerError ? "Scanning... Point camera at barcode" : "Starting camera..."}
          </span>
        </div>

        {/* Manual input */}
        <form onSubmit={handleManualSubmit} className="flex items-center gap-2 px-5">
          <input
            value={manualCode}
            onChange={(event) => setManualCode(event.target.value)}
            placeholder="Or enter Tracking ID manually..."
            aria-label="Tracking ID"
            className="h-[39px] min-w-0 flex-1 rounded-xl border border-[#303030] bg-[#101010] px-3.5 text-sm text-white outline-none transition placeholder:text-[#686868] focus:border-[#FFC633]/70"
          />
          <button
            type="submit"
            disabled={!manualCode.trim()}
            className="flex h-[39px] w-[72px] shrink-0 items-center justify-center gap-1 rounded-xl bg-[#FFC633] text-sm font-bold text-black transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <CheckCircle2 size={16} strokeWidth={2.5} />
            Use
          </button>
        </form>

        {/* Bottom actions */}
        <div className="mt-auto grid grid-cols-2 gap-2 px-5 pb-5 pt-3">
          <button
            type="button"
            onClick={onClose}
            className="flex h-[43px] items-center justify-center gap-2 rounded-[17px] border border-[#303030] bg-[#101010] text-sm font-semibold text-white transition hover:border-[#404040]"
          >
            <CameraOff size={16} />
            Close
          </button>
          <button
            type="button"
            onClick={onSubmitAll}
            disabled={!canSubmit}
            className={`flex h-[43px] items-center justify-center gap-2 rounded-[17px] text-sm font-bold transition ${
              canSubmit ? "bg-[#FFC633] text-black hover:brightness-110" : "cursor-not-allowed bg-[#725719] text-black"
            }`}
          >
            <CheckCircle2 size={16} strokeWidth={2.5} />
            Submit All ({scannedIds.length})
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
