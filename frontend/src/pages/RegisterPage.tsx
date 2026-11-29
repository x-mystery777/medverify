import React, { useState } from "react";
import axios from "axios";
import { ArrowRight, Building2, ShieldCheck, UserRound } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const getRegistrationErrorMessage = (error: unknown) => {
  if (axios.isAxiosError<Record<string, unknown>>(error)) {
    const data = error.response?.data;
    if (data) {
      const firstError = data.detail ?? Object.values(data)[0];
      if (typeof firstError === "string") return firstError;
      if (Array.isArray(firstError) && typeof firstError[0] === "string") {
        return firstError[0];
      }
    }
  }
  return "We couldn’t create your account. Check your connection and try again.";
};

export const RegisterPage: React.FC = () => {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [role, setRole] = useState<"PATIENT" | "PHARMACY">("PATIENT");
  const [email, setEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      await register({
        email,
        password,
        phone_number: phoneNumber || undefined,
        role,
      });
      navigate(`/verify-email?email=${encodeURIComponent(email.trim())}`);
    } catch (registrationError: unknown) {
      setError(getRegistrationErrorMessage(registrationError));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-7xl items-center gap-8 px-4 py-8 sm:px-8 lg:grid-cols-[.9fr_1.1fr] lg:px-10">
      <section className="order-2 rounded-[1.75rem] bg-[#102e28] p-7 text-white sm:p-9 lg:order-1">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-100/60">
          Get started
        </p>
        <h1 className="mt-4 max-w-md text-3xl font-semibold leading-tight tracking-tight text-white sm:text-4xl">
          A safer way to check and find medicines.
        </h1>
        <p className="mt-4 max-w-md text-sm leading-6 text-emerald-50/70">
          Create an account to unlock NAFDAC registry checks, nearby stock
          discovery, and the tools built for your role.
        </p>
        <div className="mt-8 space-y-3">
          <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-3.5">
            <ShieldCheck className="h-5 w-5 shrink-0 text-[#d2f36b]" />
            <span className="text-sm text-emerald-50/80">
              Verify registry details and scan medicine packaging
            </span>
          </div>
          <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-3.5">
            <UserRound className="h-5 w-5 shrink-0 text-[#d2f36b]" />
            <span className="text-sm text-emerald-50/80">
              Find participating pharmacies and request a short hold
            </span>
          </div>
          <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-3.5">
            <Building2 className="h-5 w-5 shrink-0 text-[#d2f36b]" />
            <span className="text-sm text-emerald-50/80">
              Pharmacy teams can submit premises details for review
            </span>
          </div>
        </div>
        <p className="mt-8 border-t border-white/10 pt-5 text-xs leading-5 text-emerald-50/55">
          New accounts must verify their email before signing in. Registry results
          support, but do not replace, advice from a licensed pharmacist.
        </p>
      </section>

      <section className="order-1 mx-auto w-full max-w-xl rounded-[1.75rem] border border-slate-200 bg-white p-6 shadow-sm sm:p-8 lg:order-2">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-700">
          Create your MedVerify account
        </p>
        <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
          Join MedVerify
        </h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Choose how you’ll use the platform. You can verify your email next.
        </p>

        {error && (
          <div role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <fieldset>
            <legend className="mb-2 block text-sm font-medium text-slate-700">
              I’m registering as
            </legend>
            <div className="grid grid-cols-2 gap-3">
              {[
                { value: "PATIENT", label: "Patient / consumer", Icon: UserRound },
                { value: "PHARMACY", label: "Pharmacy manager", Icon: Building2 },
              ].map(({ value, label, Icon }) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={role === value}
                  onClick={() => setRole(value as "PATIENT" | "PHARMACY")}
                  className={`flex min-h-20 items-center gap-3 rounded-xl border p-3 text-left transition ${
                    role === value
                      ? "border-emerald-700 bg-emerald-50 text-emerald-950 ring-1 ring-emerald-700"
                      : "border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  <span className="text-sm font-semibold">{label}</span>
                </button>
              ))}
            </div>
          </fieldset>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="register-email" className="mb-1.5 block text-sm font-medium text-slate-700">
                Email address
              </label>
              <input
                id="register-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm text-slate-900"
                placeholder="you@example.com"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="register-phone" className="mb-1.5 block text-sm font-medium text-slate-700">
                Phone number <span className="font-normal text-slate-400">— optional</span>
              </label>
              <input
                id="register-phone"
                type="tel"
                autoComplete="tel"
                value={phoneNumber}
                onChange={(event) => setPhoneNumber(event.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm text-slate-900"
                placeholder="+234 801 234 5678"
              />
            </div>
            <div>
              <label htmlFor="register-password" className="mb-1.5 block text-sm font-medium text-slate-700">
                Password
              </label>
              <input
                id="register-password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm text-slate-900"
                placeholder="At least 8 characters"
              />
            </div>
            <div>
              <label htmlFor="register-confirm-password" className="mb-1.5 block text-sm font-medium text-slate-700">
                Confirm password
              </label>
              <input
                id="register-confirm-password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm text-slate-900"
                placeholder="Repeat your password"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 text-sm font-semibold text-white transition hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? "Creating account..." : "Create account"}
            {!submitting && <ArrowRight className="h-4 w-4" />}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          Already have an account?{" "}
          <Link to="/login" className="font-semibold text-emerald-800 hover:text-emerald-950">
            Sign in
          </Link>
        </p>
        <p className="mt-3 text-center text-xs text-slate-500">
          Need a verification code?{" "}
          <Link to="/verify-email" className="font-semibold text-emerald-800">
            Verify or resend
          </Link>
        </p>
      </section>
    </main>
  );
};
