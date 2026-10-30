import React, { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "react-hot-toast";
import { getAllUsers } from "../../../hooks/useAuth";
import {
  calculateValueAddGst,
  createValueAddService,
} from "../../../api/valueAddServicesApi";

function formatINR(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(amount) || 0);
}

function useClickOutside(ref, handler) {
  useEffect(() => {
    const onClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) handler();
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [ref, handler]);
}

function UserDropdown({ users, loading, selectedId, selectedLabel, onSelect, onClear }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const ref = useRef(null);
  useClickOutside(ref, () => setOpen(false));

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        String(u.label || "").toLowerCase().includes(q) ||
        String(u.subLabel || "").toLowerCase().includes(q) ||
        String(u.id || "").includes(q)
    );
  }, [users, query]);

  return (
    <div className="relative" ref={ref}>
      <label className="block text-sm font-semibold text-slate-700">User</label>
      <div
        className="mt-1 flex cursor-text items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2"
        onClick={() => setOpen((o) => !o)}
      >
        <input
          type="text"
          className="w-full bg-transparent text-sm outline-none"
          placeholder={selectedLabel || "Search user by name or email"}
          value={selectedId ? selectedLabel : query}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!open) setOpen(true);
          }}
          onFocus={() => setOpen(true)}
        />
        {selectedId ? (
          <button
            type="button"
            className="px-1 text-slate-400 hover:text-slate-700"
            onClick={(e) => {
              e.stopPropagation();
              onClear();
              setQuery("");
              setOpen(false);
            }}
          >
            ×
          </button>
        ) : null}
      </div>
      {open ? (
        <div className="absolute z-40 mt-1 max-h-56 w-full overflow-auto rounded-xl border border-slate-200 bg-white shadow">
          {loading ? (
            <div className="p-3 text-xs text-slate-500">Loading users…</div>
          ) : filtered.length === 0 ? (
            <div className="p-3 text-xs text-slate-500">No users found</div>
          ) : (
            <ul>
              {filtered.map((u) => (
                <li
                  key={u.id}
                  className="cursor-pointer px-3 py-2 text-sm hover:bg-slate-50"
                  onClick={() => {
                    onSelect(u);
                    setQuery("");
                    setOpen(false);
                  }}
                >
                  <div className="font-medium text-slate-800">{u.label}</div>
                  {u.subLabel ? (
                    <div className="text-xs text-slate-500">{u.subLabel}</div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}

export default function AssignServiceTab() {
  const [users, setUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [userId, setUserId] = useState("");
  const [userLabel, setUserLabel] = useState("");
  const [tag, setTag] = useState("");
  const [amountInput, setAmountInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [created, setCreated] = useState([]);

  const quote = useMemo(() => calculateValueAddGst(amountInput), [amountInput]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoadingUsers(true);
      try {
        const list = await getAllUsers();
        const mapped = (Array.isArray(list) ? list : []).map((u) => ({
          id: String(u.id ?? u.user_id ?? ""),
          label: u.name || `User ${u.id}`,
          subLabel: [u.email, u.contact_no].filter(Boolean).join(" · "),
        })).filter((u) => u.id);
        if (!cancelled) setUsers(mapped);
      } catch (e) {
        if (!cancelled) {
          toast.error(e?.message || "Failed to load users");
          setUsers([]);
        }
      } finally {
        if (!cancelled) setLoadingUsers(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!userId) return toast.error("Please select a user");
    if (!tag.trim()) return toast.error("Tag is required");
    if (!quote.amount) return toast.error("Enter a valid amount");

    setSaving(true);
    try {
      const res = await createValueAddService({
        user_id: Number(userId),
        tag: tag.trim(),
        amount: quote.amount,
        gst: quote.gst,
        total_amount: quote.total_amount,
        payment_status: 0,
      });
      toast.success("Value added service assigned");
      setCreated((prev) => [
        {
          id: res?.id ?? Date.now(),
          user_id: userId,
          user_label: userLabel,
          tag: tag.trim(),
          amount: quote.amount,
          gst: quote.gst,
          total_amount: quote.total_amount,
          created_at: res?.created_at || new Date().toISOString(),
        },
        ...prev,
      ]);
      setUserId("");
      setUserLabel("");
      setTag("");
      setAmountInput("");
    } catch (err) {
      toast.error(err?.message || "Failed to assign service");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <form className="space-y-4" onSubmit={handleSubmit}>
        <UserDropdown
          users={users}
          loading={loadingUsers}
          selectedId={userId}
          selectedLabel={userLabel}
          onSelect={(u) => {
            setUserId(u.id);
            setUserLabel(`${u.label}${u.subLabel ? ` · ${u.subLabel}` : ""}`);
          }}
          onClear={() => {
            setUserId("");
            setUserLabel("");
          }}
        />

        <div>
          <label htmlFor="vas-tag" className="block text-sm font-semibold text-slate-700">
            Tag
          </label>
          <input
            id="vas-tag"
            type="text"
            value={tag}
            onChange={(e) => setTag(e.target.value)}
            placeholder="Premium support"
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          />
        </div>

        <div>
          <label htmlFor="vas-amount" className="block text-sm font-semibold text-slate-700">
            Amount
          </label>
          <input
            id="vas-amount"
            type="number"
            min="0"
            step="0.01"
            value={amountInput}
            onChange={(e) => setAmountInput(e.target.value)}
            placeholder="10000"
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          />
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm">
          <div className="flex items-center justify-between text-slate-600">
            <span>Amount</span>
            <span className="font-semibold text-slate-900">{formatINR(quote.amount)}</span>
          </div>
          <div className="mt-2 flex items-center justify-between text-slate-600">
            <span>GST (18%)</span>
            <span className="font-semibold text-slate-900">{formatINR(quote.gst)}</span>
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-3">
            <span className="font-semibold text-slate-900">Total amount</span>
            <span className="text-lg font-extrabold text-slate-900">
              {formatINR(quote.total_amount)}
            </span>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {saving ? "Saving..." : "Assign service"}
        </button>
      </form>

      <div className="overflow-hidden rounded-2xl border border-slate-200">
        <div className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700">
          Recently assigned
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-white text-left text-slate-500">
              <tr>
                <th className="px-4 py-2 font-semibold">User</th>
                <th className="px-4 py-2 font-semibold">Tag</th>
                <th className="px-4 py-2 font-semibold">Total</th>
              </tr>
            </thead>
            <tbody>
              {created.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-4 py-8 text-center text-slate-500">
                    Assigned services will appear here after you save.
                  </td>
                </tr>
              ) : (
                created.map((row) => (
                  <tr key={row.id} className="border-t border-slate-100">
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-800">{row.user_label || row.user_id}</div>
                    </td>
                    <td className="px-4 py-3">{row.tag}</td>
                    <td className="px-4 py-3 font-semibold">{formatINR(row.total_amount)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
