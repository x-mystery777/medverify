import React, { useState } from "react";
import {
  BrowserRouter,
  Link,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ArrowRight, Menu, ShieldCheck, X } from "lucide-react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { VerifyPage } from "./pages/VerifyPage";
import { StockFinderPage } from "./pages/StockFinderPage";
import { LoginPage } from "./pages/LoginPage";
import { PharmacyPortalPage } from "./pages/PharmacyPortalPage";
import { RegisterPage } from "./pages/RegisterPage";
import { PharmacyOnboardingPage } from "./pages/PharmacyOnboardingPage";
import { AdminPage } from "./pages/AdminPage";
import { VerifyEmailPage } from "./pages/VerifyEmailPage";
import { HomePage } from "./pages/HomePage";

const queryClient = new QueryClient();
const allRoles = ["PATIENT", "PHARMACY", "ADMIN"] as const;

const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `rounded-lg px-3 py-2 text-sm font-medium transition ${
      isActive
        ? "bg-emerald-50 text-emerald-900"
        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
    }`;
  const signOut = () => {
    logout();
    setMobileMenuOpen(false);
    if (location.pathname !== "/") navigate("/");
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur">
      <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-8 lg:px-10">
        <Link to="/" className="flex shrink-0 items-center gap-2.5">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-800 text-white">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <span>
            <span className="block text-base font-bold leading-tight tracking-tight text-slate-900">
              MedVerify
            </span>
            <span className="hidden text-[10px] font-medium uppercase tracking-[0.13em] text-slate-500 sm:block">
              Safer medicine choices
            </span>
          </span>
        </Link>

        <nav aria-label="Main navigation" className="hidden items-center gap-1 md:flex">
          <NavLink to="/" end className={navClass}>
            Home
          </NavLink>
          {user && (
            <>
              <NavLink to="/verify" className={navClass}>
                Verify
              </NavLink>
              <NavLink to="/stock" className={navClass}>
                Find stock
              </NavLink>
              {user.role === "PHARMACY" && (
                <NavLink to="/pharmacy" className={navClass}>
                  Pharmacy
                </NavLink>
              )}
              {user.role === "ADMIN" && (
                <NavLink to="/admin" className={navClass}>
                  Admin
                </NavLink>
              )}
            </>
          )}
        </nav>

        {user ? (
          <div className="hidden shrink-0 items-center gap-2 md:flex">
            <span className="hidden max-w-36 truncate text-xs text-slate-500 md:block">
              {user.email}
            </span>
            <button
              type="button"
              onClick={signOut}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Sign out
            </button>
          </div>
        ) : (
          <div className="hidden shrink-0 items-center gap-2 md:flex">
            <Link
              to="/login"
              className="rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              Sign in
            </Link>
            <Link
              to="/register"
              className="hidden items-center gap-1.5 rounded-xl bg-emerald-800 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-emerald-900 sm:inline-flex"
            >
              Get started
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        )}
        <button
          type="button"
          onClick={() => setMobileMenuOpen((open) => !open)}
          aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={mobileMenuOpen}
          className="grid h-10 w-10 place-items-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 md:hidden"
        >
          {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>
      {mobileMenuOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
          <nav aria-label="Mobile navigation" className="grid gap-1">
            <NavLink to="/" end onClick={() => setMobileMenuOpen(false)} className={navClass}>
              Home
            </NavLink>
            {user && (
              <>
                <NavLink to="/verify" onClick={() => setMobileMenuOpen(false)} className={navClass}>
                  Verify medicine
                </NavLink>
                <NavLink to="/stock" onClick={() => setMobileMenuOpen(false)} className={navClass}>
                  Find stock
                </NavLink>
                {user.role === "PHARMACY" && (
                  <NavLink to="/pharmacy" onClick={() => setMobileMenuOpen(false)} className={navClass}>
                    Pharmacy workspace
                  </NavLink>
                )}
                {user.role === "ADMIN" && (
                  <NavLink to="/admin" onClick={() => setMobileMenuOpen(false)} className={navClass}>
                    Admin dashboard
                  </NavLink>
                )}
                <button type="button" onClick={signOut}
                  className="mt-1 rounded-lg px-3 py-2 text-left text-sm font-medium text-slate-600 hover:bg-slate-100">
                  Sign out · {user.email}
                </button>
              </>
            )}
            {!user && (
              <div className="grid grid-cols-2 gap-2 pt-2">
                <Link to="/login" onClick={() => setMobileMenuOpen(false)}
                  className="rounded-xl border border-slate-200 px-3 py-2.5 text-center text-sm font-semibold text-slate-700">
                  Sign in
                </Link>
                <Link to="/register" onClick={() => setMobileMenuOpen(false)}
                  className="rounded-xl bg-emerald-800 px-3 py-2.5 text-center text-sm font-semibold text-white">
                  Get started
                </Link>
              </div>
            )}
          </nav>
        </div>
      )}
    </header>
  );
};

const AppRoutes: React.FC = () => {
  return (
    <>
      <Navbar />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route
          path="/verify"
          element={
            <ProtectedRoute allowedRoles={[...allRoles]}>
              <VerifyPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/stock"
          element={
            <ProtectedRoute allowedRoles={[...allRoles]}>
              <StockFinderPage />
            </ProtectedRoute>
          }
        />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route
          path="/pharmacy/register"
          element={
            <ProtectedRoute allowedRoles={["PHARMACY"]}>
              <PharmacyOnboardingPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/pharmacy"
          element={
            <ProtectedRoute allowedRoles={["PHARMACY"]}>
              <PharmacyPortalPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRoles={["ADMIN"]}>
              <AdminPage />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<HomePage />} />
      </Routes>
    </>
  );
};

export const App: React.FC = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <div className="min-h-screen bg-[#f6f8f6] text-slate-900">
            <AppRoutes />
          </div>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
};

export default App;
