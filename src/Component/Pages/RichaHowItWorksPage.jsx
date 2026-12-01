import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-hot-toast";
import axios from "axios";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  LayoutDashboard,
  Phone,
  MessageCircle,
  UserCheck,
  PhoneOff,
  Percent,
  Calendar,
  ChevronDown,
  Mic,
} from "lucide-react";
import { BsChatTextFill } from "react-icons/bs";
import { FiClock, FiCreditCard } from "react-icons/fi";
import { MdCallReceived } from "react-icons/md";
import useRichaVoiceAgent, { speakText, unlockRichaSpeech } from "../../hooks/useRichaVoiceAgent";
import RichaVoiceAgentModal from "../richa-sales/RichaVoiceAgentModal";

const COLORS = {
  blue: "#3b82f6",
  green: "#22c55e",
  orange: "#f97316",
  red: "#ef4444",
  purple: "#a855f7",
};

const RICHA_PACKS = [
  { title: "Prince Pack", minutes: "500 + 500 minutes", price: "₹6,999", original: "₹13,999", note: "Best seller" },
  { title: "Queen Pack", minutes: "1000 + 1000 minutes", price: "₹18,999 + GST", original: "", note: "Best deal" },
  { title: "King Pack", minutes: "Extra minutes", price: "₹38,999 + GST", original: "", note: "Popular" },
];

const DEMO_TABS = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "two-way", label: "Send two way call", icon: BsChatTextFill },
  { id: "talktime", label: "Add Talktime", icon: FiClock },
  { id: "logs", label: "Call log", icon: MdCallReceived },
  { id: "schedule", label: "Call Schedule", icon: Calendar },
  { id: "upgrade", label: "Upgrade Plan", icon: FiCreditCard },
];

const DAILY = [
  { date: "18 Oct", count: 12 },
  { date: "19 Oct", count: 18 },
  { date: "20 Oct", count: 9 },
  { date: "21 Oct", count: 22 },
  { date: "22 Oct", count: 15 },
  { date: "23 Oct", count: 27 },
  { date: "24 Oct", count: 19 },
];

const ENGAGEMENT = [
  { name: "Conversation", count: 64, percentage: 58, color: COLORS.green },
  { name: "No engagement", count: 46, percentage: 42, color: COLORS.red },
];

const LEADS = [
  { name: "Hot", count: 18, percentage: 28, color: COLORS.green },
  { name: "Warm", count: 27, percentage: 42, color: COLORS.orange },
  { name: "Cold", count: 19, percentage: 30, color: COLORS.red },
];

const SENTIMENT = [
  { name: "Positive", count: 31, percentage: 48, color: COLORS.green },
  { name: "Neutral", count: 22, percentage: 34, color: COLORS.orange },
  { name: "Negative / No Response", count: 11, percentage: 18, color: COLORS.red },
];

const STATUS_ROWS = [
  { status: "completed", count: 72, percentage: 65 },
  { status: "no answer", count: 24, percentage: 22 },
  { status: "busy", count: 14, percentage: 13 },
];

const RECENT_CALLS = [
  { phone: "+919876503210", status: "completed", duration: "0.7", cost: "0.04", direction: "outbound", lead: "hot", sentiment: "positive", date: "24 Oct 2026, 16:12", agent: "Richa" },
  { phone: "+919898011122", status: "no-answer", duration: "0", cost: "0.00", direction: "outbound", lead: "cold", sentiment: "no response", date: "23 Oct 2026, 11:05", agent: "Richa" },
];

function PackCard({ pack }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <span className="inline-flex rounded-full bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700">
        {pack.note}
      </span>
      <h3 className="mt-2 text-sm font-semibold text-slate-900">{pack.title}</h3>
      <p className="mt-1 text-xs text-slate-500">{pack.minutes}</p>
      {pack.original ? (
        <p className="mt-3 text-xs text-slate-400 line-through">{pack.original}</p>
      ) : (
        <p className="mt-3 text-xs text-slate-400">Listed price</p>
      )}
      <p className="text-xl font-extrabold text-slate-900">{pack.price}</p>
      <p className="text-[11px] font-medium text-slate-500">+ GST</p>
    </div>
  );
}

function MetricCard({ icon: Icon, label, value, subtext, color }) {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5 flex items-start gap-4">
      <div className="w-11 h-11 rounded-lg flex items-center justify-center shrink-0" style={{ backgroundColor: `${color}18` }}>
        <Icon size={22} style={{ color }} />
      </div>
      <div className="min-w-0">
        <p className="text-sm text-gray-500 font-medium">{label}</p>
        <p className="text-2xl font-bold text-gray-900 mt-0.5">{value}</p>
        {subtext ? <p className="text-xs text-gray-400 mt-1">{subtext}</p> : null}
      </div>
    </div>
  );
}

