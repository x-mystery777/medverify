import React from "react";
import { ArrowRight, BadgeCheck, MapPin, ScanSearch, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const features = [
  {
    icon: ScanSearch,
    title: "Check a medicine",
    description:
      "Look up a NAFDAC registration number or scan a medicine pack to check registry details.",
  },
  {
    icon: MapPin,
    title: "Find nearby stock",
    description:
      "See participating pharmacies, availability, prices, and when stock was last updated.",
  },
  {
    icon: BadgeCheck,
    title: "Support safer choices",
    description:
      "Review registry information and report a product you believe may be counterfeit.",
  },
];

export const HomePage: React.FC = () => {
  const { user } = useAuth();

  return (
    <main>
      <section className="relative overflow-hidden bg-[#102e28] text-white">
        <div className="absolute -right-36 -top-56 h-[36rem] w-[36rem] rounded-full border border-white/10" />
        <div className="absolute -right-16 -top-36 h-[28rem] w-[28rem] rounded-full border border-white/10" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 py-16 sm:px-8 sm:py-24 lg:grid-cols-[1.08fr_.92fr] lg:gap-16 lg:px-10">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200/20 bg-white/5 px-3 py-1.5 text-xs font-medium text-emerald-100">
              <ShieldCheck className="h-4 w-4" />
              Medicine information, made easier to access
            </div>
            <h1 className="mt-7 max-w-2xl text-4xl font-semibold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-6xl">
              Make your next medicine decision with more confidence.
            </h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-emerald-50/75 sm:text-lg">
              Check NAFDAC registry details, find participating pharmacies nearby,
              and report products that concern you — in one place.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Link
                to={user ? "/verify" : "/register"}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#d2f36b] px-5 font-semibold text-[#163323] transition hover:bg-[#c5e95c]"
              >
                {user ? "Open medicine check" : "Create your account"}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to={user ? "/stock" : "/login"}
                className="inline-flex min-h-12 items-center justify-center rounded-xl border border-white/20 px-5 font-semibold text-white transition hover:bg-white/10"
              >
                {user ? "Find pharmacy stock" : "Sign in"}
              </Link>
            </div>
            <p className="mt-5 text-xs leading-5 text-emerald-50/55">
              Registry information supports — but does not replace — inspection
              of the medicine pack or advice from a licensed pharmacist.
            </p>
          </div>

          <div className="mx-auto w-full max-w-md">
            <div className="rounded-[1.75rem] border border-white/10 bg-white/[0.07] p-5 shadow-2xl shadow-black/15 backdrop-blur sm:p-7">
              <div className="flex items-center justify-between border-b border-white/10 pb-5">
                <div>
                  <p className="text-xs font-medium uppercase tracking-[0.16em] text-emerald-100/60">
                    MedVerify
                  </p>
                  <h2 className="mt-1 text-lg font-semibold text-white">
                    Your medicine safety toolkit
                  </h2>
                </div>
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[#d2f36b]/15 text-[#d2f36b]">
                  <ShieldCheck className="h-6 w-6" />
                </span>
              </div>
              <div className="mt-5 space-y-3">
                {features.map(({ icon: Icon, title, description }, index) => (
                  <div
                    key={title}
                    className="flex gap-4 rounded-2xl border border-white/10 bg-[#071d19]/30 p-4"
                  >
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/10 text-[#d2f36b]">
                      <Icon className="h-5 w-5" />
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-semibold text-emerald-100/45">
                          0{index + 1}
                        </span>
                        <h3 className="text-sm font-semibold text-white">{title}</h3>
                      </div>
                      <p className="mt-1 text-xs leading-5 text-emerald-50/60">
                        {description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-5 flex items-center gap-2 text-xs text-emerald-100/60">
                <span className="h-2 w-2 rounded-full bg-[#d2f36b]" />
                Sign in is required to use medicine and location tools.
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:px-10 lg:py-20">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700">
            One platform, two practical tools
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
            Know more. Spend less time searching.
          </h2>
          <p className="mt-4 text-base leading-7 text-slate-600">
            Start with a medicine check, then use the same verified catalog to
            find a nearby participating stockist.
          </p>
        </div>
        <div className="mt-9 grid gap-4 md:grid-cols-3">
          {features.map(({ icon: Icon, title, description }) => (
            <article
              key={title}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-emerald-50 text-emerald-800">
                <Icon className="h-5 w-5" />
              </span>
              <h3 className="mt-5 text-base font-semibold text-slate-900">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
            </article>
          ))}
        </div>
        <div className="mt-8 flex flex-col items-start justify-between gap-4 rounded-2xl border border-emerald-100 bg-emerald-50/70 p-6 sm:flex-row sm:items-center sm:p-8">
          <div>
            <h3 className="text-lg font-semibold text-slate-900">
              Are you a pharmacy?
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              Register your premises for review, then manage stock and reservations.
            </p>
          </div>
          <Link
            to="/register"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-800 px-4 font-semibold text-white transition hover:bg-emerald-900"
          >
            Register as a pharmacy
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-5 py-6 text-xs leading-5 text-slate-500 sm:px-8 lg:px-10">
          <span className="font-semibold text-slate-700">A note on medicine safety</span>
          <span>
            MedVerify reflects registry data available to the system. Always
            inspect packaging, batch numbers, expiry dates, and security seals,
            and consult a licensed pharmacist when in doubt.
          </span>
        </div>
      </footer>
    </main>
  );
};
