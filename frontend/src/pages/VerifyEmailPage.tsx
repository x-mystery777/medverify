import React, { useState } from "react";
import axios from "axios";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { apiClient } from "../api/client";

const getApiErrorMessage = (error: unknown) => {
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
  return "The request failed. Check your connection and try again.";
};

export const VerifyEmailPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [email, setEmail] = useState(() => searchParams.get("email") ?? "");
  const [code, setCode] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [verified, setVerified] = useState(false);

  const handleVerify = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    setNotice("");
    try {
      const response = await apiClient.post("/auth/verify-email/", {
        email: email.trim(),
        code: code.trim(),
      });
      setNotice(response.data.detail);
      setVerified(true);
    } catch (verificationError: unknown) {
      setError(getApiErrorMessage(verificationError));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    setSubmitting(true);
    setError("");
    setNotice("");
    try {
      const response = await apiClient.post("/auth/resend-verification/", {
        email: email.trim(),
      });
      setNotice(response.data.detail);
    } catch (resendError: unknown) {
      setError(getApiErrorMessage(resendError));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
        <h1 className="text-xl font-bold text-slate-900">Verify your email</h1>
        <p className="text-sm text-slate-600">
          Enter the six-digit code sent to your email. The code expires after 10 minutes.
        </p>
        {notice && <p className="text-sm text-emerald-700">{notice}</p>}
        {error && <p className="text-sm text-red-600">{error}</p>}
        {verified ? (
          <button
            type="button"
            onClick={() => navigate(`/login?email=${encodeURIComponent(email.trim())}`)}
            className="w-full py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white font-medium rounded-xl text-sm"
          >
            Continue to sign in
          </button>
        ) : (
          <>
            <form onSubmit={handleVerify} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Email address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Verification code
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                  value={code}
                  onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white font-medium rounded-xl text-sm disabled:opacity-60"
              >
                {submitting ? "Verifying..." : "Verify email"}
              </button>
            </form>
            <button
              type="button"
              disabled={submitting || !email.trim()}
              onClick={handleResend}
              className="w-full py-2.5 border border-slate-300 text-slate-700 font-medium rounded-xl text-sm disabled:opacity-60"
            >
              Resend code
            </button>
          </>
        )}
        <p className="text-sm text-center text-slate-600">
          <Link to="/login" className="font-semibold text-emerald-700">
            Back to sign in
          </Link>
        </p>
      </div>
    </div>
  );
};