function DonutPanel({ title, data }) {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
      <h3 className="text-base font-semibold text-gray-800 mb-4">{title}</h3>
      <div className="flex items-center gap-4">
        <div className="w-36 h-36 shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={data} cx="50%" cy="50%" innerRadius={42} outerRadius={62} paddingAngle={2} dataKey="count">
                {data.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip formatter={(val, name) => [val, name]} contentStyle={{ borderRadius: 8, fontSize: 13 }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="flex-1 space-y-2.5 min-w-0">
          {data.map((item) => (
            <div key={item.name} className="flex items-center justify-between gap-2 text-sm">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                <span className="text-gray-600 truncate">{item.name}</span>
              </div>
              <span className="text-gray-800 font-medium whitespace-nowrap">
                {item.count} <span className="text-gray-400 font-normal">({item.percentage}%)</span>
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function DemoDashboard() {
  const steps = [
    { label: "Total Calls", count: 110, percentage: 100, color: COLORS.blue },
    { label: "Conversations Started", count: 64, percentage: 58, color: COLORS.green },
    { label: "Interested Leads", count: 18, percentage: 16, color: COLORS.orange },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Overview</h1>
          <p className="text-sm text-gray-500 mt-1">Key metrics and performance summary</p>
        </div>
        <button type="button" className="flex items-center gap-2 bg-white border border-gray-200 rounded-lg px-4 py-2.5 text-sm text-gray-700 shadow-sm">
          <Calendar size={16} className="text-gray-400" />
          <span>18 Oct 2026 – 01 Nov 2026</span>
          <ChevronDown size={16} className="text-gray-400" />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <MetricCard icon={Phone} label="Total Calls" value="110" subtext="100% of total" color={COLORS.blue} />
        <MetricCard icon={MessageCircle} label="Conversations Started" value="64" subtext="58% of total" color={COLORS.green} />
        <MetricCard icon={UserCheck} label="Interested Leads" value="18" subtext="16% of total" color={COLORS.orange} />
        <MetricCard icon={PhoneOff} label="No Engagement / Lost" value="46" subtext="42% of total" color={COLORS.red} />
        <MetricCard icon={Percent} label="Engagement Rate" value="58%" subtext="Conversations / Calls" color={COLORS.purple} />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          ["Total Duration", "86 min"],
          ["Signup Calls", "4"],
          ["Regular Calls", "106"],
          ["Richa calls", "78"],
        ].map(([label, value]) => (
          <div key={label} className="bg-white rounded-lg border border-gray-100 px-4 py-3 text-center shadow-sm">
            <p className="text-xs text-gray-500">{label}</p>
            <p className="text-lg font-bold text-gray-800 mt-0.5">{value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
          <h3 className="text-base font-semibold text-gray-800 mb-4">Conversion Funnel</h3>
          <div className="flex gap-6 items-center">
            <div className="flex-1 flex flex-col items-center gap-1 py-2">
              {steps.map((step, i) => (
                <div
                  key={step.label}
                  className="relative flex items-center justify-center text-white text-xs font-medium"
                  style={{
                    width: `${100 - i * 22}%`,
                    backgroundColor: step.color,
                    height: i === 0 ? 56 : i === 1 ? 48 : 40,
                    clipPath: i < 2 ? "polygon(8% 0%, 92% 0%, 100% 100%, 0% 100%)" : "polygon(12% 0%, 88% 0%, 100% 100%, 0% 100%)",
                  }}
                >
                  {step.count}
                </div>
              ))}
            </div>
            <div className="space-y-4 shrink-0 w-44">
              {steps.map((step) => (
                <div key={step.label}>
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: step.color }} />
                    <span className="text-sm text-gray-600">{step.label}</span>
                  </div>
                  <p className="text-sm font-semibold text-gray-800 ml-4">
                    {step.count} <span className="text-gray-400 font-normal">({step.percentage}%)</span>
                  </p>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-4 pt-4 border-t border-gray-100 flex justify-between items-center">
            <span className="text-sm text-gray-500">Overall Conversion Rate (Interested)</span>
            <span className="text-lg font-bold text-green-600">16%</span>
          </div>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
          <h3 className="text-base font-semibold text-gray-800 mb-4">Daily Call Volume</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={DAILY} margin={{ top: 20, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#9ca3af" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "#9ca3af" }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 8, fontSize: 13 }} formatter={(val) => [val, "Calls"]} />
                <Bar dataKey="count" fill={COLORS.blue} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <DonutPanel title="Engagement Breakdown" data={ENGAGEMENT} />
        <DonutPanel title="Lead Qualification" data={LEADS} />
        <DonutPanel title="Sentiment Overview" data={SENTIMENT} />
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
        <h3 className="text-base font-semibold text-gray-800 mb-4">Call Status Breakdown</h3>
        <div className="space-y-3">
          {STATUS_ROWS.map((item) => (
            <div key={item.status} className="flex items-center gap-3">
              <span className="w-24 text-sm text-gray-600 capitalize shrink-0">{item.status}</span>
              <div className="flex-1 bg-gray-100 rounded-full h-2.5 overflow-hidden">
                <div className="h-full rounded-full bg-blue-500" style={{ width: `${item.percentage}%` }} />
              </div>
              <span className="text-sm font-medium text-gray-700 w-28 text-right shrink-0">
                {item.count} ({item.percentage}%)
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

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

async function placeDemoCall(wanted, phone) {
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
  const match = pickCurrentAgent(list, wanted);
  const keyword = String(match?.keyword || wanted).trim().toLowerCase();
  await axios.post(
    `${DEMO_CALL_API}start-call`,
    { phone, agent: keyword },
    { headers: { ...auth, "Content-Type": "application/json" } }
  );
}

function DemoTwoWay() {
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
      await placeDemoCall("richa", phone);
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
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-2xl font-extrabold text-gray-800 sm:text-3xl">Send two way call</h2>
        <div className="flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2">
          <span className="text-sm font-medium text-gray-700">Remaining Minutes</span>
          <span className="text-xl font-bold text-gray-900">2000</span>
        </div>
      </div>
      <label className="mb-1 block text-sm font-medium text-gray-700">Mobile number</label>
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
        className="mt-4 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
      >
        {submitting ? "Calling..." : "Call with Richa"}
      </button>
    </div>
  );
}

function DemoLogs() {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
      <div className="px-5 py-4 border-b border-gray-100">
        <h3 className="text-base font-semibold text-gray-800">Call log</h3>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 text-left text-xs text-gray-500 uppercase tracking-wide">
              {["Phone", "Agent", "Status", "Duration", "Lead Type", "Sentiment", "Date"].map((h) => (
                <th key={h} className="px-4 py-3">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {RECENT_CALLS.map((call) => (
              <tr key={call.phone + call.date}>
                <td className="px-4 py-3 font-medium text-gray-800">{call.phone}</td>
                <td className="px-4 py-3 text-gray-700">{call.agent}</td>
                <td className="px-4 py-3 capitalize">{call.status}</td>
                <td className="px-4 py-3">{call.duration} min</td>
                <td className="px-4 py-3 capitalize">{call.lead}</td>
                <td className="px-4 py-3 capitalize">{call.sentiment}</td>
                <td className="px-4 py-3 text-gray-500 whitespace-nowrap">{call.date}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function SimplePanel({ title, body }) {
  return (
    <div>
      <h2 className="text-2xl font-extrabold text-gray-900">{title}</h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">{body}</p>
    </div>
  );
}

function DemoPanel({ tab }) {
  if (tab === "dashboard") return <DemoDashboard />;
  if (tab === "two-way") return <DemoTwoWay />;
  if (tab === "logs") return <DemoLogs />;
  if (tab === "talktime") {
    return <SimplePanel title="Add Talktime" body="Buy more calling minutes when the Prince, Queen, or King balance runs low. Sample balance: 2000 minutes." />;
  }
  if (tab === "schedule") {
    return <SimplePanel title="Call Schedule" body="Queue customer numbers for a later time. The scheduled calls use Richa and the minutes already on the pack." />;
  }
  if (tab === "upgrade") {
    return (
      <div>
        <h2 className="text-2xl font-extrabold text-gray-900">Upgrade Plan</h2>
        <p className="mt-2 text-sm text-slate-600">Move to a larger Richa pack. These cards match the plan screen.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {RICHA_PACKS.map((pack) => (
            <PackCard key={pack.title} pack={pack} />
          ))}
        </div>
      </div>
    );
  }
  return null;
}

function RichaDemoDashboard() {
  const [tab, setTab] = useState("dashboard");
  return (
    <section className="mt-6 overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-sm">
      <div className="border-b border-slate-200 px-4 py-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">Demo account</p>
        <h2 className="text-lg font-bold text-slate-900">Richa sales dashboard</h2>
        <p className="mt-1 text-sm text-slate-600">
          Same menu as a Richa login. Charts and tables use sample numbers. Send two way call places a live call on the demo Richa account.
        </p>
      </div>
      <div className="flex min-h-[36rem] flex-col md:flex-row">
        <aside className="w-full shrink-0 bg-gray-800 text-gray-200 md:w-64">
          <h2 className="border-b border-gray-600 py-4 text-center text-xl font-bold">Dashboard</h2>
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

const STEPS = [
  {
    title: "Choose a Richa pack",
    detail: "Prince, Queen, or King. Each pack is calling minutes. Prices on this page match the plan cards and do not start a purchase.",
  },
  {
    title: "Open the same menu",
    detail: "Dashboard, Send two way call, Add Talktime, Call log, Call Schedule, and Upgrade Plan.",
  },
  {
    title: "Read the Dashboard charts",
    detail: "Overview shows total calls, conversations, interested leads, the conversion funnel, daily volume, and the three breakdown charts.",
  },
  {
    title: "Call with Richa",
    detail: "On Send two way call, enter the customer number and start the call. Completed calls are listed in Call log.",
  },
];

function isValidIndianMobile(value) {
  return /^[6-9]\d{9}$/.test(String(value || "").replace(/\D/g, "").slice(-10));
}

function InlineTwoWayCall() {
  const [mobile, setMobile] = useState("");
  const [mobileError, setMobileError] = useState("");
  const [phoneCalling, setPhoneCalling] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const voice = useRichaVoiceAgent();

  const getValidMobileDigits = () => {
    const digits = String(mobile || "").replace(/\D/g, "").slice(-10);
    if (!isValidIndianMobile(digits)) {
      setMobileError("Enter a valid 10-digit mobile number");
      return "";
    }
    setMobileError("");
    return digits;
  };

  const handlePhoneCall = async () => {
    const digits = getValidMobileDigits();
    if (!digits) return;
    const phone = toE164(digits);
    setPhoneCalling(true);
    try {
      await placeDemoCall("richa", phone);
      toast.success(`Call started to ${phone}`);
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to start the call");
    } finally {
      setPhoneCalling(false);
    }
  };

  const handleStartVoiceAgent = async () => {
    setMobileError("");
    // iOS: unlock speech in the same tap (before await). Welcome is spoken again
    // when the user taps "Speak to Richa" inside the modal.
    unlockRichaSpeech();
    speakText("Hi");
    try {
      await voice.start();
      setModalOpen(true);
    } catch (err) {
      toast.error(err?.message || "Failed to start voice agent");
    }
  };

  const handleEndCall = async () => {
    setModalOpen(false);
    await voice.end();
  };

  const connecting = voice.status === "bootstrapping";
  const busy = phoneCalling || connecting;

  return (
    <>
      <div className="mt-4 rounded-2xl border border-indigo-200 bg-white px-4 py-3 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <p className="shrink-0 text-sm font-semibold text-slate-900">Demo RichaAI Call</p>
          <input
            className={`w-full rounded-xl border px-3 py-2.5 text-sm sm:flex-1 ${
              mobileError ? "border-rose-300" : "border-slate-200"
            }`}
            placeholder="10-digit mobile number"
            value={mobile}
            inputMode="numeric"
            maxLength={10}
            onChange={(e) => {
              const next = e.target.value.replace(/\D/g, "").slice(0, 10);
              setMobile(next);
              if (mobileError) setMobileError("");
            }}
            disabled={busy}
            aria-label="Please Enter Your Mobile Number"
          />
          <div className="flex flex-col gap-2 sm:flex-row sm:shrink-0">
            <button
              type="button"
              onClick={handlePhoneCall}
              disabled={busy}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              <BsChatTextFill size={16} />
              {phoneCalling ? "Calling..." : "Call with Richa"}
            </button>
            <button
              type="button"
              onClick={handleStartVoiceAgent}
              disabled={busy}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-60"
            >
              <Mic size={16} />
              {connecting ? "Connecting…" : "Speak to Richa (Demo)"}
            </button>
          </div>
        </div>
        {mobileError ? <p className="mt-2 text-xs font-medium text-rose-600">{mobileError}</p> : null}
        <p className="mt-2 text-xs text-slate-500">
          Call with Richa needs a mobile number. Start voice agent talks in your browser with no number required.
        </p>
      </div>

      <RichaVoiceAgentModal
        open={modalOpen}
        mobile={mobile}
        agentName={voice.agentName}
        messages={voice.messages}
        status={voice.status}
        error={voice.error}
        pendingHearText={voice.pendingHearText}
        onHearPending={voice.hearPending}
        onClose={handleEndCall}
        onSendText={voice.sendText}
        onSendAudio={voice.sendAudio}
      />
    </>
  );
}

export default function RichaHowItWorksPage() {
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
        <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">Information</p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">How Richa Sales works</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          This page follows the Richa sales menu and the Dashboard charts. It is information only.
        </p>
        <section className="mt-6">
          <h2 className="text-lg font-bold text-slate-900">Richa price packs</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {RICHA_PACKS.map((pack) => (
              <PackCard key={pack.title} pack={pack} />
            ))}
          </div>
        </section>
        <InlineTwoWayCall />
        <RichaDemoDashboard />
        <ol className="mt-6 space-y-3">
          {STEPS.map((step, index) => (
            <li key={step.title} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">Step {index + 1}</p>
              <h2 className="mt-1 text-base font-semibold text-slate-900">{step.title}</h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">{step.detail}</p>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
