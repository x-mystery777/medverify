// src/pages/VerifyPage.tsx
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import Tesseract from "tesseract.js";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  MapPin,
  Search,
  ShieldAlert,
} from "lucide-react";
import { apiClient } from "../api/client";
import type { DrugProduct, VerifyResponse } from "../types/api";

const NAFDAC_REGEX = /\b[A-Z0-9]{2}-\d{4,6}\b/i;

export const VerifyPage: React.FC = () => {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<VerifyResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrStatus, setOcrStatus] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // Counterfeit report modal state
  const [showReportModal, setShowReportModal] = useState(false);
  const [batchNo, setBatchNo] = useState("");
  const [purchaseLocation, setPurchaseLocation] = useState("");
  const [notes, setNotes] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [reportSubmitted, setReportSubmitted] = useState(false);

  const runVerification = async (searchText: string) => {
    const cleaned = searchText.trim();
    if (!cleaned) return;

    setLoading(true);
    setErrorMsg("");
    setReportSubmitted(false);

    try {
      const res = await apiClient.get<VerifyResponse>("/drugs/verify/", {
        params: { q: cleaned },
      });
      setResult(res.data);
    } catch {
      setErrorMsg("Unable to reach verification service. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runVerification(query);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setOcrLoading(true);
    setOcrStatus("Scanning packaging label...");
    setErrorMsg("");

    try {
      const { data } = await Tesseract.recognize(file, "eng");
      const match = data.text.match(NAFDAC_REGEX);
      if (match) {
        const detectedCode = match[0].toUpperCase();
        setQuery(detectedCode);
        setOcrStatus(`Detected NAFDAC code: ${detectedCode}`);
        await runVerification(detectedCode);
      } else {
        setOcrStatus(
          "No NAFDAC code pattern detected clearly. Please type it manually."
        );
      }
    } catch {
      setOcrStatus("Failed to scan image. Please enter the code manually.");
    } finally {
      setOcrLoading(false);
      e.target.value = "";
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post("/drugs/report-counterfeit/", {
        nafdac_reg_no_entered: query.trim() || result?.query_entered || "UNKNOWN",
        batch_no: batchNo.trim(),
        purchase_location: purchaseLocation.trim(),
        image_url: imageUrl.trim(),
        notes: notes.trim(),
      });
      setReportSubmitted(true);
      setBatchNo("");
      setPurchaseLocation("");
      setNotes("");
      setImageUrl("");
    } catch {
      setErrorMsg("Could not submit counterfeit report.");
    }
  };

  const goToStockFinder = (drug: DrugProduct) => {
    navigate(`/stock?drugId=${drug.id}&drugName=${encodeURIComponent(drug.brand_name)}`);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">
          Verify NAFDAC Registration & Drug Authenticity
        </h1>
        <p className="text-slate-600 mt-1 text-sm">
          Enter a NAFDAC number (e.g., <span className="font-mono font-semibold">A4-1234</span>),
          search by drug name, or snap a photo of the medication pack.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Enter NAFDAC Reg No. or Drug Name..."
              className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <label className="inline-flex items-center justify-center gap-2 px-4 py-2.5 border border-slate-300 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer">
            <Camera className="w-4 h-4" />
            <span>{ocrLoading ? "Scanning..." : "Scan Pack"}</span>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleImageUpload}
              className="hidden"
              disabled={ocrLoading}
            />
          </label>

          <button
            type="submit"
            disabled={loading}
            className="px-6 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white font-medium rounded-xl disabled:opacity-60"
          >
            {loading ? "Checking..." : "Verify"}
          </button>
        </form>

        {ocrStatus && (
          <p className="text-xs text-slate-600 mt-2">{ocrStatus}</p>
        )}
        {errorMsg && (
          <p className="text-sm text-red-600 mt-3">{errorMsg}</p>
        )}
      </div>

      {result && (
        <div className="space-y-4">
          {result.outcome === "VERIFIED" && result.drug && (
            <div className="bg-emerald-50 border border-emerald-300 rounded-2xl p-6 space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="w-7 h-7 text-emerald-700 shrink-0" />
                  <div>
                    <span className="text-xs font-semibold uppercase tracking-wide text-emerald-800 bg-emerald-200/70 px-2.5 py-0.5 rounded-full">
                      Verified Registry Match
                    </span>
                    <h2 className="text-xl font-bold text-slate-900 mt-1">
                      {result.drug.brand_name}
                    </h2>
                    <p className="text-sm text-slate-700 font-mono">
                      NAFDAC: {result.drug.nafdac_reg_no}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => goToStockFinder(result.drug!)}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-medium rounded-xl"
                >
                  <MapPin className="w-4 h-4" />
                  Find Nearby Stock
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm bg-white/80 p-4 rounded-xl border border-emerald-200">
                <div><span className="font-semibold">Generic Name:</span> {result.drug.generic_name || "N/A"}</div>
                <div><span className="font-semibold">Dosage & Strength:</span> {result.drug.dosage_form} {result.drug.strength}</div>
                <div><span className="font-semibold">Manufacturer:</span> {result.drug.manufacturer || "N/A"}</div>
                <div><span className="font-semibold">Importer / Holder:</span> {result.drug.importer || "N/A"}</div>
              </div>
            </div>
          )}

          {result.outcome === "RECALLED" && result.drug && (
            <div className="bg-red-50 border border-red-300 rounded-2xl p-6 space-y-3">
              <div className="flex items-center gap-3">
                <ShieldAlert className="w-7 h-7 text-red-700 shrink-0" />
                <div>
                  <span className="text-xs font-semibold uppercase bg-red-200 text-red-900 px-2.5 py-0.5 rounded-full">
                    Recalled / Flagged Product
                  </span>
                  <h2 className="text-xl font-bold text-red-950 mt-1">
                    {result.drug.brand_name} ({result.drug.nafdac_reg_no})
                  </h2>
                </div>
              </div>
              <p className="text-sm text-red-900">
                {result.drug.recall_reason ||
                  "This product has been flagged or recalled in the registry. Do not use."}
              </p>
            </div>
          )}

          {result.outcome === "EXPIRED" && result.drug && (
            <div className="bg-orange-50 border border-orange-300 rounded-2xl p-6 space-y-3">
              <div className="flex items-center gap-3">
                <AlertTriangle className="w-7 h-7 text-orange-700 shrink-0" />
                <div>
                  <span className="text-xs font-semibold uppercase bg-orange-200 text-orange-950 px-2.5 py-0.5 rounded-full">
                    Expired Registry Record
                  </span>
                  <h2 className="text-xl font-bold text-orange-950 mt-1">
                    {result.drug.brand_name} ({result.drug.nafdac_reg_no})
                  </h2>
                </div>
              </div>
              <p className="text-sm text-orange-950">
                This registry record is expired. Do not use the product until a licensed pharmacist confirms its status.
              </p>
            </div>
          )}

          {result.outcome === "SEARCH_MATCHES" && (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
              <h2 className="font-bold text-slate-900">
                Matching Catalog Entries ({result.matches.length})
              </h2>
              <div className="divide-y divide-slate-100">
                {result.matches.map((item) => (
                  <div
                    key={item.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">
                        {item.brand_name}{" "}
                        <span className="text-xs font-mono text-slate-500">
                          ({item.nafdac_reg_no})
                        </span>
                      </p>
                      <p className="text-xs text-slate-600">
                        {item.generic_name} • {item.dosage_form} {item.strength} • {item.manufacturer}
                      </p>
                      <span className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide ${
                        item.status === "ACTIVE"
                          ? "bg-emerald-100 text-emerald-800"
                          : item.status === "RECALLED"
                            ? "bg-red-100 text-red-800"
                            : "bg-amber-100 text-amber-900"
                      }`}>
                        {item.status === "ACTIVE" ? "Active registry record" : item.status === "RECALLED" ? "Recalled / flagged" : "Expired record"}
                      </span>
                      {item.status === "RECALLED" && item.recall_reason && (
                        <p className="mt-1 text-xs text-red-700">{item.recall_reason}</p>
                      )}
                    </div>
                    <button
                      onClick={() => goToStockFinder(item)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white rounded-lg"
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      Check Stock
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {result.outcome === "UNRECOGNIZED" && (
            <div className="bg-amber-50 border border-amber-300 rounded-2xl p-6 space-y-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-6 h-6 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <h2 className="font-bold text-amber-950">
                    Unrecognized NAFDAC Number or Drug Record
                  </h2>
                  <p className="text-sm text-amber-900 mt-1">
                    We could not confirm &ldquo;{result.query_entered}&rdquo; in our registry.
                    Verify spelling or submit a suspected counterfeit report below.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowReportModal(true)}
                className="px-4 py-2 bg-amber-800 hover:bg-amber-900 text-white text-sm font-medium rounded-xl"
              >
                Report Suspected Counterfeit
              </button>
            </div>
          )}

          <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-xl p-3">
            {result.disclaimer}
          </p>
          <p className="text-xs leading-5 text-slate-500">
            Registry results do not replace physical inspection of packaging,
            batch numbers, expiry dates, and security seals. Consult a licensed
            pharmacist if you are uncertain about a medicine.
          </p>
        </div>
      )}

      {showReportModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-bold text-slate-900">
              Report Suspected Counterfeit
            </h3>
            {reportSubmitted ? (
              <div className="space-y-4">
                <p className="text-sm text-emerald-700 font-medium">
                  Report submitted. Thank you for helping keep patients safe.
                </p>
                <button
                  onClick={() => setShowReportModal(false)}
                  className="w-full py-2 bg-slate-900 text-white rounded-xl text-sm"
                >
                  Close
                </button>
              </div>
            ) : (
              <form onSubmit={handleReportSubmit} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Purchase Location / Pharmacy Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={purchaseLocation}
                    onChange={(e) => setPurchaseLocation(e.target.value)}
                    placeholder="e.g., Ikeja / Street vendor / Pharmacy name"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Batch Number (if visible)
                  </label>
                  <input
                    type="text"
                    value={batchNo}
                    onChange={(e) => setBatchNo(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Photo URL (optional)
                  </label>
                  <input
                    type="url"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Additional Notes
                  </label>
                  <textarea
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowReportModal(false)}
                    className="px-4 py-2 text-sm text-slate-600"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 text-sm font-medium bg-red-700 hover:bg-red-800 text-white rounded-xl"
                  >
                    Submit Report
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};