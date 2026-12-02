import React, { useContext, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { FileText, Printer, Save, ArrowLeft, Download } from "lucide-react";
import Button from "../components/ui/Button";
import { AppContext } from "../context/AppContext";
import { generateDeliverySheetPDF } from "../lib/pdfGenerator";
import { BRAND_LOGO_URL } from "../lib/constants";

const money = (value) => `Rs ${Number(value || 0).toLocaleString()}`;

export default function DeliverySheetPreview() {
  const navigate = useNavigate();
  const { sheetId } = useParams();
  const { deliverySheets, settings } = useContext(AppContext);
  const [sheet, setSheet] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!sheetId) {
      navigate("/delivery-sheets");
      return;
    }
    const found = deliverySheets.find((s) => s._docId === sheetId || s.id === sheetId);
    if (found) {
      setSheet(found);
    }
    setLoading(false);
  }, [sheetId, deliverySheets, navigate]);

  const handlePrint = () => {
    if (sheet) {
      generateDeliverySheetPDF(sheet, settings, { openPrintDialog: true });
    }
  };

  const handleDownload = () => {
    if (sheet) {
      generateDeliverySheetPDF(sheet, settings);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <p className="text-slate-600">Loading delivery sheet...</p>
      </div>
    );
  }

  if (!sheet) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <div className="text-center">
          <p className="text-slate-600 mb-4">Delivery sheet not found.</p>
          <Button onClick={() => navigate("/delivery-sheets")}>Back to Delivery Sheets</Button>
        </div>
      </div>
    );
  }

  const logoUrl = settings.logoUrl || BRAND_LOGO_URL;
  const parcels = sheet.parcels || [];
  const totalCOD = parcels.reduce((sum, p) => sum + (Number(p.codAmount) || 0), 0);

  return (
    <div className="min-h-screen bg-gray-100 p-4">
      <div className="max-w-4xl mx-auto">
        {/* Header Actions */}
        <div className="flex items-center justify-between mb-4">
          <Button variant="outline" onClick={() => navigate("/delivery-sheets")}>
            <ArrowLeft size={16} /> Back
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" onClick={handleDownload}>
              <Download size={16} /> Download PDF
            </Button>
            <Button onClick={handlePrint} className="!bg-red-600 hover:!bg-red-700 !text-white">
              <Printer size={16} /> PDF Save Or Print
            </Button>
          </div>
        </div>

        {/* Document */}
        <div className="bg-white shadow-lg rounded-lg overflow-hidden">
          {/* Header */}
          <div className="border-b-2 border-black p-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-16 h-16 flex items-center justify-center bg-white border border-gray-300">
                  <img src={logoUrl} alt="Logo" className="w-full h-full object-contain p-1" />
                </div>
                <div>
                  <h1 className="text-xl font-bold text-[#0A2342]">{settings.companyName || "FLAX COURIERS"}</h1>
                  <p className="text-sm text-slate-600">Courier & Logistics</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-sm font-semibold text-slate-700">DS NUMBER: <span className="text-red-600 font-bold">{sheet.id}</span></p>
                <p className="text-sm text-slate-600">Sheet Date: {sheet.date}</p>
              </div>
            </div>
          </div>

          {/* Sheet Details */}
          <div className="p-4 border-b border-gray-300">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div>
                <p className="text-slate-500 text-xs">Rider Name</p>
                <p className="font-semibold">{sheet.riderName || "—"}</p>
              </div>
              <div>
                <p className="text-slate-500 text-xs">Delivery Sheet Status</p>
                <p className="font-semibold">{sheet.status || "Open"}</p>
              </div>
              <div>
                <p className="text-slate-500 text-xs">Delivery Sheet Code</p>
                <p className="font-semibold">{sheet.id}</p>
              </div>
              <div>
                <p className="text-slate-500 text-xs">Created / Print</p>
                <p className="font-semibold">{sheet.createdBy || "admin"} · {sheet.date}</p>
              </div>
              <div>
                <p className="text-slate-500 text-xs">Origin</p>
                <p className="font-semibold">{sheet.origin || "—"}</p>
              </div>
              <div>
                <p className="text-slate-500 text-xs">Route</p>
                <p className="font-semibold">{sheet.area || "Other"}</p>
              </div>
              <div>
                <p className="text-slate-500 text-xs">Total Records</p>
                <p className="font-semibold">{sheet.totalParcels || parcels.length}</p>
              </div>
              <div>
                <p className="text-slate-500 text-xs">Total COD</p>
                <p className="font-semibold">{money(totalCOD)}</p>
              </div>
            </div>
          </div>

          {/* Parcel List */}
          <div className="p-4">
            <h2 className="text-lg font-bold text-black mb-3 border-b border-gray-300 pb-2">Parcel List</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="bg-gray-100 border-b-2 border-black">
                    <th className="border border-gray-300 px-2 py-2 text-left font-semibold">Customer / CN</th>
                    <th className="border border-gray-300 px-2 py-2 text-left font-semibold">Receiver Details</th>
                    <th className="border border-gray-300 px-2 py-2 text-left font-semibold">Receiver Phone</th>
                    <th className="border border-gray-300 px-2 py-2 text-left font-semibold">Shipper / COD</th>
                    <th className="border border-gray-300 px-2 py-2 text-center font-semibold">Signature</th>
                  </tr>
                </thead>
                <tbody>
                  {parcels.map((parcel, index) => (
                    <tr key={parcel.shipmentId || index}>
                      <td className="border border-gray-300 px-2 py-2">
                        <p className="font-semibold">{parcel.trackingId || parcel.shipmentId}</p>
                        <p className="text-xs text-slate-600">{parcel.cust || "—"}</p>
                      </td>
                      <td className="border border-gray-300 px-2 py-2 text-xs">
                        <p>Name: {parcel.cust || "—"}</p>
                        <p>Ad: {parcel.receiverAddress || "—"}</p>
                        <p>{parcel.city || ""}</p>
                      </td>
                      <td className="border border-gray-300 px-2 py-2 text-xs">
                        <p>Ph#: {parcel.receiverPhone || "N/A"}</p>
                        <p>Alt Ph#: N/A</p>
                      </td>
                      <td className="border border-gray-300 px-2 py-2 text-xs">
                        <p>{parcel.shipper || "—"}</p>
                        <p>{money(parcel.codAmount)}</p>
                        <p>Service: COD</p>
                      </td>
                      <td className="border border-gray-300 px-2 py-2 h-16">
                        {/* Signature placeholder */}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* QR Code Section */}
          <div className="p-4 border-t border-gray-300 flex justify-end">
            <div className="w-32 h-32 bg-white border border-gray-300 flex items-center justify-center">
              <div className="text-center">
                <FileText size={40} className="mx-auto text-slate-400 mb-1" />
                <p className="text-xs text-slate-500">QR Code</p>
              </div>
            </div>
          </div>

          {/* Signature Section */}
          <div className="p-4 border-t-2 border-black bg-gray-50">
            <h3 className="text-sm font-bold mb-4">Signature Section</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="border border-gray-300 p-3 h-24">
                <p className="text-xs text-slate-500 mb-1">COURIER OFFICER</p>
                <div className="flex-1 border-b border-gray-400"></div>
              </div>
              <div className="border border-gray-300 p-3 h-24">
                <p className="text-xs text-slate-500 mb-1">SECURITY OFFICER</p>
                <div className="flex-1 border-b border-gray-400"></div>
              </div>
              <div className="border border-gray-300 p-3 h-24">
                <p className="text-xs text-slate-500 mb-1">OPS OFFICER</p>
                <div className="flex-1 border-b border-gray-400"></div>
              </div>
              <div className="border border-gray-300 p-3 h-24">
                <p className="text-xs text-slate-500 mb-1">AMO OFFICER</p>
                <div className="flex-1 border-b border-gray-400"></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
