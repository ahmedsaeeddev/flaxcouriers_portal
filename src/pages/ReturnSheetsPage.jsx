import React, { useContext, useEffect, useMemo, useState, useRef } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Camera, Eye, FileText, Plus, Trash2, ChevronDown, ArrowLeft } from "lucide-react";
import Button from "../components/ui/Button";
import TableShell from "../components/ui/TableShell";
import BulkStatusScannerModal from "../components/BulkStatusScannerModal";
import { AppContext } from "../context/AppContext";
import {
  RETURN_SHEET_ASSIGNABLE_STATUSES,
  RETURN_SHEET_OUTCOME_STATUSES,
  BRAND_LOGO_URL,
} from "../lib/constants";
import { generateReturnSheetPDF } from "../lib/pdfGenerator";
import { findShipmentByTrackingId, shipmentMatchesTracking } from "../lib/trackingBind";
import { DEFAULT_KARACHI_AREAS } from "./AreaPage";

const EMPTY_FORM = () => ({
  shipperId: "",
  branch: "",
  origin: "",
  area: "",
  date: (() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  })(),
  time: new Date().toTimeString().slice(0, 5),
  status: "Open",
  parcels: [],
});

const createSheetNumber = () =>
  `RS-${Date.now().toString().slice(-8)}-${Math.floor(100 + Math.random() * 900)}`;

const parseAmount = (value) => Math.max(0, Number(String(value || 0).replace(/[^\d.-]/g, "")) || 0);
const money = (value) => `Rs ${Number(value || 0).toLocaleString()}`;
const getShipperLabel = (shipper) =>
  `${shipper.company || shipper.name}${shipper.accNum ? ` | #${shipper.accNum}` : ""}${shipper.phone ? ` | ${shipper.phone}` : ""}`;

const isShipperCustomer = (customer) =>
  Boolean(customer) &&
  (customer.role === "client" || customer.role === "shipper" || Boolean(customer.accNum));

const getShipperKey = (shipper) =>
  String(shipper._docId || shipper.accNum || shipper.email || shipper.name || "");

// A parcel belongs to a shipper when the shipment's sender account/email/name
// matches the shipper customer record.
const shipmentMatchesShipper = (shipment, shipper) => {
  if (!shipment || !shipper) return false;
  const shipmentAccount = String(shipment.shipperAccNum || "").trim().toLowerCase();
  const shipperAccount = String(shipper.accNum || "").trim().toLowerCase();
  if (shipmentAccount && shipperAccount && shipmentAccount === shipperAccount) return true;

  const shipmentEmail = String(shipment.senderEmail || "").trim().toLowerCase();
  const shipperEmail = String(shipper.email || "").trim().toLowerCase();
  if (shipmentEmail && shipperEmail && shipmentEmail === shipperEmail) return true;

  if (shipmentAccount || shipmentEmail) return false;
  const sender = String(shipment.sender || "").trim().toLowerCase();
  return Boolean(
    sender &&
    [shipper.name, shipper.company]
      .map((name) => String(name || "").trim().toLowerCase())
      .filter(Boolean)
      .includes(sender)
  );
};

function buildShipperOptions(customers) {
  const list = (customers || []).filter(isShipperCustomer);
  return [...new Map(
    list.map((shipper) => [
      String(shipper.accNum || shipper.email || shipper._docId || shipper.name || "").toLowerCase(),
      shipper,
    ])
  ).values()].sort((a, b) =>
    (a.company || a.name || "").localeCompare(b.company || b.name || "")
  );
}

function makeSheetParcel(shipment) {
  return {
    shipmentId: shipment.id,
    trackingId: shipment.id,
    cust: shipment.cust || "Consignee",
    receiverPhone: shipment.receiverPhone || "",
    receiverAddress: shipment.receiverAddress || "",
    city: shipment.city || "",
    shipper: shipment.sender || "",
    shipperPhone: shipment.senderPhone || "",
    senderAddress: shipment.senderAddress || shipment.returnAddress || "",
    codAmount: parseAmount(shipment.cod),
    deliveryCharges: parseAmount(shipment.deliveryCharges || shipment.deliveryCharge),
    shipmentDate: shipment.date || "",
    weight: Number(shipment.weight) || 0,
    pieces: Number(shipment.pieces) || 1,
    status: "Return Initiated",
    reason: shipment.returnReason || "",
    proofUrl: "",
  };
}

