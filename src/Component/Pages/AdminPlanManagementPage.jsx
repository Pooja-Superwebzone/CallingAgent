import React, { useCallback, useEffect, useState } from "react";
import { toast } from "react-hot-toast";
import { isParagAdminUser } from "../../utils/authRoles";
import {
  PLAN_ENTERPRISE,
  PLAN_NORMAL,
  searchUsersForPlanManagement,
  updateUserPlan,
} from "../../api/userPlansApi";

function planLabel(planType) {
  return planType === PLAN_ENTERPRISE ? "Enterprise" : "Normal";
}

function paymentLabel(subscription) {
  const status = String(subscription?.payment_status ?? "");
  if (!subscription) return "No subscription";
  if (status === "1") return "Paid";
  if (status === "0") return "Pending";
  if (status === "2") return "Not complete";
  return status || "—";
}

export default function AdminPlanManagementPage() {
  const canAccess = isParagAdminUser();
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [savingId, setSavingId] = useState(null);

  const loadUsers = useCallback(async (term) => {
    setLoading(true);
    try {
      const list = await searchUsersForPlanManagement(term);
      setRows(list);
    } catch (error) {
      setRows([]);
      toast.error(error?.message || "Failed to search users");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!canAccess) return;
    loadUsers("");
  }, [canAccess, loadUsers]);

  const onSearch = (event) => {
    event.preventDefault();
    const term = search.trim();
    setAppliedSearch(term);
    loadUsers(term);
  };

  const switchPlan = async (user, nextPlan) => {
    if (!user?.id || user.plan_type === nextPlan) return;
    setSavingId(user.id);
    try {
      const result = await updateUserPlan({ userId: user.id, planType: nextPlan });
      setRows((current) =>
        current.map((row) =>
          row.id === user.id
            ? {
                ...row,
                ...(result.user || {}),
                plan_type: nextPlan,
                is_enterprise: nextPlan === PLAN_ENTERPRISE,
              }
            : row
        )
      );
      toast.success(result.message || `${planLabel(nextPlan)} plan saved`);
    } catch (error) {
      toast.error(error?.message || "Failed to update plan");
    } finally {
      setSavingId(null);
    }
  };

  if (!canAccess) {
    return <div className="p-6 text-sm text-slate-700">Unauthorized</div>;
  }

  return (
    <div className="min-h-screen bg-slate-100 px-3 py-4 sm:px-4 sm:py-6">
      <div className="mx-auto max-w-6xl">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-[24px] font-bold tracking-tight text-gray-700 sm:text-3xl">
              Plan Management
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
              Search a user and switch them between Normal and Enterprise. Paid
              subscriptions and minute prices stay as they are. Only the super
              admin can change a plan.
            </p>
          </div>
          <button
            type="button"
            onClick={() => loadUsers(appliedSearch)}
            disabled={loading}
            className="self-start rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {loading ? "Loading..." : "Refresh"}
          </button>
        </div>

        <form onSubmit={onSearch} className="mb-4 flex flex-col gap-2 sm:flex-row">
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name, email, phone, or user id"
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-200"
          />
          <button
            type="submit"
            disabled={loading}
            className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            Search
          </button>
        </form>

        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-[920px] w-full text-sm">
              <thead className="bg-slate-50 text-left text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">User</th>
                  <th className="px-4 py-3 font-semibold">Email</th>
                  <th className="px-4 py-3 font-semibold">Contact</th>
                  <th className="px-4 py-3 font-semibold">Role</th>
                  <th className="px-4 py-3 font-semibold">Subscription</th>
                  <th className="px-4 py-3 font-semibold">Plan</th>
                </tr>
              </thead>
              <tbody className="text-slate-800">
                {loading ? (
                  <tr className="border-t border-slate-100">
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      Loading...
                    </td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr className="border-t border-slate-100">
                    <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                      No users found
                    </td>
                  </tr>
                ) : (
                  rows.map((user) => {
                    const busy = savingId === user.id;
                    const enterprise = user.plan_type === PLAN_ENTERPRISE;
                    return (
                      <tr key={user.id} className="border-t border-slate-100 align-top">
                        <td className="px-4 py-3">
                          <div className="font-semibold">{user.name || "User"}</div>
                          <div className="text-xs text-slate-500">#{user.id}</div>
                        </td>
                        <td className="px-4 py-3 break-words">{user.email || "—"}</td>
                        <td className="px-4 py-3">{user.contact_no || "—"}</td>
                        <td className="px-4 py-3 capitalize">{user.role || "—"}</td>
                        <td className="px-4 py-3">{paymentLabel(user.subscription)}</td>
                        <td className="px-4 py-3">
                          <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                            {busy ? "Saving..." : planLabel(user.plan_type)}
                          </div>
                          <div className="inline-flex overflow-hidden rounded-xl border border-slate-200">
                            <button
                              type="button"
                              disabled={busy || !enterprise}
                              onClick={() => switchPlan(user, PLAN_NORMAL)}
                              className={`px-3 py-1.5 text-xs font-semibold ${
                                !enterprise
                                  ? "bg-slate-900 text-white"
                                  : "bg-white text-slate-700 hover:bg-slate-50"
                              } disabled:cursor-not-allowed`}
                            >
                              Normal
                            </button>
                            <button
                              type="button"
                              disabled={busy || enterprise}
                              onClick={() => switchPlan(user, PLAN_ENTERPRISE)}
                              className={`px-3 py-1.5 text-xs font-semibold ${
                                enterprise
                                  ? "bg-amber-600 text-white"
                                  : "bg-white text-slate-700 hover:bg-amber-50"
                              } disabled:cursor-not-allowed`}
                            >
                              Enterprise
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
