import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  BadgeCheck,
  Building2,
  CheckCircle2,
  FileUp,
  Pill,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import { apiClient } from "../api/client";

interface CounterfeitReport {
  id: number;
  nafdac_reg_no_entered: string;
  batch_no?: string;
  purchase_location?: string;
  notes?: string;
  is_resolved: boolean;
  created_at?: string;
}

interface PendingPharmacy {
  id: number;
  name: string;
  pcn_license_no: string;
  superintendent_pharmacist?: string;
  license_document_url?: string;
  address: string;
  city?: string;
  state?: string;
  verification_status: string;
}

export const AdminPage: React.FC = () => {
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [notice, setNotice] = useState("");
  const [drugId, setDrugId] = useState("");
  const [recallReason, setRecallReason] = useState("");
  const [reports, setReports] = useState<CounterfeitReport[]>([]);
  const [pharmacies, setPharmacies] = useState<PendingPharmacy[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const loadAdminData = async () => {
    try {
      const [reportResponse, pharmacyResponse] = await Promise.all([
        apiClient.get<CounterfeitReport[]>("/drugs/counterfeit-reports/"),
        apiClient.get<PendingPharmacy[]>("/pharmacies/pending/"),
      ]);
      setReports(reportResponse.data);
      setPharmacies(pharmacyResponse.data);
      setNotice("");
    } catch {
      setNotice("Could not load dashboard data. Refresh or sign in again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAdminData();
  }, []);

  const importCsv = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!csvFile) return;
    const form = event.currentTarget;
    setBusy(true);
    setNotice("");
    const formData = new FormData();
    formData.append("file", csvFile);
    try {
      const response = await apiClient.post("/drugs/import-csv/", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setNotice(`Catalog import complete: ${response.data.imported} processed, ${response.data.updated} updated.`);
      setCsvFile(null);
      form.reset();
    } catch {
      setNotice("Drug catalog import failed. Check the CSV columns and try again.");
    } finally {
      setBusy(false);
    }
  };

  const markRecalled = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    try {
      await apiClient.patch(`/drugs/${drugId}/admin-status/`, {
        status: "RECALLED",
        recall_reason: recallReason.trim(),
      });
      setNotice("Product status updated to recalled.");
      setDrugId("");
      setRecallReason("");
    } catch {
      setNotice("Could not update that product. Check the record ID.");
    } finally {
      setBusy(false);
    }
  };

  const setPharmacyStatus = async (id: number, status: "APPROVED" | "REJECTED") => {
    setBusy(true);
    setNotice("");
    try {
      await apiClient.patch(`/pharmacies/${id}/approval/`, {
        verification_status: status,
      });
      setNotice(`Pharmacy ${status.toLowerCase()}.`);
      await loadAdminData();
    } catch {
      setNotice("Could not update pharmacy status.");
    } finally {
      setBusy(false);
    }
  };

  const resolveReport = async (id: number) => {
    setBusy(true);
    setNotice("");
    try {
      await apiClient.patch(`/drugs/counterfeit-reports/${id}/resolve/`, {
        is_resolved: true,
      });
      setNotice("Counterfeit report marked as resolved.");
      await loadAdminData();
    } catch {
      setNotice("Could not resolve the report.");
    } finally {
      setBusy(false);
    }
  };

  const unresolvedReports = reports.filter((report) => !report.is_resolved);
  const resolvedReports = reports.length - unresolvedReports.length;

  return (
    <main className="mx-auto max-w-7xl space-y-7 px-4 py-8 sm:px-8 lg:px-10 lg:py-10">
      <section className="flex flex-col justify-between gap-5 rounded-[1.75rem] bg-[#102e28] p-6 text-white sm:p-8 lg:flex-row lg:items-center">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-100/70">
            <ShieldAlert className="h-3.5 w-3.5 text-[#d2f36b]" />
            Admin workspace
          </div>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            System overview
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-emerald-50/70">
            Review pharmacy applications and safety reports, maintain the drug
            catalog, and manage recalled products.
          </p>
        </div>
        <button type="button" onClick={() => void loadAdminData()}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/20 px-4 text-sm font-semibold text-white hover:bg-white/10">
          <RefreshCw className="h-4 w-4" />
          Refresh dashboard
        </button>
      </section>

      {notice && (
        <div role="status" className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 shadow-sm">
          {notice}
        </div>
      )}

      <section aria-label="Dashboard summary" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Pending pharmacies", value: loading ? "—" : pharmacies.length, icon: Building2, tone: "text-amber-700 bg-amber-50" },
          { label: "Open safety reports", value: loading ? "—" : unresolvedReports.length, icon: AlertTriangle, tone: "text-red-700 bg-red-50" },
          { label: "Reports resolved", value: loading ? "—" : resolvedReports, icon: CheckCircle2, tone: "text-emerald-700 bg-emerald-50" },
          { label: "Total reports", value: loading ? "—" : reports.length, icon: Pill, tone: "text-slate-700 bg-slate-100" },
        ].map(({ label, value, icon: Icon, tone }) => (
          <article key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-600">{label}</span>
              <span className={`grid h-10 w-10 place-items-center rounded-xl ${tone}`}>
                <Icon className="h-5 w-5" />
              </span>
            </div>
            <p className="mt-4 text-3xl font-semibold tracking-tight text-slate-900">{value}</p>
          </article>
        ))}
      </section>

      <section className="grid gap-6 xl:grid-cols-[.9fr_1.1fr]">
        <div className="space-y-6">
          <form onSubmit={importCsv} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-800">
                <FileUp className="h-5 w-5" />
              </span>
              <div>
                <h2 className="font-semibold text-slate-900">Import drug catalog</h2>
                <p className="mt-1 text-xs leading-5 text-slate-500">
                  Upload CSV records to add or update NAFDAC registry entries.
                </p>
              </div>
            </div>
            <label htmlFor="drug-csv" className="mt-5 block text-sm font-medium text-slate-700">
              CSV file
            </label>
            <input id="drug-csv" type="file" accept=".csv,text/csv" required
              onChange={(event) => setCsvFile(event.target.files?.[0] || null)}
              className="mt-2 block w-full rounded-xl border border-slate-300 p-2 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-emerald-800" />
            <p className="mt-2 text-xs leading-5 text-slate-500">
              Required columns: <code>nafdac_reg_no</code>, <code>brand_name</code>.
              Other catalog fields are optional.
            </p>
            <button type="submit" disabled={!csvFile || busy}
              className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 text-sm font-semibold text-white hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50">
              Import catalog
              <ArrowUpRight className="h-4 w-4" />
            </button>
          </form>

          <form onSubmit={markRecalled} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-red-50 text-red-700">
                <AlertTriangle className="h-5 w-5" />
              </span>
              <div>
                <h2 className="font-semibold text-slate-900">Flag a recalled product</h2>
                <p className="mt-1 text-xs leading-5 text-slate-500">
                  Mark a catalog record and provide the reason for the safety flag.
                </p>
              </div>
            </div>
            <div className="mt-5 space-y-3">
              <label className="block text-sm font-medium text-slate-700">
                Drug record ID
                <input required inputMode="numeric" value={drugId} onChange={(event) => setDrugId(event.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm" />
              </label>
              <label className="block text-sm font-medium text-slate-700">
                Recall reason
                <textarea required rows={3} value={recallReason} onChange={(event) => setRecallReason(event.target.value)}
                  className="mt-1.5 w-full resize-y rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm" />
              </label>
            </div>
            <button type="submit" disabled={busy}
              className="mt-4 min-h-11 w-full rounded-xl bg-red-700 px-4 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-50">
              Mark recalled
            </button>
          </form>
        </div>

        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-semibold text-slate-900">Pharmacy applications</h2>
                <p className="mt-1 text-xs text-slate-500">Review premises details before approval.</p>
              </div>
              <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
                {pharmacies.length} pending
              </span>
            </div>
            {loading ? (
              <p className="py-10 text-center text-sm text-slate-500">Loading applications…</p>
            ) : pharmacies.length === 0 ? (
              <div className="mt-5 rounded-xl border border-dashed border-slate-200 px-4 py-10 text-center">
                <BadgeCheck className="mx-auto h-6 w-6 text-emerald-700" />
                <p className="mt-3 text-sm font-medium text-slate-700">You’re all caught up</p>
                <p className="mt-1 text-xs text-slate-500">No pharmacy applications are waiting for review.</p>
              </div>
            ) : (
              <div className="mt-5 space-y-3">
                {pharmacies.map((pharmacy) => (
                  <article key={pharmacy.id} className="rounded-xl border border-slate-200 p-4">
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                      <div>
                        <h3 className="font-semibold text-slate-900">{pharmacy.name}</h3>
                        <p className="mt-1 text-xs leading-5 text-slate-600">
                          PCN {pharmacy.pcn_license_no} · {pharmacy.address}, {pharmacy.city}, {pharmacy.state}
                        </p>
                        {pharmacy.superintendent_pharmacist && (
                          <p className="mt-1 text-xs text-slate-500">
                            Superintendent: {pharmacy.superintendent_pharmacist}
                          </p>
                        )}
                        {pharmacy.license_document_url && (
                          <a href={pharmacy.license_document_url} target="_blank" rel="noreferrer"
                            className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 hover:underline">
                            View license document <ArrowUpRight className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <button type="button" disabled={busy} onClick={() => void setPharmacyStatus(pharmacy.id, "APPROVED")}
                          className="rounded-lg bg-emerald-800 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-900 disabled:opacity-50">
                          Approve
                        </button>
                        <button type="button" disabled={busy} onClick={() => void setPharmacyStatus(pharmacy.id, "REJECTED")}
                          className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
                          Reject
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-semibold text-slate-900">Counterfeit reports</h2>
                <p className="mt-1 text-xs text-slate-500">Investigate reports submitted by users.</p>
              </div>
              <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-800">
                {unresolvedReports.length} open
              </span>
            </div>
            {loading ? (
              <p className="py-10 text-center text-sm text-slate-500">Loading reports…</p>
            ) : reports.length === 0 ? (
              <div className="mt-5 rounded-xl border border-dashed border-slate-200 px-4 py-10 text-center">
                <ShieldAlert className="mx-auto h-6 w-6 text-slate-400" />
                <p className="mt-3 text-sm font-medium text-slate-700">No reports yet</p>
              </div>
            ) : (
              <div className="mt-5 space-y-3">
                {reports.map((report) => (
                  <article key={report.id} className="rounded-xl border border-slate-200 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900">{report.nafdac_reg_no_entered}</h3>
                        <p className="mt-1 text-xs leading-5 text-slate-600">
                          Batch: {report.batch_no || "Not provided"} · Location: {report.purchase_location || "Not provided"}
                        </p>
                        {report.notes && <p className="mt-2 text-xs leading-5 text-slate-500">{report.notes}</p>}
                      </div>
                      <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide ${
                        report.is_resolved ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800"
                      }`}>
                        {report.is_resolved ? "Resolved" : "Open"}
                      </span>
                    </div>
                    {!report.is_resolved && (
                      <button type="button" disabled={busy} onClick={() => void resolveReport(report.id)}
                        className="mt-3 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
                        Mark resolved
                      </button>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      </section>
    </main>
  );
};
