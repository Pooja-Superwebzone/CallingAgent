import React, { useEffect, useMemo, useState } from "react";
import Cookies from "js-cookie";
import toast from "react-hot-toast";
import { Navigate } from "react-router-dom";
import { FiPhoneCall, FiHelpCircle, FiShield, FiClock } from "react-icons/fi";
import { Bot, Sparkles, Rocket } from "lucide-react";
import service from "../../api/axios";

const SAHAYA_AGENT = "sahaya-ai---richa";
const MONTHLY_CALL_LIMIT = 5;

function currentMonthKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function getUsageStorageKey(userKey) {
  return `sahaya_ai_calls_${userKey}_${currentMonthKey()}`;
}

function readMonthlyUsage(userKey) {
  if (typeof window === "undefined" || !userKey) return 0;
  try {
    const raw = localStorage.getItem(getUsageStorageKey(userKey));
    const count = Number(raw);
    return Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
  } catch {
    return 0;
  }
}

function writeMonthlyUsage(userKey, count) {
  if (typeof window === "undefined" || !userKey) return;
  try {
    localStorage.setItem(getUsageStorageKey(userKey), String(Math.max(0, count)));
  } catch {
    // ignore storage failures
  }
}

function formatPhoneE164(raw) {
  const digits = String(raw || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return `+${digits}`;
  if (String(raw).trim().startsWith("+")) return String(raw).trim();
  return `+${digits}`;
}

function maskPhone(raw) {
  const formatted = formatPhoneE164(raw);
  if (!formatted) return "";
  const digits = formatted.replace(/\D/g, "");
  if (digits.length < 4) return formatted;
  return `${formatted.slice(0, formatted.length - 4).replace(/\d/g, "•")}${digits.slice(-4)}`;
}

function extractProfilePhone(profileRes) {
  const profile =
    profileRes?.data?.data ||
    profileRes?.data ||
    profileRes ||
    {};
  return (
    profile?.contact_no ||
    profile?.phone_no ||
    profile?.phone ||
    profile?.mobile ||
    Cookies.get("contact_no") ||
    ""
  );
}

function monthLabel() {
  return new Date().toLocaleString("en-IN", { month: "long", year: "numeric" });
}

export default function SahayaAiPage() {
  const role = String(Cookies.get("role") || "").trim().toLowerCase();
  const userKey =
    String(Cookies.get("email") || "").trim().toLowerCase() ||
    String(Cookies.get("contact_no") || "").trim() ||
    "admin";

  const [phone, setPhone] = useState("");
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [calling, setCalling] = useState(false);
  const [callsUsed, setCallsUsed] = useState(0);

  useEffect(() => {
    if (role !== "admin") return;
    setCallsUsed(readMonthlyUsage(userKey));
  }, [role, userKey]);

  useEffect(() => {
    if (role !== "admin") return;
    let cancelled = false;
    const loadProfile = async () => {
      setLoadingProfile(true);
      try {
        const res = await service.get("Profile");
        if (cancelled) return;
        setPhone(extractProfilePhone(res));
      } catch {
        if (!cancelled) {
          setPhone(Cookies.get("contact_no") || "");
        }
      } finally {
        if (!cancelled) setLoadingProfile(false);
      }
    };
    loadProfile();
    return () => {
      cancelled = true;
    };
  }, [role]);

  const callsLeft = useMemo(
    () => Math.max(0, MONTHLY_CALL_LIMIT - callsUsed),
    [callsUsed]
  );
  const usagePercent = useMemo(
    () => Math.min(100, Math.round((callsUsed / MONTHLY_CALL_LIMIT) * 100)),
    [callsUsed]
  );
  const limitReached = callsLeft <= 0;

  if (role !== "admin") {
    return <Navigate to="/dashboard" replace />;
  }

  const handleCall = async () => {
    if (limitReached) {
      toast.error("You have used all 5 Sahaya AI calls for this month.");
      return;
    }

    const formatted = formatPhoneE164(phone);
    if (!formatted || !/^\+\d{10,15}$/.test(formatted)) {
      toast.error("Your phone number was not found. Please update your profile.");
      return;
    }

    setCalling(true);
    try {
      await service.post("start-call", {
        phone: formatted,
        agent: SAHAYA_AGENT,
      });
      const nextCount = callsUsed + 1;
      writeMonthlyUsage(userKey, nextCount);
      setCallsUsed(nextCount);
      toast.success("Sahaya AI will call you shortly.");
    } catch (error) {
      toast.error(
        error?.response?.data?.message ||
          error?.message ||
          "Failed to start Sahaya AI call."
      );
    } finally {
      setCalling(false);
    }
  };

  return (
    <div className="min-h-[70vh] w-full px-1 py-2 sm:px-2 sm:py-4">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
              Customer Care Assistant
            </p>
            <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900">
              Sahaya AI
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-600 sm:text-base">
              Facing an issue or have a doubt about Richa AI? Talk to Sahaya AI for quick help.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-100 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700">
            <FiClock size={14} />
            {monthLabel()} · {callsLeft} of {MONTHLY_CALL_LIMIT} left
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <section className="relative overflow-hidden rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="pointer-events-none absolute -right-16 -top-16 h-44 w-44 rounded-full bg-indigo-100/70 blur-2xl" />
            <div className="pointer-events-none absolute -bottom-20 -left-10 h-40 w-40 rounded-full bg-sky-100/60 blur-2xl" />

            <div className="relative flex flex-col gap-6">
              <div className="flex items-start gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-sky-500 text-white shadow-md">
                  <Bot size={28} />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-slate-900">Ask Sahaya AI</h2>
                  <p className="mt-1 text-sm leading-relaxed text-slate-600">
                    Are you facing an issue or having any doubt? Ask Sahaya AI. We will call your
                    registered number and help you with Richa AI questions.
                  </p>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-slate-100 bg-slate-50 px-4 py-3">
                  <div className="flex items-center gap-2 text-indigo-600">
                    <FiHelpCircle size={16} />
                    <span className="text-xs font-semibold uppercase tracking-wide">Support</span>
                  </div>
                  <p className="mt-1 text-sm font-medium text-slate-800">Product doubts & help</p>
                </div>
                <div className="rounded-2xl border border-slate-100 bg-slate-50 px-4 py-3">
                  <div className="flex items-center gap-2 text-indigo-600">
                    <FiPhoneCall size={16} />
                    <span className="text-xs font-semibold uppercase tracking-wide">Call</span>
                  </div>
                  <p className="mt-1 text-sm font-medium text-slate-800">
                    {loadingProfile
                      ? "Loading number…"
                      : phone
                        ? maskPhone(phone)
                        : "No number found"}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-100 bg-slate-50 px-4 py-3">
                  <div className="flex items-center gap-2 text-indigo-600">
                    <FiShield size={16} />
                    <span className="text-xs font-semibold uppercase tracking-wide">Limit</span>
                  </div>
                  <p className="mt-1 text-sm font-medium text-slate-800">
                    {MONTHLY_CALL_LIMIT} calls / month
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-slate-800">Monthly usage</p>
                  <p className="text-sm font-bold text-slate-900">
                    {callsUsed}/{MONTHLY_CALL_LIMIT}
                  </p>
                </div>
                <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-slate-200">
                  <div
                    className={`h-full rounded-full transition-all ${
                      limitReached ? "bg-rose-500" : "bg-indigo-600"
                    }`}
                    style={{ width: `${usagePercent}%` }}
                  />
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  {limitReached
                    ? "Monthly limit reached. Your calls will reset next month."
                    : `You can make ${callsLeft} more call${callsLeft === 1 ? "" : "s"} this month.`}
                </p>
              </div>

              <button
                type="button"
                onClick={handleCall}
                disabled={calling || loadingProfile || limitReached || !phone}
                className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
              >
                <FiPhoneCall size={18} />
                {calling
                  ? "Calling…"
                  : limitReached
                    ? "Monthly limit reached"
                    : "Call Sahaya AI"}
              </button>
            </div>
          </section>

          <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
            <div className="flex items-center gap-2 text-indigo-600">
              <Sparkles size={18} />
              <p className="text-xs font-semibold uppercase tracking-wide">How it works</p>
            </div>
            <ol className="mt-4 space-y-4">
              {[
                "Tap Call Sahaya AI when you need help.",
                "Sahaya AI calls your registered number.",
                "Ask about Richa AI features, plans, or account help.",
                "Each users gets 5 free care calls every month.",
              ].map((step, index) => (
                <li key={step} className="flex gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-bold text-indigo-700">
                    {index + 1}
                  </span>
                  <p className="pt-0.5 text-sm leading-relaxed text-slate-600">{step}</p>
                </li>
              ))}
            </ol>
            <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              Do not share passwords, OTPs, CVV, or sensitive payment details on the call.
            </div>
          </section>
        </div>

        <section className="relative overflow-hidden rounded-3xl border border-slate-200 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 p-6 text-white shadow-sm sm:p-8">
          <div className="pointer-events-none absolute -right-10 top-0 h-40 w-40 rounded-full bg-indigo-500/30 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-16 left-10 h-40 w-40 rounded-full bg-fuchsia-500/20 blur-3xl" />

          <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-indigo-100">
                <Rocket size={14} />
                Build your own
              </div>
              <h2 className="mt-3 text-2xl font-extrabold tracking-tight">
                Create your own Sahaya AI for your product
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-indigo-100/90 sm:text-base">
                Launch a custom customer-care AI agent for your brand, with your product knowledge,
                language style, and support workflows.
              </p>
            </div>

            <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
              <span className="inline-flex items-center justify-center rounded-full bg-amber-400 px-4 py-2 text-xs font-extrabold uppercase tracking-wide text-slate-900 shadow">
                Coming Soon
              </span>
              <button
                type="button"
                disabled
                className="inline-flex cursor-not-allowed items-center justify-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-5 py-3 text-sm font-semibold text-white/80 opacity-80"
              >
                Create Now
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
