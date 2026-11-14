import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-hot-toast";
import axios from "axios";
import { Bot, Calendar, Phone } from "lucide-react";

const TITHI_PACKS = [
  {
    title: "6 Month Tithi AI",
    minutes: "500 minutes talktime",
    price: "₹6,999",
    original: "₹7,500",
    duration: "6 months",
    note: "Starter",
  },
  {
    title: "1 Year Tithi AI",
    minutes: "1000+ minutes talktime",
    price: "₹13,500",
    original: "₹15,000",
    duration: "12 months",
    note: "Best value",
  },
];

const DEMO_TABS = [
  { id: "schedule", label: "Working schedule", icon: Calendar },
  { id: "plans", label: "Talktime plans", icon: Bot },
  { id: "call", label: "Demo call", icon: Phone },
];

const WEEK_ROWS = [
  { day: "Monday", status: "Available", start: "10:00", end: "18:00" },
  { day: "Tuesday", status: "Available", start: "10:00", end: "18:00" },
  { day: "Wednesday", status: "Available", start: "10:00", end: "18:00" },
  { day: "Thursday", status: "Available", start: "10:00", end: "18:00" },
  { day: "Friday", status: "Available", start: "10:00", end: "18:00" },
  { day: "Saturday", status: "Weekly off", start: "—", end: "—" },
  { day: "Sunday", status: "Weekly off", start: "—", end: "—" },
];

const EXPLAIN = [
  {
    title: "What Tithi AI is",
    detail:
      "Tithi AI is a separate calling product from Richa Sales. A Tithi login uses its own talktime balance, its own working hours, and its own demo call. Buying a Richa pack does not add minutes to Tithi, and a Tithi plan does not unlock the Richa sales dashboard.",
  },
  {
    title: "How the working schedule controls calls",
    detail:
      "Availability sets the start and end time for each weekday. Weekly off marks days when Tithi must stay silent, usually Saturday and Sunday. Holidays are extra closed dates such as Diwali or a company off. Automated Tithi sessions run only inside available hours, and they skip weekly off days and listed holidays. Times follow the account timezone.",
  },
  {
    title: "How talktime is used",
    detail:
      "Each connected minute of a live Tithi call is taken from the pack balance. The 6 month plan includes 500 minutes and stays active for six months. The 1 year plan includes 1000+ minutes and stays active for twelve months. Prices on this page are information only and do not start a payment. GST is added at checkout on the real Tithi AI screen.",
  },
  {
    title: "What the demo account shows",
    detail:
      "The panel below is the same kind of menu a Tithi account sees: Working schedule, Talktime plans, and Demo call. Schedule rows and plan cards use sample data. The Demo call tab places a real outbound call through the shared demo Tithi account, so the number you enter will ring.",
  },
];

const DEMO_CALL_API = "https://api-main.ibcrm.in/api/";
const DEMO_CALL_ACCOUNT = {
  email: "paragshah.devac@gmail.com",
  password: "12345678",
};

function toE164(mobile) {
  const digits = String(mobile || "").replace(/\D/g, "");
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return `+${digits}`;
  if (digits.length > 10) return `+${digits}`;
  return "";
}

function agentMatches(agentRow, wanted) {
  const blob = `${agentRow?.keyword || ""} ${agentRow?.name || ""} ${agentRow?.category_name || ""} ${agentRow?.category || ""}`.toLowerCase();
  return blob.includes(wanted);
}

function pickCurrentAgent(list, wanted) {
  const matches = list.filter((row) => agentMatches(row, wanted));
  const rank = (row) => {
    const keyword = String(row?.keyword || "").trim().toLowerCase();
    const name = String(row?.name || "").trim().toLowerCase();
    if (keyword === wanted) return 5;
    if (name === wanted || name === `${wanted} ai`) return 4;
    if (keyword.includes(wanted) && !name.includes("sahaya")) return 3;
    if (name.includes(wanted) && !name.includes("sahaya")) return 2;
    return 1;
  };
  return matches.sort((a, b) => rank(b) - rank(a))[0] || null;
}

async function placeDemoCall(phone) {
  const loginRes = await axios.post(`${DEMO_CALL_API}login`, DEMO_CALL_ACCOUNT, {
    headers: { Accept: "application/json" },
  });
  const token = loginRes?.data?.token;
  if (!token) throw new Error("Demo call account could not be used.");

  const auth = {
    Accept: "application/json",
    Authorization: `Bearer ${token}`,
  };
  const agentsRes = await axios.get(`${DEMO_CALL_API}agents`, { headers: auth });
  const list = Array.isArray(agentsRes.data) ? agentsRes.data : agentsRes.data?.data || [];
  const match = pickCurrentAgent(list, "tithi");
  const keyword = String(match?.keyword || "tithi").trim().toLowerCase();
  await axios.post(
    `${DEMO_CALL_API}start-call`,
    { phone, agent: keyword },
    { headers: { ...auth, "Content-Type": "application/json" } }
  );
}