export default function ReturnSheetsPage({ initialMode = "list" }) {
  const navigate = useNavigate();
  const { sheetDocId } = useParams();
  const {
    shipments,
    customers,
    deliverySheets = [],
    returnSheets = [],
    createReturnSheet,
    updateReturnSheet,
    updateReturnSheetParcelStatus,
    settings,
  } = useContext(AppContext);

  const isEditorPage = initialMode !== "list";

  const [searchValue, setSearchValue] = useState("");
  const [shipperFilter, setShipperFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [editingDocId, setEditingDocId] = useState("");
  const [form, setForm] = useState(EMPTY_FORM);
  const [draftSheetNumber, setDraftSheetNumber] = useState(createSheetNumber);
  const [parcelSearch, setParcelSearch] = useState("");
  const [scannerOpen, setScannerOpen] = useState(false);
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sheetNotFound, setSheetNotFound] = useState(false);
  const [shipperDropdownOpen, setShipperDropdownOpen] = useState(false);
  const [shipperSearch, setShipperSearch] = useState("");
  const [printAfterSave, setPrintAfterSave] = useState("Yes");
  const videoRef = useRef(null);
  const [areaDropdownOpen, setAreaDropdownOpen] = useState(false);
  const [areaSearch, setAreaSearch] = useState("");
  const lastScanRef = useRef("");
  const lastScanTimeoutRef = useRef(null);
  const scannerHandlerRef = useRef(null);
  const routeInitRef = useRef("");

  const shippers = useMemo(() => buildShipperOptions(customers), [customers]);
  const selectedSheet = returnSheets.find((sheet) => sheet._docId === editingDocId);
  const logoUrl = settings.logoUrl || BRAND_LOGO_URL;
  const currentParcelIds = useMemo(() => new Set(form.parcels.map((parcel) => parcel.shipmentId)), [form.parcels]);
  const selectedShipper = useMemo(
    () => shippers.find((shipper) => getShipperKey(shipper) === String(form.shipperId || "")) || null,
    [shippers, form.shipperId]
  );

  const assignedToOtherOpenSheets = useMemo(() => new Set([
    ...deliverySheets
      .filter((sheet) => sheet.status === "Open")
      .flatMap((sheet) => (sheet.parcels || []).map((parcel) => parcel.shipmentId)),
    ...returnSheets
      .filter((sheet) => sheet.status === "Open" && sheet._docId !== editingDocId)
      .flatMap((sheet) => (sheet.parcels || []).map((parcel) => parcel.shipmentId)),
  ]), [deliverySheets, returnSheets, editingDocId]);

  const eligibleShipments = useMemo(() => shipments.filter((shipment) =>
    RETURN_SHEET_ASSIGNABLE_STATUSES.includes(shipment.status) &&
    !assignedToOtherOpenSheets.has(shipment.id) &&
    (!selectedShipper || shipmentMatchesShipper(shipment, selectedShipper))
  ), [shipments, assignedToOtherOpenSheets, selectedShipper]);

  const availableShipments = useMemo(() => eligibleShipments.filter((shipment) => !currentParcelIds.has(shipment.id)), [eligibleShipments, currentParcelIds]);

  const filteredAvailableShipments = useMemo(() => {
    const query = parcelSearch.trim().toLowerCase();
    return availableShipments.filter((shipment) =>
      !query ||
      [shipment.id, shipment.cust, shipment.city, shipment.sender]
        .some((value) => String(value || "").toLowerCase().includes(query)) ||
      shipmentMatchesTracking(shipment, parcelSearch)
    );
  }, [availableShipments, parcelSearch]);

  const cityOptions = useMemo(() => [...new Set([
    ...shipments.map((shipment) => shipment.city),
    ...customers.map((customer) => customer.city),
    ...returnSheets.map((sheet) => sheet.origin),
    ...(Array.isArray(settings?.cities) ? settings.cities : []),
    form.origin,
  ].map((c) => String(c || "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b)), [shipments, customers, returnSheets, settings?.cities, form.origin]);

  const allAreas = useMemo(() => [...new Set(
    [...DEFAULT_KARACHI_AREAS, ...returnSheets.map((s) => s.area), form.area]
      .map((a) => String(a || "").trim())
      .filter(Boolean)
  )].sort((a, b) => a.localeCompare(b)), [returnSheets, form.area]);

  const filteredShippers = useMemo(() => {
    const q = shipperSearch.trim().toLowerCase();
    return shippers.filter((shipper) =>
      !q || [shipper.name, shipper.company, shipper.accNum, shipper.email, shipper.phone]
        .some((v) => String(v || "").toLowerCase().includes(q))
    );
  }, [shippers, shipperSearch]);

  const filteredAreas = useMemo(() => {
    const q = areaSearch.trim().toLowerCase();
    return allAreas.filter((area) => !q || area.toLowerCase().includes(q));
  }, [allAreas, areaSearch]);

  const selectArea = (area) => {
    updateFormField("area", area);
    setAreaDropdownOpen(false);
    setAreaSearch(area);
  };

  const commitAreaText = () => {
    const query = areaSearch.trim();
    if (!query) return;
    const lower = query.toLowerCase();
    const match =
      allAreas.find((area) => area.toLowerCase() === lower) ||
      allAreas.find((area) => area.toLowerCase().startsWith(lower)) ||
      filteredAreas[0];
    if (match) {
      selectArea(match);
    } else {
      updateFormField("area", query);
      setAreaDropdownOpen(false);
      setAreaSearch(query);
    }
  };

  const renderAreaCombobox = ({ inputClassName, toggleClassName, panelClassName }) => (
    <div className="relative">
      <div className="flex">
        <input
          required
          value={areaSearch}
          onFocus={(event) => {
            setAreaSearch(form.area);
            setAreaDropdownOpen(true);
            event.target.select();
          }}
          onClick={() => setAreaDropdownOpen(true)}
          onChange={(event) => {
            setAreaSearch(event.target.value);
            setAreaDropdownOpen(true);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") setAreaDropdownOpen(false);
            if (event.key === "Enter") {
              event.preventDefault();
              commitAreaText();
            }
          }}
          placeholder="Type or select area"
          className={inputClassName}
        />
        <button
          type="button"
          onClick={() => setAreaDropdownOpen((open) => !open)}
          aria-label="Toggle area list"
          className={toggleClassName}
        >
          <ChevronDown size={14} className="mx-auto" />
        </button>
      </div>
      {areaDropdownOpen && (
        <div className={panelClassName}>
          <div role="listbox" aria-label="Available areas" className="max-h-40 overflow-y-auto">
            {filteredAreas.length === 0 ? (
              <p className="px-2 py-2 text-xs text-slate-500">No areas found.</p>
            ) : filteredAreas.map((area) => (
              <button
                key={area}
                type="button"
                role="option"
                aria-selected={form.area === area}
                onClick={() => selectArea(area)}
                className="block w-full px-2 py-2 text-left text-xs hover:bg-blue-50"
              >
                {area}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  const filteredSheets = useMemo(() => returnSheets.filter((sheet) => {
    const query = searchValue.trim().toLowerCase();
    const matchesText = !query || [
      sheet.id,
      sheet.shipperName || sheet.riderName,
      sheet.branch,
      sheet.area,
      ...(sheet.parcels || []).map((parcel) => parcel.trackingId || parcel.shipmentId),
    ].some((value) => String(value || "").toLowerCase().includes(query));
    const sheetAssigneeId = sheet.shipperId || sheet.riderId;
    const matchesShipper = shipperFilter === "All" || sheetAssigneeId === shipperFilter;
    const matchesStatus = statusFilter === "All" || sheet.status === statusFilter;
    const matchesFrom = !dateFrom || String(sheet.date || "") >= dateFrom;
    const matchesTo = !dateTo || String(sheet.date || "") <= dateTo;
    return matchesText && matchesShipper && matchesStatus && matchesFrom && matchesTo;
  }).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)), [returnSheets, searchValue, shipperFilter, statusFilter, dateFrom, dateTo]);

  const initializeNewSheet = () => {
    setEditingDocId("");
    setDraftSheetNumber(createSheetNumber());
    setForm({
      ...EMPTY_FORM(),
      origin: settings?.defaultOrigin || settings?.originCity || cityOptions[0] || "",
      shipperId: "",
    });
    setParcelSearch("");
    setScannerOpen(false);
    setFormError("");
    setSheetNotFound(false);
  };

  const initializeExistingSheet = (sheet) => {
    setEditingDocId(sheet._docId);
    setDraftSheetNumber(sheet.id || "");
    setForm({
      shipperId: sheet.shipperId || "",
      branch: sheet.branch || "",
      origin: sheet.origin || "",
      area: sheet.area || "",
      date: sheet.date || "",
      time: sheet.time || "",
      status: sheet.status || "Open",
      parcels: (sheet.parcels || []).map((parcel) => ({ ...parcel })),
    });
    setParcelSearch("");
    setScannerOpen(false);
    setFormError("");
    setSheetNotFound(false);
  };

  // Route-driven initialization, mirroring the delivery sheet page modes
  useEffect(() => {
    if (initialMode === "new" && routeInitRef.current !== "new") {
      routeInitRef.current = "new";
      initializeNewSheet();
      return;
    }

    if (initialMode === "edit" && sheetDocId) {
      if (routeInitRef.current === sheetDocId) return;
      const sheet = returnSheets.find((item) => item._docId === sheetDocId);
      if (sheet) {
        routeInitRef.current = sheetDocId;
        initializeExistingSheet(sheet);
      } else if (returnSheets.length > 0) {
        setSheetNotFound(true);
      }
    }
  }, [initialMode, sheetDocId, returnSheets]);

  const updateFormField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const selectShipper = (shipper) => {
    if (!shipper) return;
    setForm((current) => ({
      ...current,
      shipperId: getShipperKey(shipper),
      // Drop parcels that do not belong to the newly selected shipper
      parcels: current.parcels.filter((parcel) => {
        const shipment = shipments.find((item) => item.id === parcel.shipmentId);
        return shipment ? shipmentMatchesShipper(shipment, shipper) : false;
      }),
    }));
    setShipperSearch("");
    setShipperDropdownOpen(false);
    setFormError("");
  };

  const addShipmentToSheet = (shipment) => {
    if (!shipment) return false;
    if (!form.shipperId) {
      setFormError("Select a shipper for this return sheet before adding parcels.");
      return false;
    }
    if (!selectedShipper) {
      setFormError("The selected shipper could not be found. Please choose a shipper again.");
      return false;
    }
    if (!shipmentMatchesShipper(shipment, selectedShipper)) {
      setFormError(
        `Parcel ${shipment.id} does not belong to ${selectedShipper.company || selectedShipper.name || "the selected shipper"}.`
      );
      return false;
    }
    if (currentParcelIds.has(shipment.id)) {
      setFormError(`Parcel ${shipment.id} is already on this return sheet.`);
      return false;
    }
    if (assignedToOtherOpenSheets.has(shipment.id)) {
      setFormError(`Parcel ${shipment.id} is already assigned to another open sheet.`);
      return false;
    }
    if (!RETURN_SHEET_ASSIGNABLE_STATUSES.includes(shipment.status)) {
      setFormError(`Parcel ${shipment.id} is not eligible for return while its status is "${shipment.status}".`);
      return false;
    }
    setForm((current) => ({
      ...current,
      parcels: current.parcels.some((parcel) => parcel.shipmentId === shipment.id)
        ? current.parcels
        : [...current.parcels, makeSheetParcel(shipment)],
    }));
    setParcelSearch("");
    setFormError("");
    return true;
  };

  const addParcel = () => {
    const requestedId = parcelSearch.trim();
    if (!requestedId) return;
    const exactMatch = findShipmentByTrackingId(availableShipments, requestedId);
    const idMatches = availableShipments.filter((item) =>
      String(item.id || "").toLowerCase().includes(requestedId.toLowerCase()) ||
      shipmentMatchesTracking(item, requestedId)
    );
    const shipment = exactMatch || (idMatches.length === 1 ? idMatches[0] : null);
    if (!shipment) {
      setFormError(
        form.shipperId
          ? "No matching parcel found for this shipper. Check the CN number."
          : "Enter a valid CN number or choose a matching parcel."
      );
      return;
    }
    addShipmentToSheet(shipment);
  };

  const addScannedParcel = (payload) => {
    const shipment = findShipmentByTrackingId(availableShipments, payload);
    if (shipment) {
      addShipmentToSheet(shipment);
    } else {
      setFormError("Scanned parcel is not eligible for this return sheet.");
    }
  };
  scannerHandlerRef.current = addScannedParcel;

  useEffect(() => {
    if (!scannerOpen) return undefined;

    let controls;
    let cancelled = false;
    const startScanner = async () => {
      try {
        const { BrowserQRCodeReader } = await import("@zxing/browser");
        if (cancelled) return;

        const reader = new BrowserQRCodeReader();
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
            }, 1500);
            scannerHandlerRef.current?.(payload);
          }
        );
        if (cancelled) controls.stop();
      } catch (error) {
        if (cancelled) return;
        setScannerOpen(false);
        setFormError(`Could not start the camera: ${error.message || "Check camera permission and try again."}`);
      }
    };

    startScanner();
    return () => {
      cancelled = true;
      controls?.stop();
    };
  }, [scannerOpen, availableShipments]);

  useEffect(() => () => {
    window.clearTimeout(lastScanTimeoutRef.current);
  }, []);

  const updateParcel = (shipmentId, updates) => {
    setForm((current) => ({
      ...current,
      parcels: current.parcels.map((parcel) =>
        parcel.shipmentId === shipmentId ? { ...parcel, ...updates } : parcel
      ),
    }));
    if (editingDocId && updates.status && selectedSheet?.parcels?.some((parcel) => parcel.shipmentId === shipmentId)) {
      updateReturnSheetParcelStatus(editingDocId, shipmentId, updates.status).catch((error) => {
        setFormError(error.message || "Could not update parcel status.");
      });
    }
  };

  const removeParcel = (shipmentId) => {
    setForm((current) => ({
      ...current,
      parcels: current.parcels.filter((parcel) => parcel.shipmentId !== shipmentId),
    }));
  };

  const validateForm = () => {
    setFormError("");
    if (!form.shipperId) {
      setFormError("Select a shipper for this return sheet.");
      return false;
    }
    if (!selectedShipper) {
      setFormError("The selected shipper could not be found. Please choose a shipper again.");
      return false;
    }
    if (form.parcels.length === 0) {
      setFormError("Add at least one parcel to the return sheet.");
      return false;
    }
    const foreignParcel = form.parcels.find((parcel) => {
      const shipment = shipments.find((item) => item.id === parcel.shipmentId);
      return shipment && !shipmentMatchesShipper(shipment, selectedShipper);
    });
    if (foreignParcel) {
      setFormError(
        `Parcel ${foreignParcel.shipmentId} does not belong to ${selectedShipper.company || selectedShipper.name || "the selected shipper"}.`
      );
      return false;
    }
    if (!form.origin.trim() || !form.area.trim()) {
      setFormError("Select the return origin and area.");
      return false;
    }
    return true;
  };

  const buildPayload = () => ({
    ...form,
    ...(editingDocId ? {} : { id: draftSheetNumber }),
    shipperId: getShipperKey(selectedShipper),
    shipperName: selectedShipper?.company || selectedShipper?.name || "",
    shipperPhone: selectedShipper?.phone || "",
    parcels: form.parcels,
  });

  const handleSave = async () => {
    if (!validateForm()) return null;
    setSubmitting(true);
    try {
      const payload = buildPayload();
      let savedSheet = null;
      if (editingDocId) {
        await updateReturnSheet(editingDocId, payload);
        savedSheet = { ...selectedSheet, ...payload, _docId: editingDocId };
      } else {
        savedSheet = await createReturnSheet(payload);
        setEditingDocId(savedSheet._docId);
      }
      return savedSheet;
    } catch (error) {
      setFormError(error.message || "Could not save this return sheet.");
      return null;
    } finally {
      setSubmitting(false);
    }
  };

  const saveNewSheet = async (event) => {
    event.preventDefault();
    const savedSheet = await handleSave();
    if (savedSheet) {
      if (printAfterSave === "Yes") {
        handlePrint(savedSheet);
      }
      // Move to the sheet's own page, mirroring the delivery sheet flow
      navigate(`/return-sheets/${savedSheet._docId}`);
    }
  };

  const toggleSheetStatus = async (sheet) => {
    if (sheet.status === "Close") return;
    try {
      await updateReturnSheet(sheet._docId, { status: "Close" });
    } catch (error) {
      alert(error.message || "Could not update the return sheet.");
    }
  };

  const handlePrint = (sheetOverride) => {
    const sheet = sheetOverride || selectedSheet || {
      ...form,
      id: editingDocId ? selectedSheet?.id : draftSheetNumber,
      shipperName: selectedShipper?.company || selectedShipper?.name || "",
      shipperPhone: selectedShipper?.phone || "",
    };
    generateReturnSheetPDF(sheet, settings);
  };

  const goBack = () => navigate("/return-sheets");

  // ── Editor page (new / edit) ──────────────────────────────────────────────
  if (isEditorPage) {
    if (initialMode === "edit" && sheetNotFound) {
      return (
        <div className="p-5 lg:p-8">
          <Button type="button" variant="outline" onClick={goBack}>
            <ArrowLeft size={15} /> Back to return sheets
          </Button>
          <div className="mt-5 rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            This return sheet could not be found.
          </div>
        </div>
      );
    }

    return (
      <div className="min-h-screen bg-[#ddd] px-3 py-6 sm:px-5">
        <div className="mx-auto mb-5 flex max-w-[1200px] items-center justify-between">
          <Button type="button" variant="outline" onClick={goBack}>
            <ArrowLeft size={15} /> Back to Return Sheets
          </Button>
          <h1 className="text-xl font-bold text-black">
            {editingDocId ? `Edit Return Sheet ${selectedSheet?.id || ""}` : "New Return Sheet"}
          </h1>
        </div>
        <form onSubmit={saveNewSheet} className="mx-auto max-w-[1200px]">
          <div className="bg-white p-3 sm:p-4">
            <header className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded bg-white p-0.5">
                  <img src={logoUrl} alt="Flax Couriers" className="h-full w-full object-contain" />
                </div>
                <div>
                  <p className="text-sm font-bold leading-tight text-[#0A2342]">FLAX COURIERS</p>
                  <p className="text-[9px] text-slate-500">Courier &amp; Logistics</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-lg font-bold text-red-600">RS Number #{selectedSheet?.id || draftSheetNumber}</p>
                <p className="text-[10px] font-semibold text-slate-700">Date: {form.date}</p>
              </div>
            </header>

            <div className="grid gap-2 bg-[#f3f3f3] p-2 sm:grid-cols-2 lg:grid-cols-6">
              <label className="min-w-0 text-[11px] text-slate-800">
                <span className="mb-1 block">Shipper:</span>
                <div className="relative">
                  <div className="flex">
                    <input
                      required
                      readOnly
                      value={selectedShipper ? getShipperLabel(selectedShipper) : (form.shipperId ? "Selected shipper" : "")}
                      onClick={() => setShipperDropdownOpen(true)}
                      placeholder="----------"
                      aria-haspopup="listbox"
                      aria-expanded={shipperDropdownOpen}
                      className="h-8 w-full min-w-0 cursor-pointer border border-slate-300 bg-white px-2 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setShipperDropdownOpen((open) => !open)}
                      aria-label="Toggle shipper list"
                      className="h-8 w-8 shrink-0 border border-l-0 border-slate-300 bg-white text-slate-700"
                    >
                      <ChevronDown size={14} className="mx-auto" />
                    </button>
                  </div>
                  {shipperDropdownOpen && (
                    <div className="absolute left-0 top-full z-30 mt-1 w-full min-w-[220px] border border-slate-300 bg-white p-2 shadow-lg">
                      <input
                        autoFocus
                        value={shipperSearch}
                        onChange={(event) => setShipperSearch(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === "Escape") setShipperDropdownOpen(false);
                          if (event.key === "Enter") {
                            event.preventDefault();
                            if (filteredShippers[0]) selectShipper(filteredShippers[0]);
                          }
                        }}
                        placeholder="Search shipper"
                        aria-label="Search shipper options"
                        className="mb-2 h-8 w-full border border-slate-300 px-2 text-xs"
                      />
                      <div role="listbox" aria-label="Available shippers" className="max-h-40 overflow-y-auto">
                        {filteredShippers.length === 0 ? (
                          <p className="px-2 py-2 text-xs text-slate-500">No shippers found.</p>
                        ) : filteredShippers.map((item) => (
                          <button
                            key={getShipperKey(item)}
                            type="button"
                            role="option"
                            aria-selected={form.shipperId === getShipperKey(item)}
                            onClick={() => selectShipper(item)}
                            className="block w-full px-2 py-2 text-left text-xs hover:bg-blue-50"
                          >
                            {getShipperLabel(item)}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </label>
              <label className="min-w-0 text-[11px] text-slate-800">
                <span className="mb-1 block">Return Confirm?</span>
                <select value={form.status} onChange={(event) => updateFormField("status", event.target.value)} className="h-8 w-full min-w-0 border border-slate-300 bg-white px-2 text-xs">
                  <option value="Open">No</option>
                  <option value="Close">Yes</option>
                </select>
              </label>
              <label className="min-w-0 text-[11px] text-slate-800">
                <span className="mb-1 block">Origin:</span>
                <select required value={form.origin} onChange={(event) => updateFormField("origin", event.target.value)} className="h-8 w-full min-w-0 border border-slate-300 bg-white px-2 text-xs">
                  <option value="">Select city</option>
                  {cityOptions.map((city) => <option key={city} value={city}>{city}</option>)}
                </select>
              </label>
              <label className="min-w-0 text-[11px] text-slate-800">
                <span className="mb-1 block">Area:</span>
                {renderAreaCombobox({
                  inputClassName: "h-8 w-full min-w-0 border border-slate-300 bg-white px-2 text-xs",
                  toggleClassName: "h-8 w-8 shrink-0 border border-l-0 border-slate-300 bg-white text-slate-700",
                  panelClassName: "absolute left-0 top-full z-30 mt-1 w-full min-w-[200px] border border-slate-300 bg-white p-2 shadow-lg",
                })}
              </label>
              <label className="min-w-0 text-[11px] text-slate-800">
                <span className="mb-1 block">Sheet Date:</span>
                <input required type="date" value={form.date} onChange={(event) => updateFormField("date", event.target.value)} className="h-8 w-full min-w-0 border border-slate-300 bg-white px-2 text-xs" />
              </label>
              <label className="min-w-0 text-[11px] text-slate-800">
                <span className="mb-1 block">CN Number:</span>
                <span className="flex min-w-0 gap-1">
                  <input
                    value={parcelSearch}
                    onChange={(event) => setParcelSearch(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.keyCode === 13 || event.which === 13) {
                        event.preventDefault();
                        addParcel();
                      }
                    }}
                    placeholder="Enter Parcel CN"
                    className="h-8 min-w-0 flex-1 border border-slate-300 bg-white px-2 text-xs"
                  />
                  <button type="button" onClick={() => setScannerOpen((open) => !open)} title={scannerOpen ? "Stop QR scanner" : "Scan CN QR"} className="h-8 w-8 shrink-0 border border-slate-300 bg-white text-slate-700">
                    <Camera size={14} className="mx-auto" />
                  </button>
                  <button
                    type="button"
                    onClick={addParcel}
                    disabled={!parcelSearch.trim()}
                    className="h-8 shrink-0 border border-slate-300 bg-[#0A2342] px-2 text-[11px] font-semibold text-white disabled:opacity-50"
                  >
                    Add
                  </button>
                </span>
              </label>
              <label className="min-w-0 text-[11px] text-slate-800">
                <span className="mb-1 block">Print:</span>
                <select value={printAfterSave} onChange={(event) => setPrintAfterSave(event.target.value)} className="h-8 w-full min-w-0 border border-slate-300 bg-white px-2 text-xs">
                  <option>Yes</option>
                  <option>No</option>
                </select>
              </label>
            </div>

            {scannerOpen && (
              <div className="mt-2 max-w-md border border-slate-300 bg-slate-50 p-2">
                <video ref={videoRef} className="aspect-video w-full bg-slate-900 object-cover" muted />
                <p className="mt-1 text-[11px] text-slate-500">Scan a parcel QR code to add its CN number to this return sheet.</p>
              </div>
            )}
            {formError && <p role="alert" className="mt-2 text-xs text-red-700">{formError}</p>}

            <div className="mt-3 overflow-x-auto">
              <p className="mb-1 text-xs font-semibold text-black">Parcel List</p>
              <table className="w-full min-w-[900px] border-collapse text-left text-[11px]">
                <thead className="bg-black text-white">
                  <tr>
                    {["CN", "Total Weight", "Shipper Details", "Return Charges", "Net Total", "Shipment Date", "Return Confirm", "Delete"].map((heading) => (
                      <th key={heading} className="border-r border-white/30 px-2 py-1.5 last:border-0">{heading}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {form.parcels.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="h-[66px] rounded border border-dashed border-slate-300 bg-[#f5f5f5] text-center text-base font-semibold text-slate-400">
                        {form.shipperId ? "Parcel List is Empty Please Filter" : "Select a shipper first, then add parcels"}
                      </td>
                    </tr>
                  ) : form.parcels.map((parcel) => (
                    <tr key={parcel.shipmentId} className="border-b border-slate-200">
                      <td className="px-2 py-2 font-semibold text-[#0A2342]">{parcel.trackingId}</td>
                      <td className="px-2 py-2">{(Number(parcel.weight) || 0) * (Number(parcel.pieces) || 1)} kg</td>
                      <td className="px-2 py-2">
                        <p>{parcel.shipper || "—"}</p>
                        <p className="text-[10px] text-slate-500">{parcel.shipperPhone || ""}</p>
                      </td>
                      <td className="px-2 py-2">{money(parcel.deliveryCharges)}</td>
                      <td className="px-2 py-2 font-medium">{money((Number(parcel.codAmount) || 0) + (Number(parcel.deliveryCharges) || 0))}</td>
                      <td className="px-2 py-2">{parcel.shipmentDate || "—"}</td>
                      <td className="px-2 py-2">
                        <select value={parcel.status} onChange={(event) => updateParcel(parcel.shipmentId, { status: event.target.value })} className="w-28 border border-slate-300 px-1.5 py-1 text-xs">
                          {RETURN_SHEET_OUTCOME_STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
                        </select>
                      </td>
                      <td className="px-2 py-2 text-center">
                        <button type="button" onClick={() => removeParcel(parcel.shipmentId)} aria-label={`Delete ${parcel.trackingId}`} className="text-red-600 hover:text-red-800">
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="ml-auto mt-3 w-full max-w-[303px] border border-slate-300 bg-[#e8e8e8] text-sm">
              <div className="grid grid-cols-[1fr_1fr] border-b border-slate-300">
                <span className="border-r border-slate-300 px-2 py-2">Total Parcel</span>
                <span className="px-2 py-2 font-semibold">{form.parcels.length}</span>
              </div>
              <div className="grid grid-cols-[1fr_1fr]">
                <span className="border-r border-slate-300 px-2 py-2">Net Total</span>
                <span className="px-2 py-2 font-semibold">{money(form.parcels.reduce((sum, p) => sum + (Number(p.codAmount) || 0) + (Number(p.deliveryCharges) || 0), 0))}</span>
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={goBack} disabled={submitting} className="border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">Cancel</button>
              <button type="button" onClick={() => handlePrint()} disabled={form.parcels.length === 0} className="border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">Print</button>
              <button type="submit" disabled={submitting || form.parcels.length === 0} className="border border-slate-300 bg-[#0A2342] px-4 py-2 text-sm font-semibold text-white hover:bg-[#123566] disabled:opacity-50">
                {submitting ? "Saving..." : editingDocId ? "Update" : "Save"}
              </button>
            </div>
          </div>
        </form>

        <BulkStatusScannerModal
          isOpen={scannerOpen}
          onClose={() => setScannerOpen(false)}
          shipments={eligibleShipments}
          existingIds={Array.from(currentParcelIds)}
          onScanShipment={addScannedParcel}
          title="Return Sheet QR Scanner"
          subtitle="Scan or enter each CN / tracking ID to add parcels to this return sheet"
        />
      </div>
    );
  }

  // ── List page ─────────────────────────────────────────────────────────────
  return (
    <div className="space-y-5 p-5 lg:p-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-[#0A2342]">Return Sheets</h2>
          <p className="mt-1 text-[12.5px] text-slate-400">
            Assign failed/return parcels to shippers and reconcile return-to-shipper runs.
          </p>
        </div>
        <Button onClick={() => navigate("/return-sheets/new")}>
          <Plus size={16} /> Add Return Sheet
        </Button>
      </header>

      <TableShell
        title="Return Sheets"
        subtitle="Return manifests, shipper assignments, and parcel outcomes"
        searchValue={searchValue}
        onSearchChange={(event) => setSearchValue(event.target.value)}
        searchPlaceholder="Search sheet number, shipper, CN, or area..."
        filters={
          <div className="flex flex-wrap items-center gap-2">
            <select value={shipperFilter} onChange={(event) => setShipperFilter(event.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600">
              <option value="All">All Shippers</option>
              {shippers.map((shipper) => <option key={getShipperKey(shipper)} value={getShipperKey(shipper)}>{shipper.company || shipper.name}</option>)}
            </select>
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600">
              <option value="All">Open &amp; Close</option>
              <option value="Open">Open</option>
              <option value="Close">Close</option>
            </select>
            <input type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} aria-label="From date" className="rounded-xl border border-slate-200 px-2.5 py-2 text-sm" />
            <input type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} aria-label="To date" className="rounded-xl border border-slate-200 px-2.5 py-2 text-sm" />
            <Button type="button" variant="ghost" className="px-3 py-2 text-xs" onClick={() => { setSearchValue(""); setShipperFilter("All"); setStatusFilter("All"); setDateFrom(""); setDateTo(""); }}>
              Reset
            </Button>
          </div>
        }
        columns={["RS Number", "Shipper", "Origin / Area", "CN List", "Parcels", "Date", "Status", "Actions"]}
        rows={filteredSheets}
        renderRow={(sheet) => (
          <tr key={sheet._docId} className="border-b border-slate-50 hover:bg-slate-50/60">
            <td className="py-3.5 pr-4 font-semibold text-[#0A2342]">{sheet.id}</td>
            <td className="py-3.5 pr-4">
              <p className="font-medium text-slate-700">{sheet.shipperName || sheet.riderName || "Shipper"}</p>
              <p className="text-xs text-slate-400">{sheet.shipperPhone || sheet.riderPhone || ""}</p>
            </td>
            <td className="py-3.5 pr-4 text-slate-500">{[sheet.origin, sheet.area].filter(Boolean).join(" · ") || "—"}</td>
            <td className="max-w-56 py-3.5 pr-4 text-xs text-slate-500">
              {(sheet.parcels || []).map((parcel) => parcel.trackingId || parcel.shipmentId).join(", ") || "—"}
            </td>
            <td className="py-3.5 pr-4 text-slate-600">{sheet.totalParcels || sheet.parcels?.length || 0}</td>
            <td className="py-3.5 pr-4 text-slate-500">{sheet.date || "—"}</td>
            <td className="py-3.5 pr-4">
              {sheet.status === "Close" ? (
                <span className="rounded-full bg-rose-100 px-3 py-1 text-xs font-semibold text-rose-700">Close</span>
              ) : (
                <button type="button" onClick={() => toggleSheetStatus(sheet)} className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700" title="Click to close this sheet">
                  {sheet.status || "Open"}
                </button>
              )}
            </td>
            <td className="py-3.5">
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => navigate(`/return-sheets/${sheet._docId}`)} aria-label={`Open ${sheet.id}`} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#0A2342]">
                  <Eye size={15} />
                </button>
                <button type="button" onClick={() => handlePrint(sheet)} aria-label={`Print ${sheet.id}`} className="rounded-lg p-1.5 text-slate-400 hover:bg-amber-50 hover:text-[#0A2342]">
                  <FileText size={15} />
                </button>
              </div>
            </td>
          </tr>
        )}
      />
    </div>
  );
}
