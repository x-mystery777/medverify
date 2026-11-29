// src/pages/StockFinderPage.tsx
import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { APIProvider, Map, Marker } from "@vis.gl/react-google-maps";
import { Clock, Crosshair, MapPin, ShieldCheck } from "lucide-react";
import { apiClient } from "../api/client";
import type { NearbyPharmacyItem, NearbyPharmaciesResponse } from "../types/api";

const mapsKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "";
const GMAPS_KEY = mapsKey.includes("your_google_maps_api_key") ? "" : mapsKey;
// Default fallback center: Ikeja, Lagos
const DEFAULT_CENTER = { lat: 6.6018, lng: 3.3515 };

export const StockFinderPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialDrugId = searchParams.get("drugId") || "";
  const initialDrugName = searchParams.get("drugName") || "";

  const drugId = initialDrugId;
  const [coords, setCoords] = useState<{ lat: number; lng: number }>(DEFAULT_CENTER);
  const [radiusKm, setRadiusKm] = useState<number>(5);
  const [stockData, setStockData] = useState<NearbyPharmaciesResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [address, setAddress] = useState("");
  const [locationError, setLocationError] = useState("");
  const [stockError, setStockError] = useState("");

  // Reservation modal state
  const [selectedPharmacy, setSelectedPharmacy] = useState<NearbyPharmacyItem | null>(null);
  const [patientName, setPatientName] = useState("");
  const [patientPhone, setPatientPhone] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [reserveMessage, setReserveMessage] = useState("");

  const fetchNearbyPharmacies = async (
    targetDrugId: string,
    lat: number,
    lng: number,
    radius: number
  ) => {
    if (!targetDrugId) {
      setStockData(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setStockError("");
    try {
      const res = await apiClient.get<NearbyPharmaciesResponse>("/pharmacies/nearby/", {
        params: {
          drug_id: targetDrugId,
          lat,
          lng,
          radius,
        },
      });
      setStockData(res.data);
    } catch {
      setStockData(null);
      setStockError("Could not load nearby stock. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNearbyPharmacies(drugId, coords.lat, coords.lng, radiusKm);
  }, [drugId, coords.lat, coords.lng, radiusKm]);

  const handleUseMyLocation = () => {
    setLocationError("");
    if (!navigator.geolocation) {
      setLocationError("Location access is not available in this browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
      },
      () => {
        setLocationError("Location access was denied. Search using an address or the fallback location.");
      }
    );
  };

  const handleAddressSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocationError("");
    if (!address.trim()) return;

    if (!GMAPS_KEY) {
      setLocationError("Set VITE_GOOGLE_MAPS_API_KEY to enable address lookup.");
      return;
    }

    try {
      const params = new URLSearchParams({
        address: address.trim(),
        key: GMAPS_KEY,
      });
      const response = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?${params.toString()}`
      );
      const data = await response.json();
      if (data.status !== "OK" || !data.results?.length) {
        setLocationError("Address not found. Try a more specific location.");
        return;
      }
      const location = data.results[0].geometry.location;
      setCoords({
        lat: Number(location.lat),
        lng: Number(location.lng),
      });
    } catch {
      setLocationError("Unable to look up that address.");
    }
  };

  const handleReserveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPharmacy || !stockData) return;

    try {
      await apiClient.post("/pharmacies/reservations/", {
        patient_name: patientName,
        patient_phone: patientPhone,
        pharmacy: selectedPharmacy.pharmacy_id,
        drug: stockData.drug.id,
        quantity,
      });
      setReserveMessage(
        `2-hour hold requested at ${selectedPharmacy.name}. Please arrive within 2 hours.`
      );
      setPatientName("");
      setPatientPhone("");
      setQuantity(1);
    } catch {
      setReserveMessage("Could not place reservation. Check stock availability and try again.");
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-wrap items-end gap-4">
        <form onSubmit={handleAddressSearch} className="flex items-end gap-2">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Address
            </label>
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Enter area or address"
              className="w-56 px-3 py-2 border border-slate-300 rounded-xl text-sm"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium rounded-xl"
          >
            Search
          </button>
        </form>

        <div className="min-w-36">
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Medicine
          </label>
          <p className="max-w-56 truncate rounded-xl bg-slate-100 px-3 py-2 text-sm text-slate-700">
            {initialDrugName || "Select from medicine check"}
          </p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Search Radius
          </label>
          <select
            value={radiusKm}
            onChange={(e) => setRadiusKm(Number(e.target.value))}
            className="px-3 py-2 border border-slate-300 rounded-xl text-sm"
          >
            <option value={5}>5 km</option>
            <option value={10}>10 km</option>
            <option value={25}>25 km</option>
          </select>
        </div>

        <button
          type="button"
          onClick={handleUseMyLocation}
          className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium rounded-xl"
        >
          <Crosshair className="w-4 h-4" />
          Use My Location
        </button>

        <div className="text-xs text-slate-500 ml-auto">
          Coords: {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
        </div>
        {locationError && (
          <p className="w-full text-xs text-amber-700">{locationError}</p>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-3">
          <h2 className="font-bold text-slate-900">
            {loading
              ? "Searching Verified Stockists..."
              : `Verified Stockists Nearby (${stockData?.count ?? 0})`}
          </h2>

          {!drugId && (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-7 text-center">
              <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-emerald-50 text-emerald-800">
                <MapPin className="h-5 w-5" />
              </span>
              <h3 className="mt-4 font-semibold text-slate-900">Choose a medicine first</h3>
              <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-600">
                Verify or search a medicine, then open StockFinder to see nearby participating pharmacies.
              </p>
              <Link
                to="/verify"
                className="mt-5 inline-flex min-h-10 items-center rounded-xl bg-emerald-800 px-4 text-sm font-semibold text-white hover:bg-emerald-900"
              >
                Go to medicine check
              </Link>
            </div>
          )}

          {stockError && (
            <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
              {stockError}
            </p>
          )}

          {stockData?.results.map((item) => (
            <div
              key={item.pharmacy_id}
              className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-bold text-slate-900">{item.name}</h3>
                  <p className="text-xs text-slate-600 flex items-center gap-1 mt-0.5">
                    <MapPin className="w-3.5 h-3.5" />
                    {item.address}, {item.city} ({item.distance_km} km away)
                  </p>
                </div>
                {item.is_verified_stockist && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold bg-emerald-100 text-emerald-800 px-2.5 py-1 rounded-full">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Verified Stockist
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                <span className="font-semibold text-slate-800">
                  Status: {item.stock_status.replace("_", " ")} ({item.quantity} units)
                  {item.unit_price ? ` • ₦${item.unit_price}` : ""}
                </span>

                <button
                  type="button"
                  onClick={() => {
                    setReserveMessage("");
                    setSelectedPharmacy(item);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white font-medium rounded-lg"
                >
                  <Clock className="w-3.5 h-3.5" />
                  Reserve (2h Hold)
                </button>
              </div>

              {item.stale_warning && (
                <p className="text-[11px] text-amber-700">
                  Stock update is over 7 days old — confirm by phone before traveling.
                </p>
              )}
            </div>
          ))}
          {drugId && !loading && stockData?.results.length === 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center">
              <h3 className="font-semibold text-slate-900">No nearby stock found</h3>
              <p className="mt-1 text-sm text-slate-600">
                Try a wider radius or another location. Availability may change as pharmacies update stock.
              </p>
            </div>
          )}
        </div>

        <div className="h-[460px] rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
          {GMAPS_KEY ? (
            <APIProvider apiKey={GMAPS_KEY}>
              <Map
                defaultCenter={coords}
                center={coords}
                defaultZoom={12}
                gestureHandling="greedy"
                disableDefaultUI={false}
                className="h-full w-full"
              >
                <Marker position={coords} title="Your location" />
                {stockData?.results.map((p) => (
                  <Marker
                    key={p.pharmacy_id}
                    position={{
                      lat: Number(p.latitude),
                      lng: Number(p.longitude),
                    }}
                    title={p.name}
                  />
                ))}
              </Map>
            </APIProvider>
          ) : (
            <div className="h-full flex items-center justify-center text-sm text-slate-500 p-6 text-center">
              Set <code className="mx-1 font-mono">VITE_GOOGLE_MAPS_API_KEY</code> in{" "}
              <code className="mx-1 font-mono">.env</code> to render the interactive map.
            </div>
          )}
        </div>
      </div>

      {selectedPharmacy && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-bold text-slate-900">
              Reserve at {selectedPharmacy.name}
            </h3>
            <p className="text-xs text-slate-600">
              Reservations remain pending for up to 2 hours.
            </p>

            {reserveMessage ? (
              <div className="space-y-4">
                <p className="text-sm text-emerald-700 font-medium">{reserveMessage}</p>
                <button
                  onClick={() => setSelectedPharmacy(null)}
                  className="w-full py-2 bg-slate-900 text-white rounded-xl text-sm"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleReserveSubmit} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Your Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={patientName}
                    onChange={(e) => setPatientName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Phone Number *
                  </label>
                  <input
                    type="tel"
                    required
                    value={patientPhone}
                    onChange={(e) => setPatientPhone(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Quantity
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={selectedPharmacy.quantity || 50}
                    value={quantity}
                    onChange={(e) => setQuantity(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setSelectedPharmacy(null)}
                    className="px-4 py-2 text-sm text-slate-600"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 text-sm font-medium bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl"
                  >
                    Confirm 2h Hold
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