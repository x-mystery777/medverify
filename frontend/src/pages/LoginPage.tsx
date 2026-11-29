import React, { useState } from "react";
import axios from "axios";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const getLoginErrorMessage = (error: unknown) => {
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
  return "We couldn’t sign you in. Check your details and try again.";
};

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState(() => searchParams.get("email") ?? "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const loggedInUser = await login(email.trim(), password);
      const requestedLocation = (
        location.state as { from?: { pathname?: string; search?: string } } | null
      )?.from;
      const requestedPath = requestedLocation?.pathname;
      const allowedPath = requestedPath && (
        ["/verify", "/stock"].includes(requestedPath)
        || (loggedInUser.role === "PHARMACY" && requestedPath.startsWith("/pharmacy"))
        || (loggedInUser.role === "ADMIN" && requestedPath === "/admin")
      );
      const roleHome = loggedInUser.role === "PHARMACY"
        ? "/pharmacy"
        : loggedInUser.role === "ADMIN"
          ? "/admin"
          : "/verify";
      navigate(
        allowedPath
          ? `${requestedPath}${requestedLocation?.search ?? ""}`
          : roleHome
      );
    } catch (loginError: unknown) {
      setError(getLoginErrorMessage(loginError));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-7xl items-center gap-8 px-4 py-8 sm:px-8 lg:grid-cols-[1fr_.9fr] lg:px-10">
      <section className="hidden rounded-[2rem] bg-[#102e28] p-10 text-white lg:block">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#d2f36b]/15 text-[#d2f36b]">
          <ShieldCheck className="h-6 w-6" />
        </span>
        <p className="mt-10 text-xs font-semibold uppercase tracking-[0.18em] text-emerald-100/60">
          Welcome back
        </p>
        <h1 className="mt-3 max-w-lg text-4xl font-semibold leading-tight tracking-tight text-white">
          Pick up where your medicine journey left off.
        </h1>
        <p className="mt-5 max-w-md text-sm leading-6 text-emerald-50/70">
          Sign in to verify medicine records, find nearby participating stockists,
          or continue managing your pharmacy.
        </p>
        <div className="mt-12 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-4">
          <span className="h-2.5 w-2.5 rounded-full bg-[#d2f36b]" />
          <p className="text-sm text-emerald-50/75">
            Your account keeps your tools and role in one place.
          </p>
        </div>
      </section>

      <section className="mx-auto w-full max-w-md rounded-[1.75rem] border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="lg:hidden">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-emerald-800 text-white">
            <ShieldCheck className="h-5 w-5" />
          </span>
        </div>
        <p className="mt-5 text-xs font-semibold uppercase tracking-[0.16em] text-emerald-700">
          MedVerify account
        </p>
        <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
          Sign in
        </h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Access your medicine and pharmacy tools securely.
        </p>

        {error && (
          <div role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </div>
        )}
        {error.toLowerCase().includes("verify your email") && (
          <Link
            to={`/verify-email?email=${encodeURIComponent(email.trim())}`}
            className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-emerald-800 hover:text-emerald-950"
          >
            Verify your email or resend a code
            <ArrowRight className="h-4 w-4" />
          </Link>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="login-email" className="mb-1.5 block text-sm font-medium text-slate-700">
              Email address
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm text-slate-900 placeholder:text-slate-400"
              placeholder="you@example.com"
            />
          </div>
          <div>
            <label htmlFor="login-password" className="mb-1.5 block text-sm font-medium text-slate-700">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm text-slate-900"
              placeholder="Enter your password"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 text-sm font-semibold text-white transition hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? "Signing in..." : "Sign in"}
            {!submitting && <ArrowRight className="h-4 w-4" />}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          New to MedVerify?{" "}
          <Link to="/register" className="font-semibold text-emerald-800 hover:text-emerald-950">
            Create an account
          </Link>
        </p>
      </section>
    </main>
  );
};
