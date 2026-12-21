import { useState, useEffect, useMemo, useRef } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  FileText,
  Building2,
  User,
  Mail,
  Phone,
  MapPin,
  Calendar,
  Save,
  Upload,
  X,
  Plus,
  File,
  Trash2,
  Download,
} from "lucide-react";
import { useApp, isShipperCustomer } from "../context/AppContext";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import {
  formatPKR,
  parseMoney,
  formatInvoiceDate,
  generateInvoiceNumber,
  filterParcelsForInvoice,
  getInvoiceDailyOverview,
  summarizeLedger,
  collectInvoicedParcelKeys,
  resolveInvoiceParcels,
  findInvoiceCustomer,
} from "../lib/invoiceCalculations";
import { generateCustomerInvoicePDF } from "../lib/pdfGenerator";

export default function InvoiceFormPage({ readOnly = false }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const { shipments, customers, currentUser, settings, invoices, invoiceParcels, createInvoice, updateInvoice } = useApp();
  const shipperCustomers = useMemo(
    () => (customers || []).filter(isShipperCustomer),
    [customers]
  );
  const isExisting = !!id;
  const invoiceRecord = isExisting
    ? (invoices || []).find((invoice) => invoice._docId === id || invoice.id === id)
    : null;
  const isPaidInvoice = [invoiceRecord?.paymentStatus, invoiceRecord?.status]
    .some((status) => String(status || "").trim().toLowerCase() === "paid");
  const isFormReadOnly = readOnly || (isExisting && (!invoiceRecord || isPaidInvoice));
  const hydrated = useRef(false);
  const parcelsHydrated = useRef(false);

  // Form state
  const [form, setForm] = useState({
    customerId: "",
    invoiceNo: generateInvoiceNumber(new Date(), invoices || []),
    accountName: "",
    accountNumber: "",
    invoiceDate: new Date().toISOString().split("T")[0],
    taxType: "without tax",
    thirdPartyPayment: "Both",
    parcelFrom: "",
    parcelTo: "",
    parcelLimit: "",
    deliveredCOD: 0,
    insurance: 0,
    mtd: 0,
    vas: 0,
    gst: 0,
    whtIT: 0,
    whtST: 0,
    flyer: 0,
    fuel: 0,
    tradeDiscount: 0,
    otherCharges: 0,
    otherDiscount: 0,
    totalDelivery: 0,
    netTotal: 0,
    manualDelivery: false,
    paymentStatus: "Unpaid",
    note: "",
    branch: "Main Branch",
  });

  // Parcel selection state
  const [availableParcels, setAvailableParcels] = useState([]);
  const [selectedParcels, setSelectedParcels] = useState([]);
  const [parcelsLoaded, setParcelsLoaded] = useState(false);

  // Attachments state
  const [attachments, setAttachments] = useState([]);
  const [uploading, setUploading] = useState(false);

  // Loading and error states
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  // Load existing invoice if editing/viewing
  useEffect(() => {
    if (isExisting && invoices) {
      const invoice = invoices.find((inv) => inv._docId === id || inv.id === id);
      if (invoice && !hydrated.current) {
        hydrated.current = true;
        const matchedCustomer = findInvoiceCustomer(invoice, customers);
        const savedPaymentStatus = [invoice.paymentStatus, invoice.status]
          .some((status) => String(status || "").trim().toLowerCase() === "paid")
          ? "Paid"
          : "Unpaid";
        setForm({
          customerId: "",
          invoiceNo: "",
          accountName: "",
          accountNumber: "",
          invoiceDate: new Date().toISOString().split("T")[0],
          taxType: "without tax",
          thirdPartyPayment: "Both",
          parcelFrom: "",
          parcelTo: "",
          parcelLimit: "",
          deliveredCOD: 0,
          insurance: 0,
          mtd: 0,
          vas: 0,
          gst: 0,
          whtIT: 0,
          whtST: 0,
          flyer: 0,
          fuel: 0,
          tradeDiscount: 0,
          otherCharges: 0,
          otherDiscount: 0,
          totalDelivery: 0,
          netTotal: 0,
          manualDelivery: false,
          paymentStatus: "Unpaid",
          note: "",
          branch: "Main Branch",
          ...invoice,
          customerId: invoice.customerId || (matchedCustomer ? String(matchedCustomer._docId || matchedCustomer.id || "") : ""),
          invoiceNo: invoice.invoiceNo || "",
          accountName: invoice.accountName || "",
          accountNumber: invoice.accountNumber || "",
          invoiceDate: invoice.invoiceDate ? new Date(invoice.invoiceDate).toISOString().split("T")[0] : new Date().toISOString().split("T")[0],
          taxType: invoice.taxType || "without tax",
          thirdPartyPayment: invoice.thirdPartyPayment || "Both",
          parcelFrom: invoice.parcelFrom || "",
          parcelTo: invoice.parcelTo || "",
          parcelLimit: invoice.parcelLimit || "",
          paymentStatus: savedPaymentStatus,
          branch: invoice.branch || "Main Branch",
        });
      }
    }
  }, [isExisting, id, invoices, customers]);

  // Load the parcels linked to an existing invoice once data arrives
  useEffect(() => {
    if (!isExisting || parcelsHydrated.current || !invoices || !shipments) return;
    const invoice = invoices.find((inv) => inv._docId === id || inv.id === id);
    if (!invoice) return;
    if (shipments.length === 0 && invoiceParcels.length === 0) return;
    parcelsHydrated.current = true;
    const parcels = resolveInvoiceParcels(invoice, shipments, invoiceParcels);
    setSelectedParcels(parcels);
    setAvailableParcels(parcels);
    setParcelsLoaded(true);
  }, [isExisting, id, invoices, shipments, invoiceParcels]);

  // Auto-calculate charges when form values change.
  // Total delivery can be overridden manually via form.manualDelivery.
  useEffect(() => {
    const ledger = summarizeLedger({
      parcels: selectedParcels,
      charges: form,
      deliveredCOD: form.deliveredCOD,
    });

    const manual = Boolean(form.manualDelivery);
    const totalDelivery = manual ? Number(form.totalDelivery) || 0 : ledger.totalDelivery;
    const netTotal = Math.round((ledger.deliveredCOD - totalDelivery) * 100) / 100;

    setForm((prev) => ({
      ...prev,
      deliveredCOD: ledger.deliveredCOD,
      totalDelivery: manual ? prev.totalDelivery : ledger.totalDelivery,
      netTotal,
    }));
  }, [
    selectedParcels,
    form.insurance,
    form.mtd,
    form.vas,
    form.gst,
    form.flyer,
    form.fuel,
    form.otherCharges,
    form.whtIT,
    form.whtST,
    form.tradeDiscount,
    form.otherDiscount,
    form.deliveredCOD,
    form.manualDelivery,
    form.totalDelivery,
  ]);

  // Handle form field changes
  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: null }));
  };

  // Handle number inputs with validation
  const handleNumberChange = (field, value) => {
    const numValue = parseFloat(value) || 0;
    if (numValue < 0) return; // Block negative input
    handleChange(field, numValue);
  };

  // Manual override for total delivery charges
  const handleTotalDeliveryChange = (value) => {
    if (value === "") {
      setForm((prev) => ({ ...prev, totalDelivery: 0, manualDelivery: true }));
      return;
    }
    const numValue = parseFloat(value);
    if (isNaN(numValue) || numValue < 0) return;
    setForm((prev) => ({ ...prev, totalDelivery: numValue, manualDelivery: true }));
  };

  const handleAutoDelivery = () => {
    setForm((prev) => ({ ...prev, manualDelivery: false }));
  };

  // Auto-generate invoice number when customer changes
  const handleCustomerChange = (customerId) => {
    handleChange("customerId", customerId);
    if (customerId) {
      if (!isExisting) {
        const newInvoiceNo = generateInvoiceNumber(new Date(), invoices || []);
        handleChange("invoiceNo", newInvoiceNo);
      }
      // Auto-load parcels for this customer
      loadParcelsForCustomer(customerId);
    }
  };

  // Load parcels for a customer, respecting the date/limit/third-party
  // filters and excluding parcels already billed on other invoices
  const loadParcelsForCustomer = (customerId) => {
    const alreadyInvoiced = collectInvoicedParcelKeys(
      invoices,
      invoiceParcels,
      isExisting ? [id] : []
    );

    const filtered = filterParcelsForInvoice(
      shipments,
      {
        customerId,
        fromDate: form.parcelFrom || undefined,
        toDate: form.parcelTo || undefined,
        thirdPartyPayment: form.thirdPartyPayment,
        parcelLimit: form.parcelLimit,
        alreadyInvoicedIds: alreadyInvoiced,
      },
      customers
    );

    setAvailableParcels(filtered);
    setSelectedParcels(filtered); // Auto-select all
    setParcelsLoaded(true);
  };

  // Remove parcel from selection
  const handleRemoveParcel = (parcelToRemove) => {
    setSelectedParcels((prev) => 
      prev.filter((p) => (p._docId || p.id) !== (parcelToRemove._docId || parcelToRemove.id))
    );
  };

  // Recalculate COD when parcels change
  useEffect(() => {
    const totalCOD = selectedParcels.reduce((sum, p) => {
      const cod = p.cod || p.codAmount || "0";
      const numCod = typeof cod === "string" ? parseFloat(cod.replace(/[^\d.-]/g, "")) || 0 : Number(cod) || 0;
      return sum + numCod;
    }, 0);
    handleChange("deliveredCOD", totalCOD);
  }, [selectedParcels]);

  // Handle file upload
  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files);
    setUploading(true);

    for (const file of files) {
      if (file.size > 5 * 1024 * 1024) {
        alert(`File ${file.name} is too large. Max size is 5MB.`);
        continue;
      }

      try {
        // For now, just add to attachments state
        // In production, this would upload to Firebase Storage
        const attachment = {
          fileName: file.name,
          size: file.size,
          uploadedAt: new Date(),
        };
        setAttachments((prev) => [...prev, attachment]);
      } catch (error) {
        console.error("Error uploading file:", error);
      }
    }

    setUploading(false);
    e.target.value = ""; // Reset input
  };

  // Remove attachment
  const removeAttachment = (index) => {
    setAttachments((prev) => prev.filter((_, i) => i !== index));
  };

  // Handle form submission
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isFormReadOnly) return;
    setLoading(true);
    setErrors({});

    // Validate form
    const newErrors = {};
    if (!form.customerId) newErrors.customerId = "Customer is required";
    if (!form.invoiceNo) newErrors.invoiceNo = "Invoice number is required";
    if (!form.invoiceDate) newErrors.invoiceDate = "Invoice date is required";

    // Check if invoice number is unique (for new invoices)
    if (!isExisting && form.invoiceNo) {
      const existingInvoice = invoices.find((inv) => inv.invoiceNo === form.invoiceNo);
      if (existingInvoice) newErrors.invoiceNo = "Invoice number already exists";
    }

    // Check if invoice date is not in the future
    if (form.invoiceDate) {
      const invoiceDateStr = form.invoiceDate.split("T")[0];
      const todayStr = new Date().toISOString().split("T")[0];
      if (invoiceDateStr > todayStr) newErrors.invoiceDate = "Invoice date cannot be in the future";
    }

    if (selectedParcels.length === 0) {
      newErrors.parcels = "At least one parcel must be selected";
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      setLoading(false);
      return;
    }

    try {
      const customerName = selectedCustomer?.name || selectedCustomer?.company || "";
      const invoiceData = {
        ...form,
        customerName,
        customerBrand: selectedCustomer?.company && selectedCustomer?.company !== customerName ? selectedCustomer.company : "",
        shipperAccount: selectedCustomer?.accNum || "",
        parcelCount: selectedParcels.length,
        createdBy: currentUser?.name || currentUser?.email || "",
        createdAt: new Date(),
      };

      if (isExisting) {
        await updateInvoice(id, invoiceData, selectedParcels);
        alert("Invoice updated successfully");
      } else {
        await createInvoice(invoiceData, selectedParcels);
        alert("Invoice created successfully");
      }

      navigate("/invoices");
    } catch (error) {
      console.error("Error saving invoice:", error);
      alert(error.message || "Error saving invoice. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // Reset form
  const handleReset = () => {
    if (window.confirm("Are you sure you want to reset the form? This will clear all data.")) {
      setForm({
        customerId: "",
        invoiceNo: generateInvoiceNumber(new Date(), invoices || []),
        accountName: "",
        accountNumber: "",
        invoiceDate: new Date().toISOString().split("T")[0],
        taxType: "without tax",
        thirdPartyPayment: "Both",
        parcelFrom: "",
        parcelTo: "",
        parcelLimit: "",
        deliveredCOD: 0,
        insurance: 0,
        mtd: 0,
        vas: 0,
        gst: 0,
        whtIT: 0,
        whtST: 0,
        flyer: 0,
        fuel: 0,
        tradeDiscount: 0,
        otherCharges: 0,
        otherDiscount: 0,
        totalDelivery: 0,
        netTotal: 0,
        manualDelivery: false,
        paymentStatus: "Unpaid",
        note: "",
        branch: "Main Branch",
      });
      setSelectedParcels([]);
      setAvailableParcels([]);
      setAttachments([]);
      setParcelsLoaded(false);
      setErrors({});
    }
  };

  // Download the invoice as a PDF
  const handleDownloadPDF = async () => {
    if (!isExisting) {
      alert("Please save the invoice before downloading the PDF.");
      return;
    }
    try {
      const invoice = {
        ...form,
        customerName: selectedCustomer?.name || selectedCustomer?.company || form.customerName || "",
        parcelCount: selectedParcels.length,
        totalParcels: selectedParcels.length,
      };
      await generateCustomerInvoicePDF(invoice, selectedParcels, selectedCustomer, settings, dailyOverview);
    } catch (error) {
      console.error("Error generating invoice PDF:", error);
      alert("Could not generate the invoice PDF. Please try again.");
    }
  };

  // Get selected customer
  const selectedCustomer = shipperCustomers.find((c) => c._docId === form.customerId || c.id === form.customerId);
  const dailyOverview = useMemo(
    () => getInvoiceDailyOverview(form, shipments, customers),
    [shipments, customers, form.customerId, form.parcelFrom, form.parcelTo]
  );
  const dailyShipments = dailyOverview?.parcels || [];
  const dailyDeliveredCount = dailyShipments.filter(
    (shipment) => String(shipment.status || "").trim().toLowerCase() === "delivered"
  ).length;
  const dailyStatusCounts = dailyShipments.reduce((counts, shipment) => {
    const status = String(shipment.status || "Unknown").trim() || "Unknown";
    counts[status] = (counts[status] || 0) + 1;
    return counts;
  }, {});
  const dailyStatusRows = Object.entries(dailyStatusCounts).sort(([statusA], [statusB]) =>
    statusA.localeCompare(statusB)
  );
  const dailyCodTotal = dailyShipments.reduce(
    (total, shipment) => total + parseMoney(shipment.codAmount ?? shipment.cod),
    0
  );
  const dailyDeliveredCodTotal = dailyShipments.reduce(
    (total, shipment) => String(shipment.status || "").trim().toLowerCase() === "delivered"
      ? total + parseMoney(shipment.codAmount ?? shipment.cod)
      : total,
    0
  );
  const dailyDeliveryTotal = dailyShipments.reduce(
    (total, shipment) => total + parseMoney(shipment.deliveryCharges ?? shipment.deliveryCharge),
    0
  );
  const isSingleDayRange = Boolean(form.parcelFrom && form.parcelFrom === form.parcelTo);

  return (
    <div className="min-h-screen bg-[#e4e4e4] p-4">
      <div className="max-w-7xl mx-auto">
        {/* Back Link */}
        <Link to="/invoices" className="inline-flex items-center gap-2 text-slate-600 hover:text-slate-800 mb-4">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Back to Invoice List
        </Link>

        {/* Invoice Form */}
        <Card>
          <div className="p-0">
            {isFormReadOnly && (
              <div className="mx-6 mt-6 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                {isPaidInvoice
                  ? "This invoice is marked Paid and can no longer be edited."
                  : invoiceRecord
                    ? <>This invoice is in read-only view. Choose <strong>Edit Invoice</strong> to make changes.</>
                    : "Loading invoice details..."}
              </div>
            )}
            <form onSubmit={handleSubmit} className="p-6">
              <fieldset disabled={isFormReadOnly} className="border-0 m-0 p-0 min-w-0">
              {/* Header */}
              <div className="flex items-start justify-between mb-6 pb-4 border-b-2 border-slate-200">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 bg-[#e8cf45] rounded-lg flex items-center justify-center">
                    <Building2 className="w-10 h-10 text-white" />
                  </div>
                  <div>
                    <h1 className="text-2xl font-bold text-[#e8cf45]">{settings?.companyName || "Flax Couriers"}</h1>
                    <p className="text-slate-600 text-sm">Courier & Logistics</p>
                  </div>
                </div>
                <div className="text-right">
                  <h2 className="text-2xl font-bold text-red-600">Inv.No# {form.invoiceNo}</h2>
                  <p className="text-slate-600 text-sm">Date: {formatInvoiceDate(form.invoiceDate)}</p>
                </div>
              </div>

              {/* Top Bar Fields */}
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-6 p-4 bg-slate-50 rounded-lg">
                <div>
                  <label className="text-xs text-slate-600 uppercase">Shipper</label>
                  <select
                    value={form.customerId}
                    onChange={(e) => handleCustomerChange(e.target.value)}
                    className="w-full border-b border-slate-300 bg-transparent py-1 text-sm focus:outline-none focus:border-slate-500"
                  >
                    <option value="">Select Shipper</option>
                    {shipperCustomers.map((c) => (
                      <option key={c._docId || c.id} value={c._docId || c.id}>
                        {c.name || c.company}
                      </option>
                    ))}
                  </select>
                  {errors.customerId && <span className="text-red-500 text-xs">{errors.customerId}</span>}
                </div>
                <div>
                  <label className="text-xs text-slate-600 uppercase">Invoice Number</label>
                  <input
                    type="text"
                    value={form.invoiceNo}
                    onChange={(e) => handleChange("invoiceNo", e.target.value)}
                    className="w-full border-b border-slate-300 bg-transparent py-1 text-sm focus:outline-none focus:border-slate-500"
                  />
                  {errors.invoiceNo && <span className="text-red-500 text-xs">{errors.invoiceNo}</span>}
                </div>
                <div>
                  <label className="text-xs text-slate-600 uppercase">Account Name</label>
                  <select
                    value={form.accountName}
                    onChange={(e) => handleChange("accountName", e.target.value)}
                    className="w-full border-b border-slate-300 bg-transparent py-1 text-sm focus:outline-none focus:border-slate-500"
                  >
                    <option value="">Select Account</option>
                    <option value="EasyPaisa">EasyPaisa</option>
                    <option value="JazzCash">JazzCash</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs text-slate-600 uppercase">Account Number</label>
                  <input
                    type="text"
                    value={form.accountNumber}
                    onChange={(e) => handleChange("accountNumber", e.target.value)}
                    placeholder="Enter Account Number"
                    className="w-full border-b border-slate-300 bg-transparent py-1 text-sm focus:outline-none focus:border-slate-500"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-600 uppercase">Invoice Date</label>
                  <input
                    type="date"
                    value={form.invoiceDate}
                    onChange={(e) => handleChange("invoiceDate", e.target.value)}
                    className="w-full border-b border-slate-300 bg-transparent py-1 text-sm focus:outline-none focus:border-slate-500"
                  />
                  {errors.invoiceDate && <span className="text-red-500 text-xs">{errors.invoiceDate}</span>}
                </div>
                <div>
                  <label className="text-xs text-slate-600 uppercase">Tax</label>
                  <select
                    value={form.taxType}
                    onChange={(e) => handleChange("taxType", e.target.value)}
                    className="w-full border-b border-slate-300 bg-transparent py-1 text-sm focus:outline-none focus:border-slate-500"
                  >
                    <option value="with tax">With Tax</option>
                    <option value="without tax">Without Tax</option>
                  </select>
                </div>
              </div>

              {/* Two Column Info Section */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-6">
                {/* Left Column - Company Info */}
                <div>
                  <h3 className="font-semibold text-slate-700 mb-3 flex items-center gap-2">
                    <Building2 size={16} /> Company Information
                  </h3>
                  <div className="space-y-2 text-sm">
                    <div className="flex items-start gap-2">
                      <span className="font-semibold min-w-[100px]">Company:</span>
                      <span className="font-bold">{settings?.companyName || "Flax Couriers"}</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <span className="font-semibold min-w-[100px]">Address:</span>
                      <span className="font-bold">{settings?.address || "Karachi, Pakistan"}</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <Mail size={14} className="mt-1 text-slate-500" />
                      <span className="font-semibold min-w-[100px]">Email:</span>
                      <span className="font-bold">{settings?.email || "support@flaxcouriers.com"}</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <Phone size={14} className="mt-1 text-slate-500" />
                      <span className="font-semibold min-w-[100px]">Phone:</span>
                      <span className="font-bold">{settings?.phone || "0300-1234567"}</span>
                    </div>
                  </div>
                </div>

                {/* Right Column - Customer Info */}
                <div>
                  <h3 className="font-semibold text-slate-700 mb-3 flex items-center gap-2">
                    <User size={16} /> Shipper Information
                  </h3>
                  {selectedCustomer ? (
                    <div className="space-y-2 text-sm">
                      <div className="flex items-start gap-2">
                        <span className="font-semibold min-w-[100px]">Customer:</span>
                        <span className="font-bold">{selectedCustomer.name || selectedCustomer.company}</span>
                      </div>
                      <div className="flex items-start gap-2">
                        <MapPin size={14} className="mt-1 text-slate-500" />
                        <span className="font-semibold min-w-[100px]">Address:</span>
                        <span className="font-bold">{selectedCustomer.address || "-"}</span>
                      </div>
                      <div className="flex items-start gap-2">
                        <Mail size={14} className="mt-1 text-slate-500" />
                        <span className="font-semibold min-w-[100px]">Email:</span>
                        <span className="font-bold">{selectedCustomer.email || "-"}</span>
                      </div>
                      <div className="flex items-start gap-2">
                        <Phone size={14} className="mt-1 text-slate-500" />
                        <span className="font-semibold min-w-[100px]">Phone:</span>
                        <span className="font-bold">{selectedCustomer.phone || "-"}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="text-slate-400 italic">Select a shipper to view details</div>
                  )}
                </div>
              </div>

              {/* Parcel Filter Row */}
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-6 p-4 bg-slate-50 rounded-lg">
                <div className="flex items-center gap-2">
                  <label className="text-sm font-semibold">Third Party Payment:</label>
                  <select
                    value={form.thirdPartyPayment}
                    onChange={(e) => handleChange("thirdPartyPayment", e.target.value)}
                    className="border border-slate-300 rounded px-3 py-1 text-sm"
                  >
                    <option value="Both">Both</option>
                    <option value="Yes">Yes</option>
                    <option value="No">No</option>
                  </select>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <label className="text-sm">Parcel From:</label>
                    <input
                      type="date"
                      value={form.parcelFrom}
                      onChange={(e) => handleChange("parcelFrom", e.target.value)}
                      className="border border-slate-300 rounded px-2 py-1 text-sm"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="text-sm">To:</label>
                    <input
                      type="date"
                      value={form.parcelTo}
                      onChange={(e) => handleChange("parcelTo", e.target.value)}
                      className="border border-slate-300 rounded px-2 py-1 text-sm"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="text-sm">Limit:</label>
                    <input
                      type="number"
                      value={form.parcelLimit}
                      onChange={(e) => handleChange("parcelLimit", e.target.value)}
                      className="border border-slate-300 rounded px-2 py-1 text-sm w-20"
                      min="0"
                    />
                  </div>
                  <Button
                    onClick={() => {
                      if (form.customerId) {
                        loadParcelsForCustomer(form.customerId);
                      } else {
                        alert("Please select a customer first");
                      }
                    }}
                    className="bg-black text-white px-4 py-1 text-sm"
                  >
                    Filter
                  </Button>
                </div>
              </div>

              {selectedCustomer && (form.parcelFrom || form.parcelTo) && (
                <section className="mb-6 rounded-lg border border-slate-200 bg-white p-4">
                  <div className="mb-3">
                    <h3 className="font-semibold text-slate-700">
                      {isSingleDayRange ? "Daily shipment overview" : "Shipment overview"}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      All shipments for {selectedCustomer.name || selectedCustomer.company || "this shipper"} in the selected date range, including previously invoiced parcels. Click Filter above to refresh the invoice parcel selection below.
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
                    {[
                      ["Total parcels", dailyShipments.length],
                      ["Delivered", dailyDeliveredCount],
                      ["Other statuses", dailyShipments.length - dailyDeliveredCount],
                      ["Total COD", formatPKR(dailyCodTotal)],
                      ["Delivered COD", formatPKR(dailyDeliveredCodTotal)],
                      ["Delivery charges", formatPKR(dailyDeliveryTotal)],
                    ].map(([label, value]) => (
                      <div key={label} className="rounded-md bg-slate-50 p-3">
                        <p className="text-xs text-slate-500">{label}</p>
                        <p className="mt-1 text-sm font-semibold tabular-nums text-slate-800">{value}</p>
                      </div>
                    ))}
                  </div>
                  {dailyShipments.length > 0 ? (
                    <>
                      <div className="mt-4 max-w-md divide-y divide-slate-100">
                        {dailyStatusRows.map(([status, count]) => (
                          <div key={status} className="flex items-center justify-between py-2 text-sm">
                            <span className="text-slate-600">{status}</span>
                            <span className="font-medium tabular-nums text-slate-800">{count}</span>
                          </div>
                        ))}
                      </div>
                      <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200">
                        <table className="w-full min-w-[900px] text-sm">
                          <thead className="bg-slate-50">
                            <tr className="border-b border-slate-200">
                              <th className="px-3 py-2 text-left">#</th>
                              <th className="px-3 py-2 text-left">Tracking number</th>
                              <th className="px-3 py-2 text-left">Receiver</th>
                              <th className="px-3 py-2 text-left">Phone</th>
                              <th className="px-3 py-2 text-left">Destination</th>
                              <th className="px-3 py-2 text-left">Status</th>
                              <th className="px-3 py-2 text-right">Pieces / weight</th>
                              <th className="px-3 py-2 text-right">COD</th>
                              <th className="px-3 py-2 text-right">Delivery charge</th>
                            </tr>
                          </thead>
                          <tbody>
                            {dailyShipments.map((shipment, index) => (
                              <tr key={shipment._docId || shipment.id || index} className="border-b border-slate-100">
                                <td className="px-3 py-2 tabular-nums text-slate-500">{index + 1}</td>
                                <td className="px-3 py-2 font-mono text-xs">{shipment.trackingNo || shipment.id || shipment._docId || "—"}</td>
                                <td className="px-3 py-2">{shipment.receiverName || shipment.cust || "—"}</td>
                                <td className="px-3 py-2">{shipment.receiverPhone || "—"}</td>
                                <td className="px-3 py-2">{shipment.city || "—"}</td>
                                <td className="px-3 py-2">{shipment.status || "Unknown"}</td>
                                <td className="px-3 py-2 text-right">
                                  {[shipment.pieces, shipment.weight].filter((value) => value !== undefined && value !== "").join(" / ") || "—"}
                                </td>
                                <td className="px-3 py-2 text-right">{formatPKR(shipment.codAmount ?? shipment.cod)}</td>
                                <td className="px-3 py-2 text-right">
                                  {formatPKR(shipment.deliveryCharges ?? shipment.deliveryCharge)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  ) : (
                    <p className="mt-4 text-sm text-slate-500">No shipments found for this shipper and date range.</p>
                  )}
                </section>
              )}

              {/* Parcel List */}
              <div className="mb-6">
                <h3 className="font-semibold text-slate-700 mb-3">
                  Parcel List
                  <span className="ml-2 text-sm font-normal text-slate-500">
                    ({selectedParcels.length} {selectedParcels.length === 1 ? "parcel" : "parcels"})
                  </span>
                </h3>
                {!parcelsLoaded ? (
                  <div className="border-2 border-dashed border-slate-300 rounded-lg p-8 text-center text-slate-400">
                    Parcel List is Empty Please Filter
                  </div>
                ) : selectedParcels.length === 0 ? (
                  <div className="border-2 border-dashed border-slate-300 rounded-lg p-8 text-center text-slate-400">
                    No parcels found matching the filters
                  </div>
                ) : (
                  <div className="overflow-x-auto border border-slate-200 rounded-lg">
                    <table className="w-full text-sm">
                      <thead className="bg-slate-50">
                        <tr className="border-b border-slate-200">
                          <th className="py-2 px-3 text-left">#</th>
                          <th className="py-2 px-3 text-left">CN</th>
                          <th className="py-2 px-3 text-left">City</th>
                          <th className="py-2 px-3 text-left">COD</th>
                          <th className="py-2 px-3 text-left">Delivery Charge</th>
                          <th className="py-2 px-3 text-left">Status</th>
                          <th className="py-2 px-3 text-left">Delete</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedParcels.map((parcel, index) => (
                          <tr key={parcel.id || index} className="border-b border-slate-100 hover:bg-slate-50">
                            <td className="py-2 px-3 font-medium text-slate-500">{index + 1}</td>
                            <td className="py-2 px-3 font-mono text-xs">{parcel.trackingNo || parcel.id}</td>
                            <td className="py-2 px-3">{parcel.city || "-"}</td>
                            <td className="py-2 px-3">{formatPKR(parcel.cod || parcel.codAmount || "0")}</td>
                            <td className="py-2 px-3">{formatPKR(parcel.deliveryCharges || parcel.deliveryCharge || "0")}</td>
                            <td className="py-2 px-3">
                              <span className={`px-2 py-1 rounded-full text-xs ${
                                parcel.status === "Delivered"
                                  ? "bg-emerald-100 text-emerald-700"
                                  : parcel.status === "Returned"
                                  ? "bg-red-100 text-red-700"
                                  : "bg-amber-100 text-amber-700"
                              }`}>
                                {parcel.status}
                              </span>
                            </td>
                            <td className="py-2 px-3">
                              {isFormReadOnly ? (
                                <span
                                  className="inline-flex px-2 py-1 text-slate-300"
                                  title={isPaidInvoice ? "Paid invoice is locked" : "Read-only invoice"}
                                >
                                  <Trash2 size={16} />
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveParcel(parcel)}
                                  className="text-red-500 hover:text-red-700 hover:bg-red-50 px-2 py-1 rounded"
                                  title="Remove from invoice"
                                >
                                  <Trash2 size={16} />
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {errors.parcels && <span className="text-red-500 text-xs mt-1 block">{errors.parcels}</span>}
              </div>

              {/* Charges Block */}
              <div className="flex justify-end mb-6">
                <div className="w-full max-w-md space-y-3">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="flex justify-between items-center py-2 border-b border-slate-100">
                      <span className="text-sm text-slate-600">DELIVERED COD</span>
                      <input
                        type="number"
                        value={form.deliveredCOD}
                        onChange={(e) => handleNumberChange("deliveredCOD", e.target.value)}
                        className="w-32 px-2 py-1 border-b border-slate-300 text-right text-sm"
                        min="0"
                      />
                    </div>
                    <div className="flex justify-between items-center py-2 border-b border-slate-100">
                      <span className="text-sm text-slate-600">Insurance Amount</span>
                      <input
                        type="number"
                        value={form.insurance}
                        onChange={(e) => handleNumberChange("insurance", e.target.value)}
                        className="w-32 px-2 py-1 border-b border-slate-300 text-right text-sm"
                        min="0"
                      />
                    </div>
                    <div className="flex justify-between items-center py-2 border-b border-slate-100">
                      <span className="text-sm text-slate-600">MTD Amount</span>
                      <input
                        type="number"
                        value={form.mtd}
                        onChange={(e) => handleNumberChange("mtd", e.target.value)}
                        className="w-32 px-2 py-1 border-b border-slate-300 text-right text-sm"
                        min="0"
                      />
                    </div>
                    <div className="flex justify-between items-center py-2 border-b border-slate-100">
                      <span className="text-sm text-slate-600">Total VAS</span>
                      <input
                        type="number"
                        value={form.vas}
                        onChange={(e) => handleNumberChange("vas", e.target.value)}
                        className="w-32 px-2 py-1 border-b border-slate-300 text-right text-sm"
                        min="0"
                      />
                    </div>
                    <div className="flex justify-between items-center py-2 border-b border-slate-100">
                      <span className="text-sm text-slate-600">GST</span>
                      <input
                        type="number"
                        value={form.gst}
                        onChange={(e) => handleNumberChange("gst", e.target.value)}
                        className="w-32 px-2 py-1 border-b border-slate-300 text-right text-sm"
                        min="0"
                      />
                    </div>
                    <div className="flex justify-between items-center py-2 border-b border-slate-100">
                      <span className="text-sm text-slate-600">WHT IT v/s 6A</span>
                      <input
                        type="number"
                        value={form.whtIT}
                        onChange={(e) => handleNumberChange("whtIT", e.target.value)}
                        className="w-32 px-2 py-1 border-b border-slate-300 text-right text-sm"
                        min="0"
                      />
                    </div>
                    <div className="flex justify-between items-center py-2 border-b border-slate-100">
                      <span className="text-sm text-slate-600">WHT ST v/s 3</span>
                      <input
                        type="number"
                        value={form.whtST}
                        onChange={(e) => handleNumberChange("whtST", e.target.value)}
                        className="w-32 px-2 py-1 border-b border-slate-300 text-right text-sm"
                        min="0"
                      />
                    </div>
                    <div className="flex justify-between items-center py-2 border-b border-slate-100">
                      <span className="text-sm text-slate-600">Flyer Charges</span>
                      <input
                        type="number"
                        value={form.flyer}
                        onChange={(e) => handleNumberChange("flyer", e.target.value)}
                        className="w-32 px-2 py-1 border-b border-slate-300 text-right text-sm"
                        min="0"
                      />
                    </div>
                    <div className="flex justify-between items-center py-2 border-b border-slate-100">
                      <span className="text-sm text-slate-600">Fuel Charges</span>
                      <input
                        type="number"
                        value={form.fuel}
                        onChange={(e) => handleNumberChange("fuel", e.target.value)}
                        className="w-32 px-2 py-1 border-b border-slate-300 text-right text-sm"
                        min="0"
                      />
                    </div>
                    <div className="flex justify-between items-center py-2 border-b border-slate-100">
                      <span className="text-sm text-slate-600">Trade Discount</span>
                      <input
                        type="number"
                        value={form.tradeDiscount}
                        onChange={(e) => handleNumberChange("tradeDiscount", e.target.value)}
                        className="w-32 px-2 py-1 border-b border-slate-300 text-right text-sm"
                        min="0"
                      />
                    </div>
                    <div className="flex justify-between items-center py-2 border-b border-slate-100">
                      <span className="text-sm text-slate-600">Other Charges (+)</span>
                      <input
                        type="number"
                        value={form.otherCharges}
                        onChange={(e) => handleNumberChange("otherCharges", e.target.value)}
                        className="w-32 px-2 py-1 border-b border-slate-300 text-right text-sm"
                        min="0"
                      />
                    </div>
                    <div className="flex justify-between items-center py-2 border-b border-slate-100">
                      <span className="text-sm text-slate-600">Other Discount (-)</span>
                      <input
                        type="number"
                        value={form.otherDiscount}
                        onChange={(e) => handleNumberChange("otherDiscount", e.target.value)}
                        className="w-32 px-2 py-1 border-b border-slate-300 text-right text-sm"
                        min="0"
                      />
                    </div>
                  </div>

                  {/* Total Delivery Charges */}
                  <div className="py-3 border-t-2 border-slate-200">
                    <div className="flex justify-between items-center">
                      <span className="text-sm font-semibold">Total Delivery Charges</span>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          value={form.totalDelivery}
                          onChange={(e) => handleTotalDeliveryChange(e.target.value)}
                          className="w-36 px-2 py-1 border border-slate-300 rounded text-right text-sm font-semibold"
                          min="0"
                          step="0.01"
                        />
                        {form.manualDelivery && (
                          <button
                            type="button"
                            onClick={handleAutoDelivery}
                            className="text-xs text-blue-600 hover:underline whitespace-nowrap"
                            title="Recalculate automatically from parcels and charges"
                          >
                            Auto
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1 text-right">
                      {form.manualDelivery
                        ? "Manual amount — net total uses this value"
                        : "Auto-calculated from parcels and charges — type to override"}
                    </p>
                  </div>
                </div>
              </div>

              {/* Total Badge */}
              <div className={`rounded-lg p-4 mb-6 ${form.paymentStatus === "Paid" ? "bg-emerald-50" : "bg-red-50"}`}>
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-sm text-slate-600">Total Amount:</span>
                    <span className={`text-2xl font-bold ml-2 ${form.netTotal < 0 ? "text-red-600" : "text-emerald-600"}`}>
                      {formatPKR(Math.abs(form.netTotal))}
                    </span>
                    {form.netTotal < 0 && <span className="text-red-600 text-sm ml-1">(Negative)</span>}
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={form.paymentStatus}
                      onChange={(e) => handleChange("paymentStatus", e.target.value)}
                      className={`px-3 py-1 rounded text-sm font-semibold ${
                        form.paymentStatus === "Paid"
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-red-100 text-red-700"
                      }`}
                    >
                      <option value="Unpaid">Unpaid</option>
                      <option value="Paid">Paid</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Invoice Note */}
              <div className="mb-6">
                <div className="bg-slate-50 rounded-lg p-4">
                  <label className="text-sm font-semibold text-slate-700 flex items-center gap-2 mb-2">
                    <FileText size={16} /> Invoice Note:
                  </label>
                  <textarea
                    value={form.note}
                    onChange={(e) => handleChange("note", e.target.value)}
                    placeholder="Enter invoice note..."
                    className="w-full border border-slate-300 rounded px-3 py-2 text-sm resize-y"
                    rows="3"
                  />
                </div>
              </div>

              {/* Attachments */}
              <div className="mb-6">
                <div className="border-2 border-dashed border-slate-300 rounded-lg p-6 text-center">
                  <Upload size={32} className="mx-auto text-slate-400 mb-2" />
                  <h4 className="font-semibold text-slate-700 mb-2">Upload Attachments (Multiple)</h4>
                  <p className="text-sm text-slate-500 mb-3">Drag and drop files here or click to browse (Max 5MB per file)</p>
                  <input
                    type="file"
                    multiple
                    onChange={handleFileUpload}
                    className="hidden"
                    id="file-upload"
                    accept="image/*,.pdf,.doc,.docx,.xls,.xlsx"
                  />
                  <label
                    htmlFor="file-upload"
                    className="inline-block px-4 py-2 bg-slate-200 text-slate-700 rounded cursor-pointer hover:bg-slate-300 text-sm"
                  >
                    Choose Files
                  </label>
                  {uploading && <p className="text-sm text-slate-500 mt-2">Uploading... 70%</p>}
                </div>

                {/* File List */}
                {attachments.length > 0 && (
                  <div className="mt-4 space-y-2">
                    {attachments.map((attachment, index) => (
                      <div key={index} className="flex items-center justify-between p-2 bg-slate-50 rounded">
                        <div className="flex items-center gap-2">
                          <File size={16} className="text-slate-500" />
                          <span className="text-sm text-slate-700">{attachment.fileName}</span>
                          <span className="text-xs text-slate-500">({(attachment.size / 1024).toFixed(1)} KB)</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeAttachment(index)}
                          className="text-red-500 hover:text-red-700"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              </fieldset>

              {/* Action Buttons */}
              <div className="flex items-center gap-3 pt-4 border-t border-slate-200">
                {isFormReadOnly ? (
                  <>
                    <Button
                      type="button"
                      onClick={handleDownloadPDF}
                      disabled={!invoiceRecord}
                      className="bg-[#0A2342] text-white px-6 py-2"
                    >
                      <Download size={16} className="mr-2 inline" /> Download PDF
                    </Button>
                    {invoiceRecord && !isPaidInvoice && (
                      <Button
                        type="button"
                        onClick={() => navigate(`/invoices/${id}/edit`)}
                        className="bg-[#0A2342] text-white px-6 py-2"
                      >
                        Edit Invoice
                      </Button>
                    )}
                    <Button
                      type="button"
                      onClick={() => navigate("/invoices")}
                      className="bg-slate-500 text-white px-6 py-2"
                    >
                      Back to List
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      type="button"
                      onClick={handleReset}
                      className="bg-red-800 text-white px-8 py-2"
                    >
                      Reset
                    </Button>
                    <Button
                      type="button"
                      onClick={() => navigate("/invoices")}
                      className="bg-slate-500 text-white px-6 py-2"
                    >
                      Cancel
                    </Button>
                    {isExisting && (
                      <Button
                        type="button"
                        onClick={handleDownloadPDF}
                        className="bg-[#0A2342] text-white px-6 py-2"
                      >
                        <Download size={16} className="mr-2 inline" /> PDF
                      </Button>
                    )}
                    <Button
                      type="submit"
                      disabled={loading}
                      className="bg-emerald-600 text-white px-6 py-2"
                    >
                      {loading ? "Saving..." : "Save"}
                    </Button>
                  </>
                )}
              </div>
            </form>
          </div>
        </Card>
      </div>
    </div>
  );
}
