import React, { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Cookies from "js-cookie";
import { toast } from "react-hot-toast";
import { createAiPackCustomer, listAiPackCustomers } from "../../api/aiPackApi";
import {
  appendCouponToPendingPayment,
  createPaymentOrder,
  PENDING_PAYMENT_KEY,
} from "../../api/payment";
import CouponCheckoutModal from "./CouponCheckoutModal";

const GST_RATE = 0.18;
const INCLUDED_CUSTOMERS = 10;
const FIXED_SERIES_NUMBER = "1653587521";

const seriesStorageKey = () => {
  const email = String(Cookies.get("email") || "asa").trim().toLowerCase();
  return `ai_pack_one_series_${email}`;
};

const loadUserSeries = () => {
  const saved = localStorage.getItem(seriesStorageKey()) || "";
  return /^\d{10}$/.test(saved) ? saved : "";
};

const issueUserSeries = () => {
  const existing = loadUserSeries();
  if (existing) return existing;
  const series = FIXED_SERIES_NUMBER;
  localStorage.setItem(seriesStorageKey(), series);
  return series;
};

const EMPTY_FORM = {
  name: "",
  email: "",
  contact_no: "",
  location: "",
  customer_care_head_no: "",
};

const UPGRADE_PACKS = [
  { id: "queen", title: "Queen pack", base: 8570, minutes: 1000, creditedMinutes: 2000 },
  { id: "king", title: "King pack", base: 22856, minutes: 2000, creditedMinutes: 4000 },
];

const purchasedPackKey = () => {
  const email = String(Cookies.get("email") || "asa").trim().toLowerCase();
  return `ai_pack_purchased_${email}`;
};

export const savePurchasedAiPack = (pack) => {
  if (!pack?.paid) return;
  localStorage.setItem(
    purchasedPackKey(),
    JSON.stringify({
      id: pack.id || "slab",
      title: pack.title || pack.slabLabel || "AI Pack",
      slabLabel: pack.slabLabel || "",
      quantity: Number(pack.quantity) || 0,
      paid: true,
    })
  );
};

const loadPurchasedAiPack = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(purchasedPackKey()) || "null");
    if (!parsed?.paid) return null;
    return parsed;
  } catch {
    return null;
  }
};

export const commitPaidSeriesIds = (ids) => {
  const incoming = (Array.isArray(ids) ? ids : []).map(String).filter((value) => /^\d{10}$/.test(value));
  if (!incoming.length) return [];
  const email = String(Cookies.get("email") || "asa").trim().toLowerCase();
  const key = `ai_pack_series_list_${email}`;
  let current = [];
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || "[]");
    current = Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    current = [];
  }
  const next = [...current];
  incoming.forEach((id) => {
    if (!next.includes(id)) next.push(id);
  });
  localStorage.setItem(key, JSON.stringify(next));
  return next;
};

const priceForExtraCustomer = (extraNumber) => {
  if (extraNumber <= 4) return 6363;
  if (extraNumber <= 9) return 5833;
  return 5000;
};

