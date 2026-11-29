import React, { useEffect, useState } from "react";
import axios from "axios";
import {
  AlertCircle,
  ArrowRight,
  BadgeCheck,
  Building2,
  Clock3,
  PackageSearch,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { apiClient } from "../api/client";
import type { DrugProduct, VerifyResponse } from "../types/api";

interface IncomingReservation {
  id: number;
  patient_name: string;
  patient_phone: string;
  drug_brand_name: string;
  quantity: number;
  status: string;
  expires_at: string;
}

interface PharmacyProfile {
  name: string;
  verification_status: "PENDING" | "APPROVED" | "REJECTED";
  subscription_active: boolean;
  subscription_expires_at: string | null;
}

const verificationStyles: Record<PharmacyProfile["verification_status"], string> = {
  PENDING: "bg-amber-50 text-amber-800 ring-amber-200",
  APPROVED: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  REJECTED: "bg-red-50 text-red-800 ring-red-200",
};

export const PharmacyPortalPage: React.FC = () => {
  const navigate = useNavigate();
  const [profile, setProfile] = useState<PharmacyProfile | null>(null);
  const [activeSubscription, setActiveSubscription] = useState(false);
  const [loading, setLoading] = useState(true);
  const [drugQuery, setDrugQuery] = useState("");
  const [drugResults, setDrugResults] = useState<DrugProduct[]>([]);
  const [selectedDrugId, setSelectedDrugId] = useState<number | null>(null);
  const [searchNotice, setSearchNotice] = useState("");
  const [stockStatus, setStockStatus] = useState("IN_STOCK");
  const [quantity, setQuantity] = useState(20);
  const [unitPrice, setUnitPrice] = useState("1500.00");
  const [notice, setNotice] = useState("");
  const [reservations, setReservations] = useState<IncomingReservation[]>([]);
  const [savingStock, setSavingStock] = useState(false);

  const loadReservations = async () => {
    try {
      const response = await apiClient.get<IncomingReservation[]>(
        "/pharmacies/reservations/incoming/"
      );
      setReservations(response.data);
    } catch {
      setNotice("Could not refresh reservations. Please try again.");
    }
  };

  useEffect(() => {
    let active = true;
    const loadPortal = async () => {
      try {
        const profileResponse = await apiClient.get<PharmacyProfile>(
          "/pharmacies/onboarding/"
        );
        if (!active) return;
        setProfile(profileResponse.data);
        setActiveSubscription(Boolean(
          profileResponse.data.subscription_active
          && profileResponse.data.subscription_expires_at
          && new Date(profileResponse.data.subscription_expires_at).getTime() > Date.now()
        ));
        if (profileResponse.data.verification_status === "APPROVED") {
          const reservationResponse = await apiClient.get<IncomingReservation[]>(
            "/pharmacies/reservations/incoming/"
          );
          if (active) setReservations(reservationResponse.data);
        }
      } catch (error: unknown) {
        if (axios.isAxiosError(error) && error.response?.status === 404) {
          navigate("/pharmacy/register", { replace: true });
          return;
        }
        if (active) setNotice("Could not load your pharmacy workspace. Please refresh.");
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadPortal();
    return () => {
      active = false;
    };
  }, [navigate]);

  const searchDrugs = async () => {
    if (!drugQuery.trim()) return;
    setSearchNotice("");
    setDrugResults([]);
    setSelectedDrugId(null);
    try {
      const response = await apiClient.get<VerifyResponse>("/drugs/verify/", {
        params: { q: drugQuery.trim() },
      });
      const results = response.data.drug
        ? [response.data.drug]
        : response.data.matches;
      setDrugResults(results);
      if (results.length === 0) setSearchNotice("No matching catalog items found.");
    } catch {
      setSearchNotice("Medicine search failed. Check your connection and try again.");
    }
  };

  const saveInventory = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedDrugId) {
      setNotice("Search for and select a medicine first.");
      return;
    }
    setSavingStock(true);
    setNotice("");
    try {
      await apiClient.post("/pharmacies/inventory/upsert/", {
        drug: selectedDrugId,
        stock_status: stockStatus,
        quantity: Number(quantity),
        unit_price: unitPrice ? Number(unitPrice) : null,
      });
      setNotice("Stock details saved.");
    } catch {
      setNotice("Could not update stock. Check the details and try again.");
    } finally {
      setSavingStock(false);
    }
  };

  const handleSubscribe = async () => {
    setNotice("");
    try {
      const response = await apiClient.post("/payments/initialize/", {});
      if (response.data.authorization_url) {
        window.location.assign(response.data.authorization_url);
      } else {
        setNotice("Payment checkout could not be opened.");
      }
    } catch {
      setNotice("Could not start checkout. Confirm approval and Paystack configuration.");
    }
  };

  const handleDecision = async (
    id: number,
    decision: "CONFIRMED" | "CANCELLED"
  ) => {
    try {
      await apiClient.patch(`/pharmacies/reservations/${id}/decision/`, {
        status: decision,
      });
      setReservations((items) =>
        items.map((item) =>
          item.id === id ? { ...item, status: decision } : item
        )
      );
    } catch {
      setNotice("Could not update this reservation. Refresh and try again.");
    }
  };

  if (loading) {
    return (
      <main className="mx-auto max-w-7xl px-5 py-16 text-center text-sm text-slate-500">
        Loading your pharmacy workspace…
      </main>
    );
  }

  if (!profile) {
    return (
      <main className="mx-auto max-w-2xl px-5 py-16">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <AlertCircle className="mx-auto h-8 w-8 text-amber-600" />
          <h1 className="mt-4 text-xl font-semibold text-slate-900">Workspace unavailable</h1>
          <p className="mt-2 text-sm text-slate-600">{notice || "Please register your pharmacy premises."}</p>
          <Link to="/pharmacy/register" className="mt-5 inline-flex rounded-xl bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white">
            Register premises
          </Link>
        </div>
      </main>
    );
  }

  const approved = profile.verification_status === "APPROVED";
  const pendingReservations = reservations.filter((item) => item.status === "PENDING").length;

  return (
    <main className="mx-auto max-w-7xl space-y-7 px-4 py-8 sm:px-8 lg:px-10 lg:py-10">
      <section className="flex flex-col justify-between gap-5 rounded-[1.75rem] bg-[#102e28] p-6 text-white sm:p-8 lg:flex-row lg:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.17em] text-emerald-100/60">
            Pharmacy workspace
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white">
            {profile.name}
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-emerald-50/70">
            Manage your listing, update stock, and respond to patient reservations.
          </p>
          <span className={`mt-4 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ring-1 ${verificationStyles[profile.verification_status]}`}>
            {profile.verification_status === "APPROVED" ? <BadgeCheck className="h-3.5 w-3.5" /> : <Clock3 className="h-3.5 w-3.5" />}
            {profile.verification_status === "APPROVED" ? "Premises approved" : `${profile.verification_status.toLowerCase()} review`}
          </span>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row lg:flex-col">
          <button
            type="button"
            disabled={!approved}
            onClick={handleSubscribe}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#d2f36b] px-4 text-sm font-semibold text-[#163323] transition hover:bg-[#c5e95c] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {activeSubscription ? "Renew subscription" : "Subscribe via Paystack"}
            <ArrowRight className="h-4 w-4" />
          </button>
          <Link
            to="/pharmacy/register"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/20 px-4 text-sm font-semibold text-white hover:bg-white/10"
          >
            <Building2 className="h-4 w-4" />
            Premises details
          </Link>
        </div>
      </section>

      {notice && (
        <div role="status" className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700">
          {notice}
        </div>
      )}

      {!approved ? (
        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-6 sm:p-8">
          <div className="flex items-start gap-4">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-800">
              <Clock3 className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-semibold text-amber-950">
                {profile.verification_status === "PENDING" ? "Your application is being reviewed" : "Your application needs attention"}
              </h2>
              <p className="mt-1 max-w-2xl text-sm leading-6 text-amber-900/80">
                {profile.verification_status === "PENDING"
                  ? "You’ll be able to publish stock and start a subscription once an administrator approves your premises."
                  : "Please review your premises details or contact the administrator before resubmitting."}
              </p>
              <Link to="/pharmacy/register" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-amber-950 underline underline-offset-4">
                Review premises details
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>
      ) : (
        <>
          <section className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-600">Subscription</span>
                <ShieldCheck className="h-5 w-5 text-emerald-700" />
              </div>
              <p className="mt-3 text-xl font-semibold text-slate-900">
                {activeSubscription ? "Active" : "Inactive"}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {activeSubscription && profile.subscription_expires_at
                  ? `Renews / expires ${new Date(profile.subscription_expires_at).toLocaleDateString()}`
                  : "Subscribe to appear as a verified stockist"}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-600">Open reservations</span>
                <Clock3 className="h-5 w-5 text-amber-600" />
              </div>
              <p className="mt-3 text-xl font-semibold text-slate-900">{pendingReservations}</p>
              <p className="mt-1 text-xs text-slate-500">Waiting for your response</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-600">Listing status</span>
                <BadgeCheck className="h-5 w-5 text-emerald-700" />
              </div>
              <p className="mt-3 text-xl font-semibold text-slate-900">
                {activeSubscription ? "Visible to patients" : "Not listed"}
              </p>
              <p className="mt-1 text-xs text-slate-500">Requires approval and an active plan</p>
            </div>
          </section>

          <section className="grid gap-6 lg:grid-cols-[.95fr_1.05fr]">
            <form onSubmit={saveInventory} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
              <div className="flex items-start gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-800">
                  <PackageSearch className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="font-semibold text-slate-900">Update medicine stock</h2>
                  <p className="mt-1 text-xs leading-5 text-slate-500">
                    Search the shared medicine catalog, then publish availability and price.
                  </p>
                </div>
              </div>
              <div className="mt-5 flex gap-2">
                <input
                  value={drugQuery}
                  onChange={(event) => setDrugQuery(event.target.value)}
                  placeholder="Medicine name or NAFDAC number"
                  aria-label="Search medicine catalog"
                  className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
                <button type="button" onClick={searchDrugs} className="rounded-xl border border-slate-300 px-3.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                  Search
                </button>
              </div>
              {searchNotice && <p role="status" className="mt-2 text-xs text-amber-800">{searchNotice}</p>}
              {drugResults.length > 0 && (
                <div className="mt-3 max-h-40 space-y-2 overflow-auto rounded-xl border border-slate-200 p-2">
                  {drugResults.map((drug) => (
                    <button
                      key={drug.id}
                      type="button"
                      onClick={() => setSelectedDrugId(drug.id)}
                      className={`w-full rounded-lg px-3 py-2 text-left transition ${
                        selectedDrugId === drug.id ? "bg-emerald-50 ring-1 ring-emerald-700" : "hover:bg-slate-50"
                      }`}
                    >
                      <span className="block text-sm font-semibold text-slate-900">{drug.brand_name}</span>
                      <span className="mt-0.5 block text-xs text-slate-500">
                        {drug.nafdac_reg_no} · {drug.status}
                      </span>
                    </button>
                  ))}
                </div>
              )}
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <label className="text-sm font-medium text-slate-700">
                  Availability
                  <select value={stockStatus} onChange={(event) => setStockStatus(event.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm">
                    <option value="IN_STOCK">In stock</option>
                    <option value="LOW_STOCK">Low stock</option>
                    <option value="OUT_OF_STOCK">Out of stock</option>
                  </select>
                </label>
                <label className="text-sm font-medium text-slate-700">
                  Units available
                  <input type="number" min={0} value={quantity} onChange={(event) => setQuantity(Number(event.target.value))}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm" />
                </label>
                <label className="text-sm font-medium text-slate-700 sm:col-span-2">
                  Unit price (₦)
                  <input type="number" min={0} step="0.01" value={unitPrice} onChange={(event) => setUnitPrice(event.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm" />
                </label>
              </div>
              <button type="submit" disabled={savingStock}
                className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-60">
                {savingStock ? "Saving..." : "Save stock update"}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold text-slate-900">Incoming reservations</h2>
                  <p className="mt-1 text-xs text-slate-500">Confirm or decline requests within the 2-hour hold window.</p>
                </div>
                <button type="button" onClick={() => void loadReservations()}
                  className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                  aria-label="Refresh reservations">
                  <RefreshCw className="h-4 w-4" />
                </button>
              </div>
              {reservations.length === 0 ? (
                <div className="mt-6 rounded-xl border border-dashed border-slate-200 px-4 py-10 text-center">
                  <Clock3 className="mx-auto h-6 w-6 text-slate-400" />
                  <p className="mt-3 text-sm font-medium text-slate-700">No incoming reservations</p>
                  <p className="mt-1 text-xs text-slate-500">Requests will appear here when patients reserve stock.</p>
                </div>
              ) : (
                <div className="mt-5 space-y-3">
                  {reservations.map((reservation) => (
                    <article key={reservation.id} className="rounded-xl border border-slate-200 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="text-sm font-semibold text-slate-900">{reservation.drug_brand_name}</h3>
                          <p className="mt-1 text-xs text-slate-600">
                            {reservation.patient_name} · {reservation.patient_phone}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {reservation.quantity} unit(s) · Expires {new Date(reservation.expires_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                          </p>
                        </div>
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-slate-600">
                          {reservation.status}
                        </span>
                      </div>
                      {reservation.status === "PENDING" && (
                        <div className="mt-3 flex gap-2">
                          <button type="button" onClick={() => handleDecision(reservation.id, "CONFIRMED")}
                            className="rounded-lg bg-emerald-800 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-900">
                            Confirm
                          </button>
                          <button type="button" onClick={() => handleDecision(reservation.id, "CANCELLED")}
                            className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                            Decline
                          </button>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>
          </section>
        </>
      )}
    </main>
  );
};
