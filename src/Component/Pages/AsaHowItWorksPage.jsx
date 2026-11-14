import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-hot-toast";
import { DEFAULT_PLIVO_FROM_NUMBER, startPlivoCallAndLog } from "../../api/plivoCall";

const RICHA_PACKS = [
  { title: "Prince Pack", minutes: "500 + 500 minutes", price: "₹6,999", original: "₹13,999", note: "Best seller" },
  { title: "Queen Pack", minutes: "1000 + 1000 minutes", price: "₹18,999 + GST", original: "", note: "Best deal" },
  { title: "King Pack", minutes: "Extra minutes", price: "₹38,999 + GST", original: "", note: "Popular" },
];

const TITHI_PACKS = [
  { title: "6 Month", minutes: "500 minutes talktime", price: "₹6,999", original: "₹7,500", note: "6 months" },
  { title: "1 Year", minutes: "1000+ minutes talktime", price: "₹13,500", original: "₹15,000", note: "12 months" },
];

function PackCard({ pack, tone }) {
  const toneClass = tone === "fuchsia" ? "text-fuchsia-700 bg-fuchsia-50" : "text-indigo-700 bg-indigo-50";
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ${toneClass}`}>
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

function formatPhoneE164(mobile) {
  const digits = String(mobile || "").replace(/\D/g, "");
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return `+${digits}`;
  if (String(mobile).trim().startsWith("+")) return String(mobile).trim();
  return digits ? `+${digits}` : "";
}

function CallRichaBox({ label }) {
  const [mobile, setMobile] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const digits = mobile.replace(/\D/g, "");
    if (digits.length < 10) {
      setError("Enter a valid 10-digit mobile number");
      return;
    }
    const phone_number = formatPhoneE164(mobile);
    if (!/^\+\d{10,15}$/.test(phone_number)) {
      setError("Enter a valid phone number");
      return;
    }
    setError("");
    try {
      setSubmitting(true);
      const { logError } = await startPlivoCallAndLog({
        keyword: "richa",
        phone_number,
        from_number: DEFAULT_PLIVO_FROM_NUMBER,
      });
      if (logError) {
        toast.error(logError?.message || "Call started, but the call log was not saved.");
      } else {
        toast.success("Richa is calling this number.");
      }
      setMobile("");
    } catch (err) {
      toast.error(err?.message || "Could not start the Richa call.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="rounded-2xl border border-slate-200 bg-white p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">{label}</p>
      <label className="mt-2 block text-sm font-medium text-slate-800">Mobile number</label>
      <input
        type="tel"
        inputMode="numeric"
        autoComplete="tel"
        placeholder="10-digit number"
        value={mobile}
        onChange={(event) => setMobile(event.target.value)}
        className={`mt-1 w-full rounded-xl border px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 ${
          error ? "border-red-400 focus:ring-red-300" : "border-slate-200 focus:ring-indigo-400"
        }`}
      />
      {error ? <p className="mt-1 text-xs text-red-600">{error}</p> : null}
      <button
        type="submit"
        disabled={submitting}
        className="mt-3 inline-flex w-full justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
      >
        {submitting ? "Calling…" : "Call with Richa"}
      </button>
    </form>
  );
}

const DEMO_TABS = [
  { id: "talktime", label: "Add Talktime" },
  { id: "profile", label: "Profile" },
  { id: "users", label: "Users" },
  { id: "ai-pack", label: "AI Pack" },
  { id: "p100", label: "P100" },
  { id: "connect", label: "ASA connect" },
  { id: "tutorial", label: "Tutorial" },
  { id: "agents", label: "Agents" },
  { id: "two-way", label: "Send two way call" },
  { id: "logs", label: "Call logs" },
];

function inr(amount) {
  return `₹${Number(amount).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

function DemoTalktime() {
  const [minutes, setMinutes] = useState("1000");
  const qty = Number(minutes);
  const valid = Number.isFinite(qty) && qty >= 1000 && qty % 1000 === 0;
  const subtotal = valid ? qty * 13.63 : 0;
  const tax = subtotal * 0.09;

  return (
    <div className="p-1">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-100 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            Usage & Billing
          </div>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">Talktime</h1>
          <p className="mt-2 inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
            Plan: ASA
          </p>
          <p className="mt-1 text-slate-600">Your current calling balance (auto-synced from profile).</p>
          <p className="mt-1 text-xs text-slate-500">
            Signed in as <span className="font-semibold">demo.asa@example.com</span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => toast("Demo balance is already up to date.")}
          className="w-auto self-start rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
        >
          Refresh
        </button>
      </div>
      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-4">
        {[
          ["Free Minutes", "500"],
          ["Two-way Minutes", "1000"],
          ["Your Shares", "12"],
          ["Wallet", "₹0"],
        ].map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="text-sm font-semibold text-slate-600">{label}</div>
            <div className="mt-2 text-3xl font-extrabold text-slate-900">{value}</div>
          </div>
        ))}
      </div>
      <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="text-lg font-bold text-slate-900">Buy Talktime</div>
        <div className="mt-4 w-full">
          <label className="mb-1 block text-sm font-semibold text-slate-700">
            Mintues to Add ₹13.63 * add mintues in inpute ( below input type eg.1000,2000,3000 ...)
          </label>
          <div className="grid w-full max-w-[28rem] grid-cols-[auto_auto_minmax(0,1fr)] items-center gap-2 sm:grid-cols-[auto_auto_minmax(9rem,1fr)_auto_auto]">
            <span className="text-base font-semibold text-slate-900">₹13.63</span>
            <span className="text-slate-400">x</span>
            <input
              type="number"
              min={1000}
              step={1000}
              value={minutes}
              onChange={(event) => setMinutes(event.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900 shadow-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500"
            />
            <span className="hidden text-slate-400 sm:block">=</span>
            <span className="text-base font-semibold text-slate-900">{valid ? inr(subtotal) : "-"}</span>
          </div>
          <div className="mt-2 text-xs text-slate-500">Talk time can be purchased in multiples of 1000 only.</div>
          {valid ? (
            <div className="mt-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800">
              You will receive {qty * 2} minutes (2x bonus on {qty} purchased).
            </div>
          ) : null}
        </div>
        <div className="mt-5 max-w-2xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 bg-slate-50 px-5 py-4">
            <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Payment Details</div>
            <div className="mt-1 text-lg font-bold text-slate-900">
              {valid ? `Amount summary for ${qty} minutes` : "Your amount summary will appear here"}
            </div>
          </div>
          <div className="space-y-4 px-5 py-5">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="text-sm font-semibold text-slate-900">Talktime Charges</div>
                  <div className="mt-1 text-sm text-slate-600">Rs. 13.63 x {valid ? qty : 0} minutes</div>
                </div>
                <div className="text-right">
                  <div className="text-xs uppercase tracking-wide text-slate-500">Amount</div>
                  <div className="mt-1 text-base font-semibold text-slate-900">{valid ? inr(subtotal) : "-"}</div>
                </div>
              </div>
            </div>
            <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-4 text-sm text-slate-600">
              <div className="flex items-center justify-between"><span>Subtotal</span><span className="font-semibold text-slate-900">{valid ? inr(subtotal) : "-"}</span></div>
              <div className="mt-3 flex items-center justify-between"><span>CGST (9%)</span><span className="font-semibold text-slate-900">{valid ? inr(tax) : "-"}</span></div>
              <div className="mt-3 flex items-center justify-between"><span>SGST (9%)</span><span className="font-semibold text-slate-900">{valid ? inr(tax) : "-"}</span></div>
              <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-4">
                <span className="text-base font-semibold text-slate-900">Total Payable</span>
                <span className="text-2xl font-extrabold text-slate-900">{valid ? inr(subtotal + tax * 2) : "-"}</span>
              </div>
            </div>
            <button
              type="button"
              disabled={!valid}
              onClick={() => toast("Demo account. Purchase Now does not charge a card.")}
              className="w-full rounded-2xl bg-emerald-600 px-6 py-3 font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
            >
              Purchase Now
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function DemoProfile() {
  const field = (label, value) => (
    <div>
      <label className="mb-1 block text-sm font-medium text-slate-700">{label}</label>
      <input defaultValue={value} className="w-full rounded-xl border border-slate-200 px-3 py-2" />
    </div>
  );
  return (
    <div>
      <h2 className="text-[24px] font-bold tracking-tight text-gray-700 sm:text-3xl">Profile</h2>
      <p className="mt-2 text-sm leading-6 text-slate-500">Upload your documents and manage bank details.</p>
      <div className="mb-4 mt-4 rounded-2xl bg-sky-50 px-4 py-3 text-sm text-sky-800">
        Available remaining minutes : <span className="font-semibold">1500</span>
      </div>
      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold text-slate-900">ASA Documents</h3>
            <p className="mt-1 text-sm text-slate-500">Aadhar, PAN, GST and bank details.</p>
          </div>
          <button type="button" onClick={() => toast("Demo profile is not saved.")} className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">
            Update
          </button>
        </div>
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {field("Aadhar Card Number", "XXXX XXXX 1234")}
          {field("PAN Card Number", "ABCDE1234F")}
          {field("GST Certificate Number", "24ABCDE1234F1Z5")}
          {field("Bank AC No", "XXXXXX4521")}
          {field("Bank AC Name", "Demo Agency")}
          {field("IFSC", "HDFC0001234")}
        </div>
      </div>
    </div>
  );
}

function DemoUsers() {
  const rows = [
    ["1", "Meera Shah", "meera@example.com", "9876503210", "500"],
    ["2", "Arjun Patel", "arjun@example.com", "9765411188", "1000"],
  ];
  return (
    <div>
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-[24px] font-bold tracking-tight text-gray-700 sm:text-3xl">ASA Users</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
            Manage your profile, donate minutes to users, and track donated user data.
          </p>
        </div>
        <button type="button" onClick={() => toast("Sale Talktime is a demo button.")} className="rounded-2xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white">
          Sale Talktime
        </button>
      </div>
      <div className="mb-3 mt-4 rounded-2xl bg-sky-50 px-4 py-3 text-sm text-sky-800">
        Available remaining minutes : <span className="font-semibold">1500</span>
      </div>
      <div className="overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-[720px] w-full text-sm">
            <thead className="bg-slate-50 text-left text-slate-600">
              <tr>
                {["Sr No", "Name", "Email", "Phone No", "Minute"].map((h) => (
                  <th key={h} className="px-4 py-3 font-semibold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row[0]} className="border-t border-slate-100 text-slate-700">
                  {row.map((cell) => (
                    <td key={cell} className="px-4 py-3">{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

const EMPTY_PACK_FIELDS = ["name", "number", "email", "location", "pack", "password"];

const STARTER_CUSTOMERS = [
  ["Meera Shah", "9876503210", "meera@example.com", "Ahmedabad", "Richa"],
  ["Arjun Patel", "9765411188", "arjun@example.com", "Surat", "Richa"],
  ["Kavya Mehta", "9898012345", "kavya@example.com", "Vadodara", "Tithi"],
  ["Rohan Desai", "9825011122", "rohan@example.com", "Rajkot", "Richa"],
  ["Nisha Joshi", "9876510099", "nisha@example.com", "Ahmedabad", "Tithi"],
];

function DemoAiPack() {
  const [customers, setCustomers] = useState(() => [...STARTER_CUSTOMERS, null, null, null, null, null]);
  const [drafts, setDrafts] = useState(() =>
    Array.from({ length: 5 }, () => ({ name: "", number: "", email: "", location: "", pack: "", password: "" }))
  );
  const setDraft = (rowIndex, field, value) => {
    setDrafts((current) => current.map((row, index) => (index === rowIndex ? { ...row, [field]: value } : row)));
  };
  const activateCustomer = (rowIndex) => {
    const draftIndex = rowIndex - STARTER_CUSTOMERS.length;
    const draft = drafts[draftIndex];
    if (!draft || EMPTY_PACK_FIELDS.some((field) => !String(draft[field] || "").trim())) {
      toast("Fill name, number, email, location, AI pack, and password, then activate.");
      return;
    }
    setCustomers((current) =>
      current.map((customer, index) =>
        index === rowIndex ? [draft.name.trim(), draft.number.trim(), draft.email.trim(), draft.location.trim(), draft.pack] : customer
      )
    );
    toast("Customer activated.");
  };
  const rows = customers.map((customer, index) => ({
    sr: String(index + 1),
    series: String(1000000001 + index),
    customer,
    draftIndex: customer ? -1 : index - STARTER_CUSTOMERS.length,
    index,
  }));
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">Channel partner</p>
      <h1 className="mt-1 text-2xl font-bold text-slate-900">AI Pack</h1>
      <p className="mt-1 text-sm text-slate-600">This account has ten AI Packs. The first five customers are active. The remaining packs are empty.</p>
      <div className="mt-4 flex gap-2">
        <span className="rounded-full bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">AI Pack</span>
      </div>
      <div className="mt-6">
        <div className="mb-3 rounded-2xl border border-indigo-100 bg-white px-5 py-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">Purchased</p>
          <h2 className="mt-1 text-xl font-bold text-slate-900">AI Pack 10</h2>
        </div>
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                {["Sr No", "Series number", "Cust Name", "Cust Number", "Cust Email ID", "Location", "AI Pack", "Password", "Activate"].map((h) => (
                  <th key={h} className="px-3 py-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.sr} className="border-t border-slate-100">
                  <td className="px-3 py-3 text-slate-500">{row.sr}</td>
                  <td className="px-3 py-3 font-semibold">{row.series}</td>
                  {row.customer ? (
                    <>
                      <td className="px-3 py-3">{row.customer[0]}</td>
                      <td className="px-3 py-3">{row.customer[1]}</td>
                      <td className="px-3 py-3">{row.customer[2]}</td>
                      <td className="px-3 py-3">{row.customer[3]}</td>
                      <td className="px-3 py-3 capitalize">{row.customer[4]}</td>
                      <td className="px-3 py-3">••••••</td>
                      <td className="px-3 py-3"><span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">Active</span></td>
                    </>
                  ) : (
                    <>
                      {EMPTY_PACK_FIELDS.map((field) => (
                        <td key={field} className="px-2 py-2">
                          {field === "pack" ? (
                            <select
                              value={drafts[row.draftIndex][field]}
                              onChange={(event) => setDraft(row.draftIndex, field, event.target.value)}
                              className="w-full min-w-[88px] rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm text-slate-800"
                            >
                              <option value="">AI Pack</option>
                              <option value="Richa">Richa</option>
                              <option value="Tithi">Tithi</option>
                            </select>
                          ) : (
                            <input
                              type={field === "password" ? "password" : field === "number" ? "tel" : field === "email" ? "email" : "text"}
                              value={drafts[row.draftIndex][field]}
                              onChange={(event) => setDraft(row.draftIndex, field, event.target.value)}
                              placeholder={field === "name" ? "Name" : field === "number" ? "Number" : field === "email" ? "Email" : field === "location" ? "Location" : "Password"}
                              className="w-full min-w-[110px] rounded-lg border border-slate-200 px-2 py-1.5 text-sm text-slate-800"
                            />
                          )}
                        </td>
                      ))}
                      <td className="px-3 py-3">
                        <button
                          type="button"
                          onClick={() => activateCustomer(row.index)}
                          className="inline-flex rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          Active
                        </button>
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function DemoP100() {
  const [inner, setInner] = useState("records");
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">P100</h1>
          <p className="mt-1 text-sm text-slate-600">Contacts you save, and users linked to your customer care number.</p>
        </div>
        {inner === "records" ? (
          <button type="button" onClick={() => toast("Add P100 is display only in the demo.")} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">Add P100</button>
        ) : null}
      </div>
      <div className="mt-4 flex gap-2">
        {[["records", "My records"], ["linked", "Linked users"]].map(([id, label]) => (
          <button key={id} type="button" onClick={() => setInner(id)} className={`rounded-full px-4 py-1.5 text-sm font-semibold ${inner === id ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"}`}>{label}</button>
        ))}
      </div>
      <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        {inner === "records" ? (
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-left text-slate-600">
              <tr>{["Name", "Phone", "City", "Note"].map((h) => <th key={h} className="px-4 py-3 font-semibold">{h}</th>)}</tr>
            </thead>
            <tbody>
              <tr className="border-t border-slate-100"><td className="px-4 py-3">Ravi Desai</td><td className="px-4 py-3">9898011122</td><td className="px-4 py-3">Surat</td><td className="px-4 py-3">Follow up</td></tr>
            </tbody>
          </table>
        ) : (
          <div className="p-4">
            <h2 className="text-lg font-semibold text-slate-900">Users linked to my customer care number</h2>
            <p className="mt-1 text-sm text-slate-600">Phone 9876500000 · 1 linked users</p>
            <p className="mt-3 text-sm text-slate-800">Meera Shah · meera@example.com</p>
          </div>
        )}
      </div>
    </div>
  );
}

function DemoConnect() {
  return (
    <div>
      <h2 className="text-2xl font-bold text-gray-800">ASA Connect</h2>
      <p className="mt-1 text-sm text-gray-600">Fetching customer care head details.</p>
      <div className="mt-5 rounded-2xl bg-white p-4 shadow">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-50 text-left text-slate-600">
            <tr>{["Name", "Email", "Contact No"].map((h) => <th key={h} className="px-4 py-3 font-semibold">{h}</th>)}</tr>
          </thead>
          <tbody>
            <tr className="border-t border-slate-100 text-slate-800">
              <td className="px-4 py-3">Demo Care Head</td>
              <td className="px-4 py-3">care@example.com</td>
              <td className="px-4 py-3">9876500000</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

function DemoTutorial() {
  const items = ["Call Logs", "Create Agent", "Email Template", "Send WhatsApp Message", "WhatsApp Logs"];
  return (
    <div>
      <h1 className="mb-2 text-3xl font-bold text-gray-800">Dashboard Tutorial</h1>
      <p className="mb-6 text-gray-600">Learn how to use each feature of the Richa AI Sales Agent Dashboard</p>
      <div className="space-y-4">
        {items.map((title, index) => (
          <div key={title} className="rounded-lg border border-gray-200 bg-white p-6 shadow-md">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-xl font-semibold text-gray-800">{index + 1}. {title}</h2>
              <button type="button" onClick={() => toast("Open the live tab from a signed-in ASA account.")} className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white">Try It Now</button>
            </div>
            <p className="mt-3 text-sm text-gray-600">Same tutorial card as the dashboard tutorial for {title}.</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function DemoAgents() {
  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-2xl font-bold text-gray-700">Agents</h2>
        <button type="button" onClick={() => toast("Create Agent is display only in the demo.")} className="rounded-md bg-gray-600 px-4 py-2 text-white">Create Agent</button>
      </div>
      <div className="overflow-x-auto rounded-xl shadow">
        <table className="min-w-full bg-white text-sm">
          <thead className="bg-gray-100 text-left text-gray-600">
            <tr>{["Sr No", "Name", "Welcome Message", "Body", "Actions"].map((h) => <th key={h} className="px-4 py-2">{h}</th>)}</tr>
          </thead>
          <tbody>
            <tr className="border-t">
              <td className="px-4 py-3">1</td>
              <td className="px-4 py-3">Richa</td>
              <td className="px-4 py-3">Hello, this is Richa from the sales team.</td>
              <td className="px-4 py-3">Sales calling script</td>
              <td className="px-4 py-3 text-indigo-600">Edit</td>
            </tr>
            <tr className="border-t">
              <td className="px-4 py-3">2</td>
              <td className="px-4 py-3">Tithi</td>
              <td className="px-4 py-3">Hello, this is Tithi.</td>
              <td className="px-4 py-3">Calendar talk script</td>
              <td className="px-4 py-3 text-indigo-600">Edit</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

function DemoTwoWay() {
  return (
    <div className="rounded-xl bg-white p-6 shadow">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-2xl font-extrabold text-gray-800 sm:text-3xl">Send two way call</h2>
        <div className="flex flex-wrap gap-2">
          <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2">
            <span className="text-sm font-medium text-gray-700">Assigned Number</span>
            <span className="text-base font-bold text-gray-900">+918035016814</span>
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2">
            <span className="text-sm font-medium text-gray-700">Remaining Minutes</span>
            <span className="text-xl font-bold text-gray-900">1000 minutes</span>
          </div>
        </div>
      </div>
      <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
        <span className="font-semibold">Note</span> - Kindly keep this window open and do not switch to another window until all calls have been completed.
      </div>
      <label className="mb-1 block text-sm font-medium text-gray-700">Select Agent</label>
      <select className="mb-4 w-full rounded border px-3 py-2 text-sm" defaultValue="richa">
        <option value="richa">Richa</option>
        <option value="tithi">Tithi</option>
      </select>
      <div className="grid gap-4 md:grid-cols-2">
        <CallRichaBox label="Mobile Number" />
        <CallRichaBox label="Mobile Number" />
      </div>
    </div>
  );
}

function DemoLogs() {
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-bold text-gray-700">Call Logs</h2>
        <div className="flex items-center gap-2">
          <select className="rounded border px-3 py-2 text-sm text-gray-700" defaultValue="">
            <option value="">All Calls</option>
            <option value="1">Signup Data</option>
            <option value="0">Normal Calls</option>
          </select>
          <button type="button" onClick={() => toast("Transcript download is not available in the demo.")} className="rounded bg-indigo-600 px-4 py-2 text-white">Download Transcript</button>
        </div>
      </div>
      <div className="overflow-x-auto rounded-xl shadow">
        <table className="min-w-full bg-white text-sm">
          <thead className="bg-gray-100 text-left text-gray-600">
            <tr>{["Sr No", "To", "Status", "Duration (s)", "Call Type", "Time", "Action"].map((h) => <th key={h} className="px-4 py-2">{h}</th>)}</tr>
          </thead>
          <tbody>
            <tr className="border-t">
              <td className="px-4 py-3">1</td>
              <td className="px-4 py-3">+919876503210</td>
              <td className="px-4 py-3">completed</td>
              <td className="px-4 py-3">42</td>
              <td className="px-4 py-3">two way</td>
              <td className="px-4 py-3">Today</td>
              <td className="px-4 py-3 text-indigo-600">View</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

function DemoPanel({ tab }) {
  if (tab === "talktime") return <DemoTalktime />;
  if (tab === "profile") return <DemoProfile />;
  if (tab === "users") return <DemoUsers />;
  if (tab === "ai-pack") return <DemoAiPack />;
  if (tab === "p100") return <DemoP100 />;
  if (tab === "connect") return <DemoConnect />;
  if (tab === "tutorial") return <DemoTutorial />;
  if (tab === "agents") return <DemoAgents />;
  if (tab === "two-way") return <DemoTwoWay />;
  if (tab === "logs") return <DemoLogs />;
  return null;
}

function AsaDemoDashboard() {
  const [tab, setTab] = useState("talktime");

  return (
    <section className="mt-6 overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-sm">
      <div className="border-b border-slate-200 px-4 py-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">Demo account</p>
        <h2 className="text-lg font-bold text-slate-900">ASA dashboard</h2>
        <p className="mt-1 text-sm text-slate-600">
          Same tabs as the agency dashboard: talk time, profile, users, AI pack, and calls. Sample data only, except Send two way call, which places a real Richa call.
        </p>
      </div>
      <div className="flex min-h-[28rem] flex-col md:flex-row">
        <aside className="w-full shrink-0 bg-gray-800 text-gray-200 md:w-56">
          <p className="border-b border-gray-600 py-4 text-center text-lg font-bold">Dashboard</p>
          <ul className="space-y-1 px-3 py-4">
            {DEMO_TABS.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`w-full rounded-md px-3 py-2 text-left text-sm ${
                    tab === item.id ? "bg-gray-700 text-white" : "text-gray-300 hover:bg-gray-700"
                  }`}
                >
                  {item.label}
                </button>
              </li>
            ))}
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
    title: "Add the customer",
    detail:
      "Name, 10-digit mobile number, email, location, AI pack (Richa or Tithi), and a password are recorded for that customer.",
  },
  {
    title: "Issue a series number",
    detail:
      "A unique 10-digit series number is given to that customer. It identifies the customer inside the agency.",
  },
  {
    title: "Purchase stays closed",
    detail:
      "Talk time cannot be purchased until the series number is issued and shown for that customer.",
  },
  {
    title: "Activate",
    detail:
      "After the series number is visible, the customer is activated. Only talk time is purchased after that.",
  },
];

export default function AsaHowItWorksPage() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="mx-auto max-w-6xl">
        <button
          type="button"
          onClick={() => navigate("/")}
          className="mb-4 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
        >
          ← Back
        </button>
        <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">Information</p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">How an AI Sales Agency works</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          Purpose: this page explains how someone starts their own AI Sales Agency. It is
          information only. Nothing here creates a customer, issues a live series number, or
          takes a payment.
        </p>

        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">Franchise fee</p>
          <p className="mt-1 text-3xl font-extrabold text-slate-900">₹1,00,000</p>
          <p className="mt-1 text-sm text-slate-500">+ GST. Only talk time is purchased after the agency is set up.</p>
        </div>

        <section className="mt-6">
          <h2 className="text-lg font-bold text-slate-900">Richa and Tithi price packs</h2>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-600">
            When a customer is added, one AI pack is chosen. Richa is the calling sales pack.
            Tithi is the calendar talk-time pack. The cards below match the plan screen: badge,
            minutes, crossed old price, and the current price. They are shown here so the prices
            are clear. They do not start a purchase.
          </p>
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">Richa</p>
              <p className="mt-1 text-sm text-slate-600">Sales calling minutes. Prince, Queen, and King.</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                {RICHA_PACKS.map((pack) => (
                  <PackCard key={pack.title} pack={pack} tone="indigo" />
                ))}
              </div>
            </div>
            <div className="rounded-2xl border border-fuchsia-100 bg-fuchsia-50/60 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-fuchsia-600">Tithi</p>
              <p className="mt-1 text-sm text-slate-600">Talk time for 6 months or 1 year.</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {TITHI_PACKS.map((pack) => (
                  <PackCard key={pack.title} pack={pack} tone="fuchsia" />
                ))}
              </div>
            </div>
          </div>
        </section>

        <AsaDemoDashboard />

        <ol className="mt-6 space-y-3">
          {STEPS.map((step, index) => (
            <li key={step.title} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
                Step {index + 1}
              </p>
              <h2 className="mt-1 text-base font-semibold text-slate-900">{step.title}</h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">{step.detail}</p>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
