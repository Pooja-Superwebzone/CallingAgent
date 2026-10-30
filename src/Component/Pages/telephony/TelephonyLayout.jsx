import React, { createContext, useContext, useEffect, useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { getTelephonyConfig, telephonyError } from "../../../api/telephonyApi";

const TelephonyContext = createContext({ config: null, loading: true, vobizReady: false, plivoReady: false });

export function useTelephonyConfig() {
  return useContext(TelephonyContext);
}

const LINKS = [
  { to: "/telephony", label: "Overview", end: true },
  { to: "/telephony/vobiz/buy", label: "Vobiz · Buy" },
  { to: "/telephony/vobiz/numbers", label: "Vobiz · My numbers" },
  { to: "/telephony/plivo/buy", label: "Plivo · Buy" },
  { to: "/telephony/plivo/purchases", label: "Plivo · Purchases" },
  { to: "/telephony/dids", label: "All DIDs" },
  { to: "/telephony/mapping", label: "User mapping" },
  { to: "/telephony/ai-call", label: "AI Call" },
];

export function ProviderBadge({ provider }) {
  const value = String(provider || "").toLowerCase();
  if (value !== "plivo" && value !== "vobiz") {
    return <span className="text-xs text-slate-400">—</span>;
  }
  const styles =
    value === "vobiz"
      ? "bg-violet-50 text-violet-700 border-violet-200"
      : "bg-sky-50 text-sky-700 border-sky-200";
  return (
    <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-semibold uppercase ${styles}`}>
      {value}
    </span>
  );
}

export default function TelephonyLayout() {
  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await getTelephonyConfig();
        if (!cancelled) setConfig(data);
      } catch (err) {
        if (!cancelled) setError(telephonyError(err, "Could not load telephony config"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const vobizReady = config?.providers?.vobiz?.configured === true;
  const plivoReady = config?.providers?.plivo?.configured === true;

  return (
    <TelephonyContext.Provider value={{ config, loading, vobizReady, plivoReady, error }}>
      <div className="min-h-screen bg-slate-100 px-3 py-4 sm:px-4 sm:py-6">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-2xl font-bold text-gray-800 sm:text-3xl">Telephony</h2>
          <p className="mt-1 text-sm text-slate-500">
            Plivo and Vobiz numbers, user DID mapping, and outbound AI calls.
          </p>
          <div className="mt-4 flex gap-2 overflow-x-auto pb-2">
            {LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                className={({ isActive }) =>
                  `whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-semibold ${
                    isActive ? "bg-slate-900 text-white" : "bg-white text-slate-600 border border-slate-200"
                  }`
                }
              >
                {link.label}
              </NavLink>
            ))}
          </div>
          <div className="mt-4 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
            <Outlet />
          </div>
        </div>
      </div>
    </TelephonyContext.Provider>
  );
}
