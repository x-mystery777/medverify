import React, { useEffect, useState } from "react";
import axios from "axios";
import { ArrowLeft, ArrowRight, Building2, MapPin, ShieldCheck } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { apiClient } from "../api/client";

export const PharmacyOnboardingPage: React.FC = () => {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [pcnLicenseNo, setPcnLicenseNo] = useState("");
  const [superintendent, setSuperintendent] = useState("");
  const [licenseDocumentUrl, setLicenseDocumentUrl] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    let active = true;
    apiClient.get("/pharmacies/onboarding/")
      .then(({ data }) => {
        if (!active) return;
        setEditing(true);
        setName(data.name || "");
        setPcnLicenseNo(data.pcn_license_no || "");
        setSuperintendent(data.superintendent_pharmacist || "");
        setLicenseDocumentUrl(data.license_document_url || "");
        setAddress(data.address || "");
        setCity(data.city || "");
        setState(data.state || "");
        setLatitude(String(data.latitude || ""));
        setLongitude(String(data.longitude || ""));
      })
      .catch((error: unknown) => {
        if (axios.isAxiosError(error) && error.response?.status !== 404 && active) {
          setNotice("Could not load saved premises details.");
        }
      })
      .finally(() => {
        if (active) setLoadingProfile(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleUseLocation = () => {
    setNotice("");
    if (!navigator.geolocation) {
      setNotice("Location access is not available in this browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLatitude(position.coords.latitude.toFixed(6));
        setLongitude(position.coords.longitude.toFixed(6));
      },
      () => setNotice("Could not access your location. Enter coordinates manually.")
    );
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setNotice("");
    try {
      const payload = {
        name: name.trim(),
        pcn_license_no: pcnLicenseNo.trim(),
        superintendent_pharmacist: superintendent.trim(),
        license_document_url: licenseDocumentUrl.trim(),
        address: address.trim(),
        city: city.trim(),
        state: state.trim(),
        latitude: Number(latitude),
        longitude: Number(longitude),
      };
      if (editing) {
        await apiClient.patch("/pharmacies/onboarding/", payload);
      } else {
        await apiClient.post("/pharmacies/onboarding/", payload);
      }
      navigate("/pharmacy");
    } catch {
      setNotice("Could not submit pharmacy details. Check the information and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-8 lg:px-10 lg:py-12">
      <Link to="/" className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" />
        Home
      </Link>
      <div className="mt-5 grid gap-6 lg:grid-cols-[.72fr_1.28fr]">
        <aside className="rounded-[1.75rem] bg-[#102e28] p-7 text-white sm:p-9">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/10 text-[#d2f36b]">
            <Building2 className="h-6 w-6" />
          </span>
          <p className="mt-8 text-xs font-semibold uppercase tracking-[0.16em] text-emerald-100/60">
            Pharmacy onboarding
          </p>
          <h1 className="mt-3 text-3xl font-semibold leading-tight tracking-tight text-white">
            Let patients find your pharmacy.
          </h1>
          <p className="mt-4 text-sm leading-6 text-emerald-50/70">
            Submit your premises details for administrator review. Once approved,
            you can subscribe and publish stock.
          </p>
          <div className="mt-8 space-y-4">
            {[
              "Submit PCN premises details",
              "Wait for administrator review",
              "Subscribe and manage stock",
            ].map((step, index) => (
              <div key={step} className="flex items-center gap-3">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-white/20 text-xs font-semibold text-[#d2f36b]">
                  {index + 1}
                </span>
                <span className="text-sm text-emerald-50/75">{step}</span>
              </div>
            ))}
          </div>
          <div className="mt-9 flex gap-3 rounded-xl border border-white/10 bg-white/5 p-4">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#d2f36b]" />
            <p className="text-xs leading-5 text-emerald-50/65">
              Your pharmacy listing only becomes visible to patients after approval
              and an active subscription.
            </p>
          </div>
        </aside>

        <section className="rounded-[1.75rem] border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-700">
            Premises information
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
            {editing ? "Update premises details" : "Register your pharmacy"}
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Fields marked required are needed for review and nearby search.
          </p>
          {notice && (
            <p role="alert" className="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              {notice}
            </p>
          )}

          {loadingProfile ? (
            <p className="mt-6 text-sm text-slate-500">Checking for existing premises details…</p>
          ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="pharmacy-name" className="mb-1.5 block text-sm font-medium text-slate-700">
                  Pharmacy name *
                </label>
                <input id="pharmacy-name" required value={name} onChange={(event) => setName(event.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm" />
              </div>
              <div>
                <label htmlFor="pcn-license" className="mb-1.5 block text-sm font-medium text-slate-700">
                  PCN license number *
                </label>
                <input id="pcn-license" required value={pcnLicenseNo} onChange={(event) => setPcnLicenseNo(event.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm" />
              </div>
              <div>
                <label htmlFor="superintendent" className="mb-1.5 block text-sm font-medium text-slate-700">
                  Superintendent pharmacist
                </label>
                <input id="superintendent" value={superintendent} onChange={(event) => setSuperintendent(event.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm" />
              </div>
              <div>
                <label htmlFor="license-document" className="mb-1.5 block text-sm font-medium text-slate-700">
                  License document URL
                </label>
                <input id="license-document" type="url" value={licenseDocumentUrl} onChange={(event) => setLicenseDocumentUrl(event.target.value)}
                  placeholder="https://..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm" />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="pharmacy-address" className="mb-1.5 block text-sm font-medium text-slate-700">
                  Street address *
                </label>
                <input id="pharmacy-address" required value={address} onChange={(event) => setAddress(event.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm" />
              </div>
              <div>
                <label htmlFor="pharmacy-city" className="mb-1.5 block text-sm font-medium text-slate-700">
                  City *
                </label>
                <input id="pharmacy-city" required value={city} onChange={(event) => setCity(event.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm" />
              </div>
              <div>
                <label htmlFor="pharmacy-state" className="mb-1.5 block text-sm font-medium text-slate-700">
                  State *
                </label>
                <input id="pharmacy-state" required value={state} onChange={(event) => setState(event.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm" />
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-5">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Map coordinates</h3>
                  <p className="mt-1 text-xs leading-5 text-slate-500">
                    Used to calculate distance from patients.
                  </p>
                </div>
                <button type="button" onClick={handleUseLocation}
                  className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-100">
                  <MapPin className="h-4 w-4" />
                  Use current location
                </button>
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="latitude" className="mb-1.5 block text-xs font-medium text-slate-600">
                    Latitude *
                  </label>
                  <input id="latitude" required type="number" step="0.000001" min="-90" max="90" value={latitude}
                    onChange={(event) => setLatitude(event.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-sm" />
                </div>
                <div>
                  <label htmlFor="longitude" className="mb-1.5 block text-xs font-medium text-slate-600">
                    Longitude *
                  </label>
                  <input id="longitude" required type="number" step="0.000001" min="-180" max="180" value={longitude}
                    onChange={(event) => setLongitude(event.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-sm" />
                </div>
              </div>
            </div>

            <button type="submit" disabled={submitting}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 text-sm font-semibold text-white transition hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-60">
              {submitting ? "Saving..." : editing ? "Save premises details" : "Submit for review"}
              {!submitting && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>
          )}
        </section>
      </div>
    </main>
  );
};