function DemoCall() {
  const [mobile, setMobile] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleCall = async () => {
    const phone = toE164(mobile);
    if (!phone) {
      toast.error("Enter a valid 10-digit mobile number");
      return;
    }
    setSubmitting(true);
    try {
      await placeDemoCall(phone);
      toast.success(`Call started to ${phone}`);
      setMobile("");
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to start the call");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-xl bg-white p-6 shadow">
      <h2 className="text-2xl font-extrabold text-gray-800">Tithi demo call</h2>
      <p className="mt-1 text-sm text-slate-600">Enter a mobile number to place a live call on the demo Tithi account.</p>
      <label className="mb-1 mt-4 block text-sm font-medium text-gray-700">Mobile number</label>
      <input
        className="w-full max-w-md rounded border px-3 py-2 text-sm"
        placeholder="10-digit number"
        value={mobile}
        inputMode="numeric"
        onChange={(e) => setMobile(e.target.value)}
        disabled={submitting}
      />
      <button
        type="button"
        onClick={handleCall}
        disabled={submitting}
        className="mt-4 rounded-xl bg-fuchsia-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
      >
        {submitting ? "Calling..." : "Call with Tithi"}
      </button>
    </div>
  );
}

function PackCards() {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {TITHI_PACKS.map((pack) => (
        <div key={pack.title} className="rounded-2xl border border-slate-200 bg-white p-4">
          <span className="inline-flex rounded-full bg-fuchsia-50 px-2.5 py-1 text-[11px] font-semibold text-fuchsia-700">
            {pack.note}
          </span>
          <h3 className="mt-2 text-sm font-semibold text-slate-900">{pack.title}</h3>
          <p className="mt-1 text-xs text-slate-500">{pack.duration}</p>
          <p className="mt-1 text-xs text-slate-500">{pack.minutes}</p>
          <p className="mt-3 text-xs text-slate-400 line-through">{pack.original}</p>
          <p className="text-xl font-extrabold text-slate-900">{pack.price}</p>
          <p className="text-[11px] font-medium text-slate-500">+ GST</p>
        </div>
      ))}
    </div>
  );
}

