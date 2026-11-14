import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Cookies from "js-cookie";
import { toast } from "react-hot-toast";
import { getAllTwillioUsers, getUserProfile } from "../../hooks/useAuth";
import { isAdminRole } from "../../utils/authRoles";
import { createVoiceAgentOrder, listVoiceAgentOrders } from "../../api/voiceAgentOrdersApi";

const PER_PAGE = 50;

function money(amount, currency = "INR") {
  const n = Number(amount);
  if (!Number.isFinite(n)) return "-";
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: currency || "INR",
      maximumFractionDigits: 2,
    }).format(n);
  } catch {
    return `${currency || "INR"} ${n}`;
  }
}

function formatDate(value) {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function normalizeUsers(res) {
  if (Array.isArray(res)) return res;
  if (Array.isArray(res?.data)) return res.data;
  if (Array.isArray(res?.data?.data)) return res.data.data;
  return [];
}

function resolveProfileUserId(profile) {
  return (
    profile?.id ||
    profile?.user_id ||
    profile?.twilio_create_id ||
    profile?.data?.id ||
    profile?.data?.user_id ||
    ""
  );
}

const emptyForm = {
  product_name: "",
  product_price: "",
  quantity: "1",
  customer_name: "",
  customer_phone: "",
  notes: "",
  agent_keyword: "demo-product-store",
};

export default function ProductOrdersPage() {
  const isAdmin = isAdminRole();
  const [ownUserId, setOwnUserId] = useState("");
  const [selectedUserId, setSelectedUserId] = useState("");
  const [users, setUsers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const activeUserId = isAdmin ? selectedUserId || ownUserId : ownUserId;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const profileRes = await getUserProfile();
        const profile = profileRes?.data || profileRes || {};
        const id = String(resolveProfileUserId(profile) || "").trim();
        if (cancelled) return;
        if (id) {
          setOwnUserId(id);
          setSelectedUserId(id);
        } else {
          setLoading(false);
          setError("Could not resolve your user id.");
        }
      } catch (err) {
        if (!cancelled) {
          setLoading(false);
          setError(err?.message || "Failed to load profile");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await getAllTwillioUsers();
        if (!cancelled) setUsers(normalizeUsers(res));
      } catch {
        if (!cancelled) setUsers([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isAdmin]);

  const loadOrders = useCallback(async () => {
    if (!activeUserId) return;
    setLoading(true);
    setError("");
    try {
      const res = await listVoiceAgentOrders({
        userId: activeUserId,
        perPage: PER_PAGE,
        page,
      });
      setOrders(Array.isArray(res?.data) ? res.data : []);
      setMeta(res?.meta || null);
    } catch (err) {
      const status = err?.response?.status;
      const message =
        err?.response?.data?.message ||
        (status === 403
          ? "You can only view your own orders."
          : err?.message || "Failed to load orders");
      setError(message);
      setOrders([]);
      setMeta(null);
    } finally {
      setLoading(false);
    }
  }, [activeUserId, page]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    if (!activeUserId) return undefined;
    const timer = setInterval(loadOrders, 30000);
    return () => clearInterval(timer);
  }, [activeUserId, loadOrders]);

  const userOptions = useMemo(() => {
    return users
      .map((u) => {
        const id = u?.id ?? u?.user_id;
        if (id == null || id === "") return null;
        const name = u?.name || u?.email || "User";
        return { id: String(id), label: `${name} (#${id})` };
      })
      .filter(Boolean);
  }, [users]);

  const lastPage = Number(meta?.last_page || 1);
  const total = meta?.total ?? orders.length;

  const submitTestOrder = async (e) => {
    e.preventDefault();
    if (!String(form.product_name || "").trim()) {
      toast.error("Product name is required");
      return;
    }
    if (!activeUserId) {
      toast.error("User is not resolved yet");
      return;
    }
    setSaving(true);
    try {
      const price = Number(form.product_price);
      await createVoiceAgentOrder({
        user_id: Number(activeUserId),
        agent_keyword: form.agent_keyword.trim() || "demo-product-store",
        two_way_log_id: null,
        product_name: form.product_name.trim(),
        product_price: Number.isFinite(price) ? price : 0,
        quantity: Number(form.quantity) || 1,
        customer_name: form.customer_name.trim(),
        customer_phone: form.customer_phone.trim(),
        notes: form.notes.trim(),
      });
      toast.success("Order saved");
      setModalOpen(false);
      setForm(emptyForm);
      setPage(1);
      await loadOrders();
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Could not save the order");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4 sm:p-6">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Product orders</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            Orders captured when a caller confirms a product on a two-way agent. Product agents need a Products &amp; Pricing section in agent knowledge. Demo keyword: demo-product-store.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white"
        >
          Add test order
        </button>
      </div>

      {isAdmin && (
        <label className="mb-4 block max-w-md text-sm font-medium text-slate-700">
          Account
          <select
            className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
            value={selectedUserId}
            onChange={(e) => {
              setPage(1);
              setSelectedUserId(e.target.value);
            }}
          >
            {!userOptions.some((u) => u.id === String(selectedUserId)) && selectedUserId ? (
              <option value={selectedUserId}>Current user (#{selectedUserId})</option>
            ) : null}
            {userOptions.map((u) => (
              <option key={u.id} value={u.id}>
                {u.label}
              </option>
            ))}
          </select>
        </label>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 text-sm text-slate-500">
          <span>{loading ? "Loading orders…" : `${total} order${total === 1 ? "" : "s"}`}</span>
          <button type="button" onClick={loadOrders} className="font-medium text-indigo-600">
            Refresh
          </button>
        </div>

        {error ? (
          <p className="px-4 py-8 text-sm text-red-600">{error}</p>
        ) : !loading && orders.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-slate-500">
            Orders appear when callers confirm products on product agents
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  {["Date", "Product", "Qty", "Unit price", "Total", "Customer", "Agent", "Status", "Source", "Call"].map((h) => (
                    <th key={h} className="whitespace-nowrap px-3 py-3 font-medium">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((row) => (
                  <tr key={row.id}>
                    <td className="whitespace-nowrap px-3 py-3 text-slate-600">{formatDate(row.created_at)}</td>
                    <td className="px-3 py-3 font-medium text-slate-900">{row.product_name}</td>
                    <td className="px-3 py-3">{row.quantity}</td>
                    <td className="whitespace-nowrap px-3 py-3">{money(row.product_price, row.currency)}</td>
                    <td className="whitespace-nowrap px-3 py-3">{money(row.total_amount, row.currency)}</td>
                    <td className="px-3 py-3">
                      <div className="text-slate-800">{row.customer_name || "-"}</div>
                      <div className="text-xs text-slate-500">{row.customer_phone || ""}</div>
                    </td>
                    <td className="px-3 py-3">
                      <div>{row.agent_name || row.agent_keyword || "-"}</div>
                      {row.agent_keyword ? <div className="text-xs text-slate-500">{row.agent_keyword}</div> : null}
                    </td>
                    <td className="px-3 py-3">
                      <span className="rounded-full bg-amber-50 px-2 py-1 text-xs font-semibold capitalize text-amber-800">
                        {row.status || "pending"}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700">
                        {row.source || "-"}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      {row.two_way_log_id ? (
                        <Link className="font-medium text-indigo-600" to={`/call-logs?log=${row.two_way_log_id}`}>
                          #{row.two_way_log_id}
                        </Link>
                      ) : (
                        "-"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {lastPage > 1 && (
          <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-4 py-3 text-sm">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded border px-3 py-1 disabled:opacity-40"
            >
              Previous
            </button>
            <span className="text-slate-500">
              {page} / {lastPage}
            </span>
            <button
              type="button"
              disabled={page >= lastPage}
              onClick={() => setPage((p) => p + 1)}
              className="rounded border px-3 py-1 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form onSubmit={submitTestOrder} className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-xl">
            <h2 className="text-lg font-bold text-slate-900">Add test order</h2>
            <p className="mt-1 text-xs text-slate-500">
              Saved for user #{activeUserId || "…"} with {Cookies.get("role") || "your"} session.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="text-sm sm:col-span-2">
                Product name
                <input
                  required
                  className="mt-1 w-full rounded border px-3 py-2"
                  value={form.product_name}
                  onChange={(e) => setForm({ ...form, product_name: e.target.value })}
                />
              </label>
              <label className="text-sm">
                Unit price
                <input
                  type="number"
                  min="0"
                  className="mt-1 w-full rounded border px-3 py-2"
                  value={form.product_price}
                  onChange={(e) => setForm({ ...form, product_price: e.target.value })}
                />
              </label>
              <label className="text-sm">
                Quantity
                <input
                  type="number"
                  min="1"
                  className="mt-1 w-full rounded border px-3 py-2"
                  value={form.quantity}
                  onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                />
              </label>
              <label className="text-sm">
                Customer name
                <input
                  className="mt-1 w-full rounded border px-3 py-2"
                  value={form.customer_name}
                  onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
                />
              </label>
              <label className="text-sm">
                Customer phone
                <input
                  className="mt-1 w-full rounded border px-3 py-2"
                  value={form.customer_phone}
                  onChange={(e) => setForm({ ...form, customer_phone: e.target.value })}
                />
              </label>
              <label className="text-sm sm:col-span-2">
                Agent keyword
                <input
                  className="mt-1 w-full rounded border px-3 py-2"
                  value={form.agent_keyword}
                  onChange={(e) => setForm({ ...form, agent_keyword: e.target.value })}
                />
              </label>
              <label className="text-sm sm:col-span-2">
                Notes
                <input
                  className="mt-1 w-full rounded border px-3 py-2"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                />
              </label>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg bg-slate-100 px-4 py-2 text-sm">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
                {saving ? "Saving…" : "Save order"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
