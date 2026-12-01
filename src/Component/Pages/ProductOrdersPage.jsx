import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Cookies from "js-cookie";
import { toast } from "react-hot-toast";
import {
  Phone,
  MapPin,
  ShoppingCart,
  Package,
  RefreshCw,
  Search,
  Plus,
  AudioLines,
} from "lucide-react";
import { getAllTwillioUsers, getUserProfile } from "../../hooks/useAuth";
import { PARAG_ADMIN_EMAIL } from "../../utils/authRoles";
import { createVoiceAgentOrder, listVoiceAgentOrders } from "../../api/voiceAgentOrdersApi";
import {
  listProductsByAgentId,
  listVoiceAgentProducts,
  normalizeAgentProduct,
} from "../../api/voiceAgentProductsApi";
import { fetchVoiceAgents } from "../../api/salespersonAgentsApi";

const PER_PAGE = 50;

function money(amount, currency = "INR") {
  const n = Number(amount);
  if (!Number.isFinite(n)) return "₹0.00";
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: currency || "INR",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(n);
  } catch {
    return `₹${n.toFixed(2)}`;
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

function orderNumber(row) {
  return row?.order_number || row?.order_no || row?.code || `ORD-${row?.id ?? ""}`;
}

function orderItems(row) {
  const list = row?.items || row?.products || row?.line_items || row?.order_items;
  if (Array.isArray(list) && list.length) {
    return list.map((item, index) => {
      const qty = Number(item.quantity ?? item.qty ?? 1) || 1;
      const price = Number(item.product_price ?? item.price ?? item.unit_price ?? 0) || 0;
      const total = Number(item.total_amount ?? item.total ?? qty * price) || qty * price;
      return {
        id: item.id || `${row.id}-item-${index}`,
        name: item.product_name || item.name || item.title || "Item",
        quantity: qty,
        price,
        total,
      };
    });
  }

  const qty = Number(row?.quantity ?? 1) || 1;
  const price = Number(row?.product_price ?? 0) || 0;
  const total = Number(row?.total_amount ?? qty * price) || qty * price;
  return [
    {
      id: `${row?.id || "row"}-main`,
      name: row?.product_name || "Product",
      quantity: qty,
      price,
      total,
    },
  ];
}

function orderFinancials(row, items) {
  const subtotal =
    Number(row?.subtotal) ||
    items.reduce((sum, item) => sum + (Number(item.total) || 0), 0);
  const discount = Number(row?.discount_amount ?? row?.discount ?? 0) || 0;
  const discountCode = row?.discount_code || row?.coupon_code || "";
  const shipping = Number(row?.shipping_amount ?? row?.shipping ?? 0) || 0;
  const total =
    Number(row?.total_amount ?? row?.grand_total) ||
    Math.max(0, subtotal - discount + shipping);
  return { subtotal, discount, discountCode, shipping, total };
}

function normalizeTranscript(row) {
  const raw =
    row?.transcript ||
    row?.call_summary ||
    row?.conversation ||
    row?.messages ||
    row?.ai_transcript ||
    [];

  if (Array.isArray(raw)) {
    return raw
      .map((entry, index) => {
        if (typeof entry === "string") {
          return { id: `t-${index}`, role: index % 2 === 0 ? "customer" : "agent", text: entry };
        }
        const roleRaw = String(entry.role || entry.speaker || entry.from || "").toLowerCase();
        const role =
          roleRaw.includes("agent") || roleRaw.includes("ai") || roleRaw.includes("assistant")
            ? "agent"
            : "customer";
        return {
          id: entry.id || `t-${index}`,
          role,
          text: entry.text || entry.message || entry.content || "",
        };
      })
      .filter((entry) => entry.text);
  }

  if (typeof raw === "string" && raw.trim()) {
    return raw
      .split(/\n+/)
      .map((line, index) => {
        const trimmed = line.trim();
        if (!trimmed) return null;
        const agentMatch = trimmed.match(/^(ai\s*agent|agent|assistant)\s*:\s*(.*)$/i);
        const customerMatch = trimmed.match(/^(customer|user|caller)\s*:\s*(.*)$/i);
        if (agentMatch) return { id: `t-${index}`, role: "agent", text: agentMatch[2] };
        if (customerMatch) return { id: `t-${index}`, role: "customer", text: customerMatch[2] };
        return {
          id: `t-${index}`,
          role: index % 2 === 0 ? "customer" : "agent",
          text: trimmed,
        };
      })
      .filter(Boolean);
  }

  if (row?.notes) {
    return [{ id: "notes", role: "customer", text: String(row.notes) }];
  }

  return [];
}

function statusLabel(status) {
  const value = String(status || "pending").toLowerCase();
  if (value.includes("confirm") || value.includes("complete") || value.includes("paid") || value === "done") {
    return "Order confirmed";
  }
  if (value.includes("cancel") || value.includes("fail") || value.includes("reject")) {
    return "Order cancelled";
  }
  if (value.includes("pending")) return "Pending";
  return status || "Pending";
}

function statusBadgeClass(status) {
  const label = statusLabel(status).toLowerCase();
  if (label.includes("confirm") || label.includes("complete") || label.includes("paid")) {
    return "bg-emerald-100 text-emerald-700";
  }
  if (label.includes("cancel") || label.includes("fail")) {
    return "bg-rose-100 text-rose-700";
  }
  return "bg-amber-100 text-amber-800";
}

const emptyOrderForm = {
  product_name: "",
  product_price: "",
  quantity: "1",
  customer_name: "",
  customer_phone: "",
  notes: "",
  agent_keyword: "demo-product-store",
};

export default function ProductOrdersPage() {
  const loginEmail = String(Cookies.get("email") || "").trim().toLowerCase();
  const canSelectAccount = loginEmail === PARAG_ADMIN_EMAIL;

  const [ownUserId, setOwnUserId] = useState("");
  const [selectedUserId, setSelectedUserId] = useState("");
  const [users, setUsers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [selectedOrderId, setSelectedOrderId] = useState(null);

  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(false);
  const [productsError, setProductsError] = useState("");
  const [productsMeta, setProductsMeta] = useState(null);
  const [agents, setAgents] = useState([]);
  const [selectedAgentId, setSelectedAgentId] = useState("");
  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [orderForm, setOrderForm] = useState(emptyOrderForm);
  const [saving, setSaving] = useState(false);

  const activeUserId = canSelectAccount ? selectedUserId || ownUserId : ownUserId;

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
    if (!canSelectAccount) return;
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
  }, [canSelectAccount]);

  useEffect(() => {
    if (!activeUserId) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetchVoiceAgents({ user_id: activeUserId });
        const rows = Array.isArray(res?.data) ? res.data : [];
        const options = rows
          .filter((agent) => {
            const ownerId = agent?.user_id ?? agent?.userId ?? agent?.owner_id;
            if (ownerId == null || ownerId === "") return true;
            return String(ownerId) === String(activeUserId);
          })
          .map((agent) => {
            const id = agent?.id ?? agent?.voice_perplexity_agent_id;
            if (id == null || id === "") return null;
            return {
              id: String(id),
              label: `${agent?.name || agent?.agent_name || "Agent"} (#${id})`,
              keyword: agent?.keyword || agent?.agent_keyword || "",
            };
          })
          .filter(Boolean);
        if (cancelled) return;
        setAgents(options);
        setSelectedAgentId((current) => {
          if (current && options.some((item) => item.id === String(current))) return current;
          return "";
        });
      } catch {
        if (!cancelled) {
          setAgents([]);
          setSelectedAgentId("");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeUserId]);

  const loadProducts = useCallback(async () => {
    if (!activeUserId) return;
    setProductsLoading(true);
    setProductsError("");
    try {
      let result;
      if (selectedAgentId) {
        result = await listProductsByAgentId(selectedAgentId);
      } else {
        result = await listVoiceAgentProducts({ userId: activeUserId });
      }
      const normalized = (result?.products || [])
        .map(normalizeAgentProduct)
        .filter(Boolean)
        .filter((item) => item.is_active !== false)
        .sort((a, b) => Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0));
      setProducts(normalized);
      setProductsMeta({
        currency: result?.currency || "INR",
        agent_name: result?.agent_name || "",
        agent_keyword: result?.agent_keyword || "",
        products_count: result?.products_count ?? normalized.length,
      });
    } catch (err) {
      const status = err?.response?.status;
      setProducts([]);
      setProductsMeta(null);
      setProductsError(
        err?.response?.data?.message ||
          (status === 403
            ? "You can only view products for your own agents."
            : err?.message || "Failed to load products")
      );
    } finally {
      setProductsLoading(false);
    }
  }, [activeUserId, selectedAgentId]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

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
      const rows = Array.isArray(res?.data) ? res.data : [];
      setOrders(rows);
      setMeta(res?.meta || null);
      setSelectedOrderId((current) => {
        if (current && rows.some((row) => String(row.id) === String(current))) return current;
        return rows[0]?.id ?? null;
      });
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
      setSelectedOrderId(null);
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

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((row) => {
      const status = String(row.status || "pending").toLowerCase();
      if (statusFilter === "confirmed" && !(status.includes("confirm") || status.includes("complete") || status.includes("paid") || status === "done")) {
        return false;
      }
      if (statusFilter === "pending" && !status.includes("pending")) return false;
      if (statusFilter === "cancelled" && !(status.includes("cancel") || status.includes("fail") || status.includes("reject"))) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        orderNumber(row),
        row.product_name,
        row.customer_name,
        row.customer_phone,
        row.location,
        row.current_location,
        row.agent_name,
        row.agent_keyword,
        row.status,
        row.source,
        row.notes,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [orders, search, statusFilter]);

  const selectedOrder = useMemo(() => {
    if (!filteredOrders.length) return null;
    return (
      filteredOrders.find((row) => String(row.id) === String(selectedOrderId)) ||
      filteredOrders[0]
    );
  }, [filteredOrders, selectedOrderId]);

  const selectedItems = useMemo(
    () => (selectedOrder ? orderItems(selectedOrder) : []),
    [selectedOrder]
  );
  const selectedFinancials = useMemo(
    () => (selectedOrder ? orderFinancials(selectedOrder, selectedItems) : null),
    [selectedOrder, selectedItems]
  );
  const selectedTranscript = useMemo(
    () => (selectedOrder ? normalizeTranscript(selectedOrder) : []),
    [selectedOrder]
  );

  const lastPage = Number(meta?.last_page || 1);

  const submitTestOrder = async (event) => {
    event.preventDefault();
    if (!String(orderForm.product_name || "").trim()) {
      toast.error("Product name is required");
      return;
    }
    if (!activeUserId) {
      toast.error("User is not resolved yet");
      return;
    }
    setSaving(true);
    try {
      const price = Number(orderForm.product_price);
      await createVoiceAgentOrder({
        user_id: Number(activeUserId),
        agent_keyword: orderForm.agent_keyword.trim() || "demo-product-store",
        two_way_log_id: null,
        product_name: orderForm.product_name.trim(),
        product_price: Number.isFinite(price) ? price : 0,
        quantity: Number(orderForm.quantity) || 1,
        customer_name: orderForm.customer_name.trim(),
        customer_phone: orderForm.customer_phone.trim(),
        notes: orderForm.notes.trim(),
      });
      toast.success("Order saved");
      setOrderModalOpen(false);
      setOrderForm(emptyOrderForm);
      setPage(1);
      await loadOrders();
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Could not save the order");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-full bg-[#f5f6fb] p-4 sm:p-6">
      <div className="mx-auto max-w-[1400px]">
        <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-slate-600">
            Orders captured when a caller confirms a product on a two-way agent. Product agents need a
            Products &amp; Pricing section in agent knowledge. Demo keyword:{" "}
            <span className="font-semibold text-indigo-700">demo-product-store</span>.
          </p>
          <button
            type="button"
            onClick={() => setOrderModalOpen(true)}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#6d5efc] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#5b4cf0]"
          >
            <Plus className="h-4 w-4" />
            Add test order
          </button>
        </div>

        <div className="grid gap-4 xl:grid-cols-[360px_minmax(0,1fr)]">
          {/* Products & Pricing */}
          <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-4">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <Package className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-base font-bold text-slate-900">Products &amp; Pricing</h2>
                  <p className="text-[11px] text-slate-500">
                    {productsMeta?.products_count != null
                      ? `${productsMeta.products_count} product${productsMeta.products_count === 1 ? "" : "s"}`
                      : "From voice agent catalog"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={loadProducts}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${productsLoading ? "animate-spin" : ""}`} />
                Refresh
              </button>
            </div>

            <div className="border-b border-slate-100 px-4 py-3">
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                Agent
                <select
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-800"
                  value={selectedAgentId}
                  onChange={(e) => setSelectedAgentId(e.target.value)}
                >
                  <option value="">All agents (by user)</option>
                  {agents.map((agent) => (
                    <option key={agent.id} value={agent.id}>
                      {agent.label}
                      {agent.keyword ? ` · ${agent.keyword}` : ""}
                    </option>
                  ))}
                </select>
              </label>
              {selectedAgentId && (productsMeta?.agent_name || productsMeta?.agent_keyword) ? (
                <p className="mt-2 text-xs text-slate-500">
                  {productsMeta?.agent_name || "Agent"}
                  {productsMeta?.agent_keyword ? ` · ${productsMeta.agent_keyword}` : ""}
                </p>
              ) : null}
            </div>

            <div className="space-y-3 p-4">
              {productsError ? (
                <p className="rounded-xl border border-rose-100 bg-rose-50 px-4 py-6 text-center text-sm text-rose-700">
                  {productsError}
                </p>
              ) : productsLoading ? (
                <p className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500">
                  Loading products…
                </p>
              ) : products.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500">
                  No products found for this account/agent.
                </p>
              ) : (
                products.map((product) => (
                  <div
                    key={`${product.voice_perplexity_agent_id || "a"}-${product.id}`}
                    className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm"
                  >
                    {product.image ? (
                      <img
                        src={product.image}
                        alt={product.name}
                        className="h-14 w-14 rounded-xl object-cover"
                      />
                    ) : (
                      <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-slate-100 text-slate-400">
                        <Package className="h-5 w-5" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-900">{product.name}</p>
                      <p className="mt-0.5 text-sm font-bold text-slate-800">
                        {money(product.price, product.currency || productsMeta?.currency)}
                      </p>
                      <span className="mt-1 inline-flex rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                        In Stock: {product.stock}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Orders + transcript */}
          <section className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex flex-col gap-3 border-b border-slate-100 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                    <ShoppingCart className="h-4 w-4" />
                  </span>
                  <h2 className="text-base font-bold text-slate-900">Product orders</h2>
                </div>
                <button
                  type="button"
                  onClick={loadOrders}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
                  Refresh
                </button>
              </div>

              <div className="grid gap-3 border-b border-slate-100 px-4 py-3 lg:grid-cols-[1fr_1fr_1.2fr]">
                {canSelectAccount ? (
                  <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Account
                    <select
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-800"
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
                ) : (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Account</p>
                    <p className="mt-1 text-sm font-semibold text-slate-800">
                      Current user {ownUserId ? `(#${ownUserId})` : ""}
                    </p>
                  </div>
                )}

                <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Order status
                  <select
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-800"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                  >
                    <option value="all">All Orders</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="pending">Pending</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </label>

                <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Search
                  <div className="relative mt-1">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="search"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search orders..."
                      className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-800 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                    />
                  </div>
                </label>
              </div>

              <div className="space-y-4 p-4">
                {error ? (
                  <p className="rounded-xl border border-rose-100 bg-rose-50 px-4 py-6 text-sm text-rose-700">
                    {error}
                  </p>
                ) : loading && !filteredOrders.length ? (
                  <p className="px-2 py-10 text-center text-sm text-slate-500">Loading orders…</p>
                ) : !filteredOrders.length ? (
                  <p className="px-2 py-10 text-center text-sm text-slate-500">
                    Orders appear when callers confirm products on product agents.
                  </p>
                ) : (
                  filteredOrders.map((row) => {
                    const items = orderItems(row);
                    const financials = orderFinancials(row, items);
                    const active = String(selectedOrder?.id) === String(row.id);
                    const customerName = row.customer_name || "Customer";
                    const location =
                      row.current_location || row.location || row.customer_location || "";
                    return (
                      <button
                        key={row.id}
                        type="button"
                        onClick={() => setSelectedOrderId(row.id)}
                        className={`w-full rounded-2xl border p-4 text-left shadow-sm transition ${
                          active
                            ? "border-indigo-200 bg-indigo-50/30 ring-1 ring-indigo-100"
                            : "border-slate-200 bg-white hover:border-slate-300"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base font-bold text-slate-900">
                              Order #{orderNumber(row)}
                            </h3>
                            <span
                              className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusBadgeClass(
                                row.status
                              )}`}
                            >
                              {statusLabel(row.status)}
                            </span>
                          </div>
                          <p className="text-xs font-medium text-slate-500">
                            {formatDate(row.created_at || row.date_time || row.visited_at)}
                          </p>
                        </div>

                        <div className="mt-4 grid gap-4 lg:grid-cols-[240px_minmax(0,1fr)]">
                          <div>
                            <div className="flex items-center gap-3">
                              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-700">
                                {String(customerName).charAt(0).toUpperCase()}
                              </div>
                              <div>
                                <p className="font-semibold text-slate-900">{customerName}</p>
                                {row.client_name ? (
                                  <p className="text-xs text-slate-500">{row.client_name}</p>
                                ) : null}
                              </div>
                            </div>
                            <div className="mt-3 space-y-1.5 text-sm text-slate-600">
                              <p className="flex items-center gap-2">
                                <Phone className="h-3.5 w-3.5 text-slate-400" />
                                {row.customer_phone || "-"}
                              </p>
                              <p className="flex items-center gap-2">
                                <MapPin className="h-3.5 w-3.5 text-slate-400" />
                                {location || "-"}
                              </p>
                            </div>
                            <div className="mt-3">
                              <span className="inline-flex rounded-full bg-violet-50 px-2.5 py-1 text-[11px] font-semibold text-violet-700">
                                Source: {row.source || "Two-Way AI Call"}
                              </span>
                            </div>
                            {row.two_way_log_id ? (
                              <Link
                                to={`/call-logs?log=${row.two_way_log_id}`}
                                onClick={(e) => e.stopPropagation()}
                                className="mt-3 inline-block text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                              >
                                Call log #{row.two_way_log_id}
                              </Link>
                            ) : null}
                          </div>

                          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                            <table className="min-w-full text-sm">
                              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                                <tr>
                                  <th className="px-3 py-2 text-left font-semibold">Item</th>
                                  <th className="px-3 py-2 text-center font-semibold">Qty</th>
                                  <th className="px-3 py-2 text-right font-semibold">Price</th>
                                  <th className="px-3 py-2 text-right font-semibold">Total</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {items.map((item) => (
                                  <tr key={item.id}>
                                    <td className="px-3 py-2 font-medium text-slate-800">{item.name}</td>
                                    <td className="px-3 py-2 text-center text-slate-600">{item.quantity}</td>
                                    <td className="px-3 py-2 text-right text-slate-600">
                                      {money(item.price, row.currency)}
                                    </td>
                                    <td className="px-3 py-2 text-right font-semibold text-slate-800">
                                      {money(item.total, row.currency)}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                            <div className="space-y-1 border-t border-slate-100 px-3 py-3 text-sm">
                              <div className="flex justify-between text-slate-600">
                                <span>Subtotal</span>
                                <span>{money(financials.subtotal, row.currency)}</span>
                              </div>
                              <div className="flex justify-between text-slate-600">
                                <span>
                                  Discount
                                  {financials.discountCode ? ` (${financials.discountCode})` : ""}
                                </span>
                                <span>
                                  {financials.discount
                                    ? `-${money(financials.discount, row.currency)}`
                                    : money(0, row.currency)}
                                </span>
                              </div>
                              <div className="flex justify-between text-slate-600">
                                <span>Shipping</span>
                                <span>{money(financials.shipping, row.currency)}</span>
                              </div>
                              <div className="mt-2 flex items-center justify-between rounded-lg bg-[#6d5efc] px-3 py-2 font-bold text-white">
                                <span>Total</span>
                                <span>{money(financials.total, row.currency)}</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              {lastPage > 1 ? (
                <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-4 py-3 text-sm">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold disabled:opacity-40"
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
                    className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              ) : null}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-4">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <AudioLines className="h-4 w-4" />
                </span>
                <h2 className="text-base font-bold text-slate-900">AI call summary (Transcript)</h2>
              </div>

              <div className="space-y-3 p-4">
                {!selectedOrder ? (
                  <p className="py-8 text-center text-sm text-slate-500">
                    Select an order to view the call transcript.
                  </p>
                ) : selectedTranscript.length === 0 ? (
                  <p className="py-8 text-center text-sm text-slate-500">
                    No transcript available for this order yet.
                  </p>
                ) : (
                  selectedTranscript.map((entry) => (
                    <div
                      key={entry.id}
                      className={`max-w-[92%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                        entry.role === "agent"
                          ? "ml-auto bg-indigo-50 text-indigo-900"
                          : "bg-slate-100 text-slate-800"
                      }`}
                    >
                      <p className="mb-1 text-[11px] font-bold uppercase tracking-wide opacity-70">
                        {entry.role === "agent" ? "AI Agent" : "Customer"}
                      </p>
                      <p>{entry.text}</p>
                    </div>
                  ))
                )}
              </div>

              {selectedOrder ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-b-2xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-white">
                  <span>
                    {statusLabel(selectedOrder.status)} | Order #{orderNumber(selectedOrder)} created
                    from customer call
                  </span>
                  <span className="text-xs font-medium text-emerald-50">
                    {formatDate(selectedOrder.created_at || selectedOrder.date_time)}
                  </span>
                </div>
              ) : null}
            </div>
          </section>
        </div>
      </div>

      {orderModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={submitTestOrder}
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Add test order</h3>
                <p className="mt-1 text-xs text-slate-500">
                  Saved for user #{activeUserId || "…"} with {Cookies.get("role") || "your"} session.
                </p>
              </div>
              <button type="button" onClick={() => setOrderModalOpen(false)} className="text-slate-400">
                ✕
              </button>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-semibold text-slate-700 sm:col-span-2">
                Product name
                <input
                  required
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-normal"
                  value={orderForm.product_name}
                  onChange={(e) => setOrderForm({ ...orderForm, product_name: e.target.value })}
                />
              </label>
              <label className="text-sm font-semibold text-slate-700">
                Unit price
                <input
                  type="number"
                  min="0"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-normal"
                  value={orderForm.product_price}
                  onChange={(e) => setOrderForm({ ...orderForm, product_price: e.target.value })}
                />
              </label>
              <label className="text-sm font-semibold text-slate-700">
                Quantity
                <input
                  type="number"
                  min="1"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-normal"
                  value={orderForm.quantity}
                  onChange={(e) => setOrderForm({ ...orderForm, quantity: e.target.value })}
                />
              </label>
              <label className="text-sm font-semibold text-slate-700">
                Customer name
                <input
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-normal"
                  value={orderForm.customer_name}
                  onChange={(e) => setOrderForm({ ...orderForm, customer_name: e.target.value })}
                />
              </label>
              <label className="text-sm font-semibold text-slate-700">
                Customer phone
                <input
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-normal"
                  value={orderForm.customer_phone}
                  onChange={(e) => setOrderForm({ ...orderForm, customer_phone: e.target.value })}
                />
              </label>
              <label className="text-sm font-semibold text-slate-700 sm:col-span-2">
                Agent keyword
                <input
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-normal"
                  value={orderForm.agent_keyword}
                  onChange={(e) => setOrderForm({ ...orderForm, agent_keyword: e.target.value })}
                />
              </label>
              <label className="text-sm font-semibold text-slate-700 sm:col-span-2">
                Notes
                <input
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-normal"
                  value={orderForm.notes}
                  onChange={(e) => setOrderForm({ ...orderForm, notes: e.target.value })}
                />
              </label>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setOrderModalOpen(false)}
                className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-[#6d5efc] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                {saving ? "Saving…" : "Save order"}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