function ScheduleSample() {
  const [inner, setInner] = useState("availability");
  const tabs = [
    ["availability", "Availability"],
    ["weekly_off", "Weekly off"],
    ["holidays", "Holidays"],
  ];
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap gap-1 border-b border-slate-100 px-4 pt-3">
        {tabs.map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setInner(id)}
            className={`rounded-t-lg px-4 py-2 text-sm font-semibold ${
              inner === id ? "border border-b-0 border-fuchsia-100 bg-fuchsia-50 text-fuchsia-700" : "text-slate-600"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="p-4 text-sm text-slate-700">
        {inner === "availability" && (
          <div className="overflow-x-auto">
            <p className="mb-3 text-slate-600">
              Sample hours for a Tithi account. Available days accept calls only between start and end. Weekly off days stay closed even if a time is stored.
            </p>
            <table className="w-full min-w-[420px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-slate-500">
                  <th className="pb-2 font-semibold">Day</th>
                  <th className="pb-2 font-semibold">Status</th>
                  <th className="pb-2 font-semibold">Start</th>
                  <th className="pb-2 font-semibold">End</th>
                </tr>
              </thead>
              <tbody>
                {WEEK_ROWS.map((row) => (
                  <tr key={row.day} className="border-b border-slate-50">
                    <td className="py-2 font-medium text-slate-800">{row.day}</td>
                    <td className="py-2">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          row.status === "Available"
                            ? "border border-emerald-100 bg-emerald-50 text-emerald-800"
                            : "border border-amber-100 bg-amber-50 text-amber-800"
                        }`}
                      >
                        {row.status}
                      </span>
                    </td>
                    <td className="py-2">{row.start}</td>
                    <td className="py-2">{row.end}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {inner === "weekly_off" && (
          <div>
            <p>
              Saturday and Sunday are marked weekly off in this sample. On a real Tithi account you pick any weekday buttons, then save the schedule. Those days do not place automated calls.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => {
                const off = day === "Sat" || day === "Sun";
                return (
                  <span
                    key={day}
                    className={`min-w-[4.5rem] rounded-xl border px-4 py-3 text-center text-sm font-semibold ${
                      off ? "border-amber-300 bg-amber-50 text-amber-900" : "border-slate-200 bg-white text-slate-700"
                    }`}
                  >
                    {day}
                    {off ? <span className="block text-[10px] font-normal">Off</span> : null}
                  </span>
                );
              })}
            </div>
          </div>
        )}
        {inner === "holidays" && (
          <div>
            <p>Holidays are one-off closed dates. This sample lists two. Tithi does not call on these dates even when the weekday is normally available.</p>
            <ul className="mt-3 divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200">
              <li className="bg-white px-4 py-3">
                <p className="font-medium text-slate-900">Tue, 20 Oct 2026</p>
                <p className="text-sm text-slate-500">Dussehra</p>
              </li>
              <li className="bg-white px-4 py-3">
                <p className="font-medium text-slate-900">Sun, 8 Nov 2026</p>
                <p className="text-sm text-slate-500">Diwali</p>
              </li>
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}

function DemoPanel({ tab }) {
  if (tab === "schedule") {
    return (
      <div>
        <h2 className="text-2xl font-extrabold text-gray-900">Working schedule</h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
          This is the schedule screen inside a Tithi account. Saving here would update when automated sessions may run. The rows below are a display sample.
        </p>
        <div className="mt-4">
          <ScheduleSample />
        </div>
      </div>
    );
  }
  if (tab === "plans") {
    return (
      <div>
        <h2 className="text-2xl font-extrabold text-gray-900">Talktime plans</h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
          A signed-in Tithi account sees these two plans and a Buy Plan action. On this information page the cards are display only.
        </p>
        <div className="mt-4">
          <PackCards />
        </div>
      </div>
    );
  }
  return <DemoCall />;
}

function TithiDemoAccount() {
  const [tab, setTab] = useState("schedule");
  return (
    <section className="mt-6 overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-sm">
      <div className="border-b border-slate-200 px-4 py-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-fuchsia-600">Demo account · Tithi</p>
        <h2 className="text-lg font-bold text-slate-900">Tithi account</h2>
        <p className="mt-1 text-sm text-slate-600">
          Account type shown here is Tithi. The menu matches a Tithi login: working schedule, talktime plans, and the live demo call. It is separate from a Richa sales login.
        </p>
      </div>
      <div className="flex min-h-[28rem] flex-col md:flex-row">
        <aside className="w-full shrink-0 bg-gray-800 text-gray-200 md:w-64">
          <h2 className="border-b border-gray-600 py-4 text-center text-xl font-bold">Tithi AI</h2>
          <ul className="mt-6 space-y-2 px-4 pb-6">
            {DEMO_TABS.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`flex w-full items-center gap-3 rounded-md px-4 py-2 text-left text-md transition ${
                      active ? "bg-gray-700 text-gray-300" : "text-gray-300 hover:bg-gray-700"
                    }`}
                  >
                    <Icon size={18} className="shrink-0" />
                    <span className="whitespace-nowrap">{item.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>
        <div className="min-w-0 flex-1 bg-slate-50 p-4 md:p-6">
          <DemoPanel tab={tab} />
        </div>
      </div>
    </section>
  );
}

export default function TithiHowItWorksPage() {
  const navigate = useNavigate();
  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="mx-auto max-w-6xl">
        <button
          type="button"
          onClick={() => navigate("/")}
          className="mb-4 inline-flex items-center rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50"
        >
          ← Back
        </button>
        <p className="text-xs font-semibold uppercase tracking-wide text-fuchsia-600">Information</p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">How Tithi AI works</h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
          Tithi AI keeps its own schedule, talktime plans, and demo call. Read the explanation below, then open the demo Tithi account to see the same screens a Tithi login uses.
        </p>
        <section className="mt-6">
          <h2 className="text-lg font-bold text-slate-900">Tithi plans</h2>
          <div className="mt-4">
            <PackCards />
          </div>
        </section>
        <ol className="mt-6 space-y-3">
          {EXPLAIN.map((step, index) => (
            <li key={step.title} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wide text-fuchsia-600">Detail {index + 1}</p>
              <h2 className="mt-1 text-base font-semibold text-slate-900">{step.title}</h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">{step.detail}</p>
            </li>
          ))}
        </ol>
        <TithiDemoAccount />
      </div>
    </div>
  );
}