const formatInr = (amount) =>
  `₹${Number(amount).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export default function ChannelPartnerAiPack({ embedded = false }) {
  const role = String(Cookies.get("role") || "").trim().toLowerCase();
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [createdCredentials, setCreatedCredentials] = useState(null);
  const [couponOpen, setCouponOpen] = useState(false);
  const [selectedSeries, setSelectedSeries] = useState("");
  const [userSeries, setUserSeries] = useState(loadUserSeries);
  const [lockedCustomer, setLockedCustomer] = useState(null);
  const [draft, setDraft] = useState({
    name: "",
    number: "",
    email: "",
    location: "",
    pack: "richa",
    password: "",
  });
  const [upgradePack, setUpgradePack] = useState("queen");
  const [payingUpgrade, setPayingUpgrade] = useState(false);
  const [purchasedPack, setPurchasedPack] = useState(loadPurchasedAiPack);
  const location = useLocation();
  const navigate = useNavigate();

  const loadCustomers = async () => {
    setLoading(true);
    try {
      const rows = await listAiPackCustomers();
      setCustomers(Array.isArray(rows) ? rows : []);
    } catch (error) {
      const message = error?.response?.data?.message || error?.message || "Could not load AI Pack customers.";
      toast.error(message);
      setCustomers([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (role === "channelpartner") loadCustomers();
    else setLoading(false);
  }, [role]);

  useEffect(() => {
    if (typeof window !== "undefined" && window.Cashfree && !window.cashfree) {
      window.cashfree = window.Cashfree({ mode: "production" });
    }
  }, []);

  const activeCustomer = customers[0] || lockedCustomer;
  const ownsAiPack = Boolean(purchasedPack) || Boolean(activeCustomer);
  const showSinglePackFields =
    ownsAiPack || loggedInEmail() === "mverma2992@gmail.com";
  const seriesToShow = activeCustomer
    ? String(activeCustomer.series_number || userSeries || FIXED_SERIES_NUMBER)
    : "";

  useEffect(() => {
    const created = location.state?.aiPackCustomer;
    if (!created) return;
    setCreatedCredentials(created);
    window.history.replaceState({}, document.title);
  }, [location.state]);

  const nextCustomerNumber = customers.length + 1;
  const extraNumber = Math.max(0, nextCustomerNumber - INCLUDED_CUSTOMERS);
  const needsPayment = extraNumber > 0;
  const nextBase = needsPayment ? priceForExtraCustomer(extraNumber) : 0;
  const nextGst = Number((nextBase * GST_RATE).toFixed(2));
  const nextTotal = Number((nextBase + nextGst).toFixed(2));

  const updateField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const activateDraft = async (row) => {
    if (activeCustomer) {
      toast.error("This user already has one series number.");
      return;
    }
    if (!row.name.trim() || row.number.length !== 10 || !row.email.trim() || !row.location.trim() || row.password.trim().length < 4) {
      toast.error("Enter name, 10-digit number, email, location, and password.");
      return;
    }
    const series = issueUserSeries();
    setUserSeries(series);
    setSelectedSeries(series);
    setForm({
      name: row.name,
      email: row.email,
      contact_no: row.number,
      location: row.location,
      customer_care_head_no: "",
    });
    if (needsPayment) {
      setShowForm(true);
      return;
    }
    setSaving(true);
    try {
      await createAiPackCustomer({
        name: row.name.trim(),
        email: row.email.trim(),
        contact_no: row.number,
        location: row.location.trim(),
        customer_care_head_no: "",
        customer_number: nextCustomerNumber,
        series_number: series,
        ai_pack: row.pack,
        password: row.password.trim(),
        base_amount: 0,
        gst_amount: 0,
        payable_amount: 0,
      });
      setLockedCustomer({
        name: row.name.trim(),
        contact_no: row.number,
        email: row.email.trim(),
        location: row.location.trim(),
        ai_pack: row.pack,
        password: row.password.trim(),
        series_number: series,
      });
      toast.success("Customer activated.");
      await loadCustomers();
    } catch (error) {
      const message = error?.response?.data?.message || error?.message || "Could not activate this customer.";
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const submitCustomer = async (event) => {
    event.preventDefault();
    if (!form.name.trim() || !form.email.trim() || form.contact_no.length !== 10 || !form.location.trim()) {
      toast.error("Business name, email, 10-digit contact number, and location are required.");
      return;
    }
    if (!needsPayment) {
      setSaving(true);
      try {
        const created = await createAiPackCustomer({
          name: form.name.trim(),
          email: form.email.trim(),
          contact_no: form.contact_no,
          location: form.location.trim(),
          customer_care_head_no: form.customer_care_head_no,
          customer_number: nextCustomerNumber,
          series_number: selectedSeries,
          base_amount: 0,
          gst_amount: 0,
          payable_amount: 0,
        });
        setCreatedCredentials({
          name: created?.name || form.name.trim(),
          email: created?.email || form.email.trim(),
          password: created?.password || created?.generated_password || "",
          mailSent: created?.mail_sent !== false,
        });
        setForm(EMPTY_FORM);
        setSelectedSeries("");
        setShowForm(false);
        toast.success("Customer created. Login details were emailed.");
        await loadCustomers();
      } catch (error) {
        const message = error?.response?.data?.message || error?.message || "Could not create this customer.";
        toast.error(message);
      } finally {
        setSaving(false);
      }
      return;
    }
    setCouponOpen(true);
  };

  const payAndCreate = async (finalTotal, coupon) => {
    setCouponOpen(false);
    setSaving(true);
    try {
      const customerPayload = {
        name: form.name.trim(),
        email: form.email.trim(),
        contact_no: form.contact_no,
        location: form.location.trim(),
        customer_care_head_no: form.customer_care_head_no,
        customer_number: nextCustomerNumber,
        series_number: selectedSeries,
        base_amount: nextBase,
        gst_amount: nextGst,
        payable_amount: finalTotal,
      };
      if (window.Cashfree && !window.cashfree) {
        window.cashfree = window.Cashfree({ mode: "production" });
      }
      if (!window.cashfree) throw new Error("Payment gateway is not ready. Refresh and try again.");

      const token = Cookies.get("CallingAgent") || localStorage.getItem("ibcrmtoken") || "";
      sessionStorage.setItem(
        PENDING_PAYMENT_KEY,
        JSON.stringify(
          appendCouponToPendingPayment(
            {
              type: "ai_pack_customer",
              authToken: token,
              payableAmount: finalTotal,
              customer: customerPayload,
            },
            coupon
          )
        )
      );
      const response = await createPaymentOrder({
        name: customerPayload.name,
        email: customerPayload.email,
        phoneNumber: `+91${customerPayload.contact_no}`,
        totalPayment: finalTotal,
        orderDesc: `AI Pack customer ${nextCustomerNumber}`,
      });
      const paymentSessionId = response?.payment_id || "";
      if (!paymentSessionId) throw new Error("Payment session was not created.");
      const result = await window.cashfree.checkout({
        paymentSessionId,
        redirectTarget: "_self",
      });
      if (result?.error) throw new Error(result.error?.message || "Payment failed.");
      const created = await createAiPackCustomer({
        ...customerPayload,
        payment_reference: response?.order_id || "",
      });
      setCreatedCredentials({
        name: created?.name || form.name.trim(),
        email: created?.email || form.email.trim(),
        password: created?.password || created?.generated_password || "",
        mailSent: created?.mail_sent !== false,
      });
      setForm(EMPTY_FORM);
      setSelectedSeries("");
      setShowForm(false);
      toast.success("Customer created. Login details were emailed.");
      await loadCustomers();
    } catch (error) {
      const message = error?.response?.data?.message || error?.message || "Could not create this customer.";
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const payUpgrade = async (packId) => {
    const selectedId = packId || upgradePack;
    const pack = UPGRADE_PACKS.find((item) => item.id === selectedId) || UPGRADE_PACKS[0];
    setUpgradePack(pack.id);
    const gst = Number((pack.base * GST_RATE).toFixed(2));
    const total = Number((pack.base + gst).toFixed(2));
    const name = Cookies.get("name") || "ASA";
    const email = Cookies.get("email") || "";
    const phone = Cookies.get("contact_no") || "";
    if (!email) {
      toast.error("ASA email is required to start payment.");
      return;
    }
    if (typeof window === "undefined" || !window.Cashfree) {
      toast.error("Payment gateway is not ready. Please refresh and try again.");
      return;
    }
    if (!window.cashfree) {
      window.cashfree = window.Cashfree({ mode: "production" });
    }

    setPayingUpgrade(true);
    try {
      sessionStorage.setItem(
        PENDING_PAYMENT_KEY,
        JSON.stringify({
          type: "asa_pack_upgrade",
          packId: pack.id,
          packTitle: pack.title,
          minutes: pack.minutes,
          creditedMinutes: pack.creditedMinutes,
          email,
          name,
          phone,
          baseAmount: pack.base,
          gstAmount: gst,
          payableAmount: total,
        })
      );
      const response = await createPaymentOrder({
        name,
        email,
        phoneNumber: phone,
        totalPayment: total,
        orderDesc: `ASA ${pack.title} payment`,
      });
      const paymentSessionId = response?.payment_id || "";
      if (!paymentSessionId) throw new Error("Payment session was not created.");
      const result = await window.cashfree.checkout({
        paymentSessionId,
        redirectTarget: "_self",
      });
      if (result?.error) throw new Error(result.error?.message || "Payment failed.");
    } catch (error) {
      sessionStorage.removeItem(PENDING_PAYMENT_KEY);
      toast.error(error?.message || "Could not start payment.");
    } finally {
      setPayingUpgrade(false);
    }
  };

  const renderUpgrade = (packValue) => {
    const isRicha = String(packValue || "").trim().toLowerCase() === "richa";
    if (!isRicha) return <span className="text-slate-400">—</span>;
    const selected = UPGRADE_PACKS.find((item) => item.id === upgradePack) || UPGRADE_PACKS[0];
    return (
      <div className="flex min-w-[220px] flex-col gap-1.5">
        <select
          value={upgradePack}
          onChange={(event) => setUpgradePack(event.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
        >
          {UPGRADE_PACKS.map((item) => (
            <option key={item.id} value={item.id}>
              {item.title}
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={payingUpgrade}
          onClick={() => payUpgrade()}
          className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {payingUpgrade ? "Starting..." : `${selected.base} + GST`}
        </button>
      </div>
    );
  };

  if (role !== "channelpartner") {
    return (
      <div className="p-6">
        <p className="text-slate-600">AI Pack is available for channel partner accounts.</p>
      </div>
    );
  }

  return (
    <div className={embedded ? "mt-6" : "min-h-screen bg-slate-50 p-4 md:p-8"}>
            <div className="mx-auto max-w-6xl">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">Channel partner</p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">AI Pack</h1>
            <p className="mt-1 text-sm text-slate-600">
              {showSinglePackFields
                ? "Payment is confirmed. Add the customer once."
                : "This account has not purchased an AI Pack. Pay on Add Talktime to unlock the customer fields."}
            </p>
          </div>
        </div>

        <div className="mt-6">
        <div className="mb-3 rounded-2xl border border-indigo-100 bg-white px-5 py-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
            {showSinglePackFields ? "Purchased" : "Not purchased"}
          </p>
          <h2 className="mt-1 text-xl font-bold text-slate-900">
            {purchasedPack?.title || "AI PACK"}
          </h2>
          {purchasedPack?.paid ? (
            <p className="mt-1 text-sm text-slate-600">
              Paid slab {purchasedPack.slabLabel || purchasedPack.title}
              {purchasedPack.quantity ? ` · ${purchasedPack.quantity} serial number${purchasedPack.quantity === 1 ? "" : "s"}` : ""}.
            </p>
          ) : null}
        </div>
        {!showSinglePackFields ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="text-base font-bold text-slate-900">Pay for an AI Pack</h3>
            <p className="mt-1 text-sm text-slate-600">
              Customer fields stay hidden until payment succeeds. Choose the existing slab on Add Talktime: 1–4, 5–9, or 10+.
            </p>
            <button
              type="button"
              onClick={() => navigate("/minutes?buy=ai-pack")}
              className="mt-4 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Go to Add Talktime
            </button>
          </div>
        ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {loading ? (
            <p className="p-6 text-sm text-slate-500">Loading customers...</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-3 py-3">Sr No</th>
                    <th className="px-3 py-3">Series number</th>
                    <th className="px-3 py-3">Cust Name</th>
                    <th className="px-3 py-3">Cust Number</th>
                    <th className="px-3 py-3">Cust Email ID</th>
                    <th className="px-3 py-3">Location</th>
                    <th className="px-3 py-3">AI Pack</th>
                    <th className="px-3 py-3">Upgrade</th>
                    <th className="px-3 py-3">Password</th>
                    <th className="px-3 py-3">Activate</th>
                  </tr>
                </thead>
                <tbody>
                  {activeCustomer ? (
                    <tr className="border-t border-slate-100">
                      <td className="px-3 py-3 text-slate-500">1</td>
                      <td className="px-3 py-3 font-semibold tracking-wide text-slate-900">{seriesToShow || "—"}</td>
                      <td className="px-3 py-3">{activeCustomer.name || "—"}</td>
                      <td className="px-3 py-3">{activeCustomer.contact_no || activeCustomer.phone || "—"}</td>
                      <td className="px-3 py-3">{activeCustomer.email || "—"}</td>
                      <td className="px-3 py-3">{activeCustomer.location || "—"}</td>
                      <td className="px-3 py-3 capitalize">{activeCustomer.ai_pack || activeCustomer.pack || "—"}</td>
                      <td className="px-3 py-3">{renderUpgrade(activeCustomer.ai_pack || activeCustomer.pack)}</td>
                      <td className="px-3 py-3">{activeCustomer.password || "—"}</td>
                      <td className="px-3 py-3">
                        <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">Active</span>
                      </td>
                    </tr>
                  ) : (
                    <tr className="border-t border-slate-100">
                      <td className="px-3 py-3 text-slate-500">1</td>
                      <td className="px-3 py-3 font-semibold tracking-wide text-slate-900">{userSeries || FIXED_SERIES_NUMBER}</td>
                      <td className="px-3 py-3">
                        <input value={draft.name} onChange={(e) => setDraft((prev) => ({ ...prev, name: e.target.value }))} className="w-36 rounded-lg border border-slate-200 px-2 py-1.5" placeholder="Name" />
                      </td>
                      <td className="px-3 py-3">
                        <input value={draft.number} inputMode="numeric" maxLength={10} onChange={(e) => setDraft((prev) => ({ ...prev, number: e.target.value.replace(/\D/g, "").slice(0, 10) }))} className="w-32 rounded-lg border border-slate-200 px-2 py-1.5" placeholder="10 digits" />
                      </td>
                      <td className="px-3 py-3">
                        <input type="email" value={draft.email} onChange={(e) => setDraft((prev) => ({ ...prev, email: e.target.value }))} className="w-44 rounded-lg border border-slate-200 px-2 py-1.5" placeholder="Email" />
                      </td>
                      <td className="px-3 py-3">
                        <input value={draft.location} onChange={(e) => setDraft((prev) => ({ ...prev, location: e.target.value }))} className="w-32 rounded-lg border border-slate-200 px-2 py-1.5" placeholder="Location" />
                      </td>
                      <td className="px-3 py-3">
                        <select value={draft.pack} onChange={(e) => setDraft((prev) => ({ ...prev, pack: e.target.value }))} className="rounded-lg border border-slate-200 bg-white px-2 py-1.5">
                          <option value="richa">Richa</option>
                          <option value="tithi">Tithi</option>
                        </select>
                      </td>
                      <td className="px-3 py-3">{renderUpgrade(draft.pack)}</td>
                      <td className="px-3 py-3">
                        <input value={draft.password} onChange={(e) => setDraft((prev) => ({ ...prev, password: e.target.value }))} className="w-32 rounded-lg border border-slate-200 px-2 py-1.5" placeholder="Password" />
                      </td>
                      <td className="px-3 py-3">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => activateDraft(draft)}
                          className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                        >
                          Activate
                        </button>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
        )}
        </div>

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 px-4">
          <form onSubmit={submitCustomer} className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Add AI Pack customer</h2>
                <p className="mt-1 text-sm text-slate-600">
                  Series number <span className="font-semibold tracking-wide text-slate-900">{selectedSeries || "—"}</span>. Password is created on the server and emailed.
                </p>
              </div>
              <button type="button" onClick={() => setShowForm(false)} className="text-slate-400 hover:text-slate-700">✕</button>
            </div>
            <div className="mt-4 space-y-3">
              <label className="block text-sm font-semibold text-slate-700">
                Business name
                <input value={form.name} onChange={(e) => updateField("name", e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" placeholder="Enter business name" />
              </label>
              <label className="block text-sm font-semibold text-slate-700">
                Contact no
                <input
                  value={form.contact_no}
                  inputMode="numeric"
                  maxLength={10}
                  onChange={(e) => updateField("contact_no", e.target.value.replace(/\D/g, "").slice(0, 10))}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  placeholder="10 digit mobile"
                />
              </label>
              <label className="block text-sm font-semibold text-slate-700">
                Location
                <input value={form.location} onChange={(e) => updateField("location", e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" placeholder="City or location" />
              </label>
              <label className="block text-sm font-semibold text-slate-700">
                Email
                <input type="email" value={form.email} onChange={(e) => updateField("email", e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" placeholder="customer@email.com" />
              </label>
              <label className="block text-sm font-semibold text-slate-700">
                Customer care head no
                <input
                  value={form.customer_care_head_no}
                  inputMode="numeric"
                  maxLength={10}
                  onChange={(e) => updateField("customer_care_head_no", e.target.value.replace(/\D/g, "").slice(0, 10))}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  placeholder="Optional"
                />
              </label>
            </div>
            <div className="mt-4 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
              {needsPayment ? (
                <>
                  <p>Extra customer #{extraNumber} after the included 10</p>
                  <p>Price {formatInr(nextBase)} + GST {formatInr(nextGst)}</p>
                  <p className="font-semibold text-slate-900">Total {formatInr(nextTotal)}</p>
                </>
              ) : (
                <p className="font-semibold text-slate-900">
                  Customer #{nextCustomerNumber} is inside the included 10. No charge.
                </p>
              )}
            </div>
            <button
              type="submit"
              disabled={saving}
              className="mt-5 w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {saving
                ? "Please wait..."
                : needsPayment
                  ? `Pay ${formatInr(nextTotal)} and create`
                  : "Create and email credentials"}
            </button>
          </form>
        </div>
      )}

      <CouponCheckoutModal
        open={couponOpen}
        originalTotal={nextTotal}
        onClose={() => setCouponOpen(false)}
        onProceed={(finalTotal, coupon) => payAndCreate(finalTotal, coupon)}
      />

      {createdCredentials && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 px-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <h2 className="text-lg font-bold text-slate-900">Credentials sent</h2>
            <p className="mt-1 text-sm text-slate-600">
              {createdCredentials.mailSent
                ? "The login email was sent to this customer."
                : "The account was created. Confirm the email was delivered."}
            </p>
            <div className="mt-4 space-y-2 rounded-xl bg-slate-50 p-4 text-sm">
              <p><span className="font-semibold">Name:</span> {createdCredentials.name}</p>
              <p><span className="font-semibold">Email:</span> {createdCredentials.email}</p>
              <p><span className="font-semibold">Password:</span> {createdCredentials.password || "Sent by email only"}</p>
            </div>
            <button type="button" onClick={() => setCreatedCredentials(null)} className="mt-5 w-full rounded-xl bg-slate-900 py-2 text-sm font-semibold text-white">
              Done
            </button>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}

const seriesListKey = () => {
  const email = String(Cookies.get("email") || "asa").trim().toLowerCase();
  return `ai_pack_series_list_${email}`;
};

const loadSeriesList = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(seriesListKey()) || "[]");
    return Array.isArray(parsed) ? parsed.filter((value) => /^\d{10}$/.test(String(value))).map(String) : [];
  } catch {
    return [];
  }
};

const nextSeriesId = (list) => {
  if (list.length === 0) return FIXED_SERIES_NUMBER;
  const used = new Set(list);
  let series = "";
  do {
    series = String(Math.floor(1000000000 + Math.random() * 9000000000));
  } while (used.has(series));
  return series;
};

const seriesIdsForQuantity = (owned, quantity) => {
  const ids = [];
  const used = new Set(owned);
  for (let index = 0; index < quantity; index += 1) {
    const series = nextSeriesId([...used]);
    used.add(series);
    ids.push(series);
  }
  return ids;
};

const FLAT_SERIES_RATE_EMAIL = "manish.soni@claritygrowthadvisory.in";
const FLAT_SERIES_RATE = 5000;

const loggedInEmail = () => {
  const raw = Cookies.get("email") || localStorage.getItem("userEmail") || "";
  try {
    return decodeURIComponent(String(raw)).trim().toLowerCase();
  } catch {
    return String(raw).trim().toLowerCase();
  }
};

const isFlatSeriesRateUser = () => loggedInEmail() === FLAT_SERIES_RATE_EMAIL;

const slabForCount = (count) => {
  if (count <= 4) return { label: "1–4", rate: 6363 };
  if (count <= 9) return { label: "5–9", rate: 5833 };
  return { label: "10+", rate: 5000 };
};

const quoteSeriesIds = (ownedCount, quantity, unitOverride) => {
  const unit = unitOverride ?? slabForCount(ownedCount + quantity).rate;
  const subtotal = unit * quantity;
  const cgst = Number((subtotal * 0.09).toFixed(2));
  const sgst = Number((subtotal * 0.09).toFixed(2));
  return {
    unit,
    subtotal,
    cgst,
    sgst,
    total: Number((subtotal + cgst + sgst).toFixed(2)),
  };
};

export function AsaSlabPurchases() {
  const [seriesList, setSeriesList] = useState(loadSeriesList);
  const [seriesInput, setSeriesInput] = useState("10");
  const [paying, setPaying] = useState(false);
  const [couponOpen, setCouponOpen] = useState(false);

  const parsedQty = Number(seriesInput);
  const seriesQty = Number.isFinite(parsedQty) ? Math.floor(parsedQty) : 0;
  const flatSeriesRate = isFlatSeriesRateUser();
  const seriesValidation =
    seriesInput.trim() === ""
      ? "Enter how many serial numbers to add."
      : !Number.isFinite(parsedQty) || seriesQty < 1
        ? "Enter at least 1 serial number."
        : "";
  const quote = seriesValidation
    ? { unit: flatSeriesRate ? FLAT_SERIES_RATE : priceForExtraCustomer(1), subtotal: 0, cgst: 0, sgst: 0, total: 0 }
    : quoteSeriesIds(seriesList.length, seriesQty, flatSeriesRate ? FLAT_SERIES_RATE : undefined);
  const upcomingIds = seriesValidation ? [] : seriesIdsForQuantity(seriesList, seriesQty);
  const purchaseCount = seriesList.length + Math.max(seriesQty, 1);
  const activeSlab = flatSeriesRate
    ? { label: "", rate: FLAT_SERIES_RATE }
    : slabForCount(purchaseCount);
  const unitRate = seriesValidation ? activeSlab.rate : quote.unit;

  const startPay = async (finalTotal, appliedCoupon) => {
    setCouponOpen(false);
    if (seriesValidation) return;
    setPaying(true);
    try {
      if (window.Cashfree && !window.cashfree) window.cashfree = window.Cashfree({ mode: "production" });
      if (!window.cashfree) throw new Error("Payment gateway is not ready. Refresh and try again.");
      const email = Cookies.get("email") || "";
      const phone = Cookies.get("contact_no") || "";
      const name = Cookies.get("name") || "Customer";
      if (!email || !phone) throw new Error("Email and phone are required on this account.");
      const token = Cookies.get("CallingAgent") || localStorage.getItem("ibcrmtoken") || "";
      const ids = seriesIdsForQuantity(seriesList, seriesQty);
      const slab = flatSeriesRate
        ? { label: "", rate: FLAT_SERIES_RATE }
        : slabForCount(seriesList.length + seriesQty);
      sessionStorage.setItem(
        PENDING_PAYMENT_KEY,
        JSON.stringify(
          appendCouponToPendingPayment(
            {
              type: "series_id",
              seriesIds: ids,
              seriesNumber: ids[0],
              quantity: seriesQty,
              slabLabel: slab.label,
              unitAmount: quote.unit,
              baseAmount: quote.subtotal,
              email,
              authToken: token,
              payableAmount: finalTotal,
            },
            appliedCoupon
          )
        )
      );
      const response = await createPaymentOrder({
        name,
        email,
        phoneNumber: phone.startsWith("+") ? phone : `+91${String(phone).replace(/\D/g, "").slice(-10)}`,
        totalPayment: finalTotal,
        orderDesc: `ASA serial number purchase x${seriesQty}`,
      });
      if (!response?.payment_id) throw new Error("Payment session was not created.");
      const result = await window.cashfree.checkout({ paymentSessionId: response.payment_id, redirectTarget: "_self" });
      if (result?.error) throw new Error(result.error?.message || "Payment failed.");
    } catch (error) {
      toast.error(error?.message || "Payment could not start.");
    } finally {
      setPaying(false);
    }
  };

  return (
    <div id="asa-slab-purchase" className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="text-lg font-bold text-slate-900">Buy Serial Number</div>
      <div className="w-full mt-4">
        <label className="block text-sm font-semibold text-slate-700 mb-1">
          Serial numbers to add. Type how many serial numbers you want (1, 2, 3...).
        </label>
        <div className="grid w-full max-w-[28rem] grid-cols-[auto_auto_minmax(0,1fr)] gap-2 sm:grid-cols-[auto_auto_minmax(9rem,1fr)_auto_auto] sm:items-center">
          <span className="self-center text-base font-semibold text-slate-900">{formatInr(unitRate)}</span>
          <span className="self-center text-slate-400">x</span>
          <input
            type="number"
            min={1}
            step={1}
            value={seriesInput}
            onChange={(e) => setSeriesInput(e.target.value)}
            className="col-span-1 w-full rounded-xl bg-white border border-slate-300 px-3 py-2 text-slate-900 shadow-sm outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            placeholder="1, 2, 3..."
          />
          <span className="self-center text-slate-400 sm:block hidden">=</span>
          <span className="self-center text-base font-semibold text-slate-900">
            {seriesValidation ? "-" : formatInr(quote.subtotal)}
          </span>
        </div>
        <div className="mt-2 text-xs text-slate-500">
          {flatSeriesRate
            ? "₹5,000 + GST"
            : seriesValidation
              ? "Price follows the series slab: 1–4 at ₹6,363, 5–9 at ₹5,833, 10+ at ₹5,000, before GST."
              : `This purchase is in the ${activeSlab.label} slab at ${formatInr(unitRate)} each, before GST. Slabs: 1–4 at ₹6,363, 5–9 at ₹5,833, 10+ at ₹5,000.`}
        </div>
        {!seriesValidation && upcomingIds.length > 0 ? (
          <div className="mt-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800">
            Next serial number{upcomingIds.length > 1 ? "s" : ""}: {upcomingIds.join(", ")}
          </div>
        ) : null}
      </div>
      <div className="mt-5 max-w-2xl">
        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 bg-slate-50 px-5 py-4">
            <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Payment Details</div>
            <div className="mt-1 text-lg font-bold text-slate-900">
              {seriesValidation ? "Your amount summary will appear here" : `Amount summary for ${seriesQty} serial number${seriesQty === 1 ? "" : "s"}`}
            </div>
          </div>
          <div className="space-y-4 px-5 py-5">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="text-sm font-semibold text-slate-900">Serial Number Charges</div>
                  <div className="mt-1 text-sm text-slate-600">
                    {seriesValidation ? "Enter a quantity to see the bill." : `${seriesQty} serial number${seriesQty === 1 ? "" : "s"}`}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs uppercase tracking-wide text-slate-500">Amount</div>
                  <div className="mt-1 text-base font-semibold text-slate-900">
                    {seriesValidation ? "-" : formatInr(quote.subtotal)}
                  </div>
                </div>
              </div>
            </div>
            <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between text-sm text-slate-600">
                <span>Subtotal</span>
                <span className="font-semibold text-slate-900">{seriesValidation ? "-" : formatInr(quote.subtotal)}</span>
              </div>
              <div className="mt-3 flex items-center justify-between text-sm text-slate-600">
                <span>CGST (9%)</span>
                <span className="font-semibold text-slate-900">{seriesValidation ? "-" : formatInr(quote.cgst)}</span>
              </div>
              <div className="mt-3 flex items-center justify-between text-sm text-slate-600">
                <span>SGST (9%)</span>
                <span className="font-semibold text-slate-900">{seriesValidation ? "-" : formatInr(quote.sgst)}</span>
              </div>
              <div className="mt-4 border-t border-slate-200 pt-4">
                <div className="flex items-center justify-between">
                  <span className="text-base font-semibold text-slate-900">Total Payable</span>
                  <span className="text-2xl font-extrabold text-slate-900">
                    {seriesValidation ? "-" : formatInr(quote.total)}
                  </span>
                </div>
              </div>
            </div>
            {seriesValidation ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700">
                {seriesValidation}
              </div>
            ) : null}
            <button
              type="button"
              onClick={() => setCouponOpen(true)}
              disabled={Boolean(seriesValidation) || paying}
              className={`w-full rounded-2xl px-6 py-3 font-semibold transition ${
                seriesValidation || paying
                  ? "bg-slate-200 text-slate-500 cursor-not-allowed"
                  : "bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm"
              }`}
            >
              {paying ? "Processing..." : "Purchase Now"}
            </button>
          </div>
        </div>
      </div>
      {seriesList.length > 0 ? (
        <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm">
          <p className="font-semibold text-slate-800">Purchased serial numbers</p>
          <ul className="mt-2 space-y-1">
            {seriesList.map((series, index) => (
              <li key={series}>#{index + 1} — {series}</li>
            ))}
          </ul>
        </div>
      ) : null}
      <CouponCheckoutModal
        open={couponOpen}
        originalTotal={quote.total}
        onClose={() => setCouponOpen(false)}
        onProceed={(finalTotal, applied) => startPay(finalTotal, applied)}
      />
    </div>
  );
}
