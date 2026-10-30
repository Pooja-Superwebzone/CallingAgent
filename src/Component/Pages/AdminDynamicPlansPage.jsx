import React, { useCallback, useEffect, useState } from "react";
import { toast } from "react-hot-toast";
import { isParagAdminUser } from "../../utils/authRoles";
import {
  getAdminSubscriptionPlans,
  isPlanOn,
  updateSubscriptionPlanStatus,
} from "../../api/richaSubscriptionPlansApi";

function priceLabel(plan) {
  if (plan?.is_free || String(plan?.display_price || "").toLowerCase() === "free") {
    return "Free";
  }
  if (plan?.display_price != null && String(plan.display_price).trim() !== "") {
    return String(plan.display_price);
  }
  if (plan?.current_price != null) return `₹ ${plan.current_price}`;
  return "";
}

function PlanRow({ plan, saving, onToggle }) {
  const on = isPlanOn(plan);
  const price = priceLabel(plan);
  const original =
    plan?.original_price != null && Number(plan.original_price) > 0
      ? `₹ ${Number(plan.original_price).toLocaleString("en-IN")}`
      : "";

  return (
    <div className="flex flex-col gap-3 border-t border-slate-100 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <div className="font-semibold text-slate-900">{plan.title || plan.slug}</div>
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
              on ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"
            }`}
          >
            {on ? "ON" : "OFF"}
          </span>
        </div>
        {plan.description ? (
          <p className="mt-1 text-sm text-slate-500">{plan.description}</p>
        ) : null}
        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
          {plan.badge_text ? <span>{plan.badge_text}</span> : null}
          {original ? <span className="line-through">{original}</span> : null}
          {price ? <span className="font-semibold text-slate-700">{price}</span> : null}
          {plan.tax_label ? <span>{plan.tax_label}</span> : null}
        </div>
      </div>
      <div className="inline-flex shrink-0 overflow-hidden rounded-xl border border-slate-200">
        <button
          type="button"
          disabled={saving || !on}
          onClick={() => onToggle(plan, 0)}
          className={`px-3 py-1.5 text-xs font-semibold ${
            !on ? "bg-slate-900 text-white" : "bg-white text-slate-700 hover:bg-slate-50"
          } disabled:cursor-not-allowed`}
        >
          {saving && on ? "Saving..." : "Off"}
        </button>
        <button
          type="button"
          disabled={saving || on}
          onClick={() => onToggle(plan, 1)}
          className={`px-3 py-1.5 text-xs font-semibold ${
            on ? "bg-emerald-600 text-white" : "bg-white text-slate-700 hover:bg-emerald-50"
          } disabled:cursor-not-allowed`}
        >
          {saving && !on ? "Saving..." : "On"}
        </button>
      </div>
    </div>
  );
}

export default function AdminDynamicPlansPage() {
  const canAccess = isParagAdminUser();
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState("");

  const loadPlans = useCallback(async () => {
    setLoading(true);
    try {
      const next = await getAdminSubscriptionPlans();
      setGroups(next);
    } catch (error) {
      setGroups([]);
      toast.error(error?.message || "Failed to load plans");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!canAccess) return;
    loadPlans();
  }, [canAccess, loadPlans]);

  const togglePlan = async (plan, status) => {
    const key = String(plan?.id ?? plan?.slug ?? "");
    if (!key) return;
    setSavingKey(key);
    try {
      const result = await updateSubscriptionPlanStatus({
        id: plan.id,
        slug: plan.slug,
        status,
      });
      setGroups((current) =>
        current.map((group) => ({
          ...group,
          plans: group.plans.map((row) =>
            row.id === plan.id || row.slug === plan.slug
              ? { ...row, ...(result.plan || {}), status }
              : row
          ),
        }))
      );
      toast.success(result.message || (status === 1 ? "Plan turned on" : "Plan turned off"));
    } catch (error) {
      toast.error(error?.message || "Failed to update plan");
    } finally {
      setSavingKey("");
    }
  };

  if (!canAccess) {
    return <div className="p-6 text-sm text-slate-700">Unauthorized</div>;
  }

  const total = groups.reduce((sum, group) => sum + group.plans.length, 0);

  return (
    <div className="min-h-screen bg-slate-100 px-3 py-4 sm:px-4 sm:py-6">
      <div className="mx-auto max-w-4xl">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-[24px] font-bold tracking-tight text-gray-700 sm:text-3xl">
              Dynamic Plans
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              All plans, including ones that are off. Turn a plan on or off here.
            </p>
          </div>
          <button
            type="button"
            onClick={loadPlans}
            disabled={loading}
            className="self-start rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {loading ? "Loading..." : "Refresh"}
          </button>
        </div>

        {loading ? (
          <div className="rounded-3xl border border-slate-200 bg-white px-4 py-10 text-center text-sm text-slate-500">
            Loading plans...
          </div>
        ) : total === 0 ? (
          <div className="rounded-3xl border border-slate-200 bg-white px-4 py-10 text-center text-sm text-slate-500">
            No plans found
          </div>
        ) : (
          <div className="space-y-5">
            {groups.map((group) =>
              group.plans.length === 0 ? null : (
                <section
                  key={group.key}
                  className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm"
                >
                  <div className="px-4 py-3 text-sm font-semibold text-slate-700">
                    {group.title}
                  </div>
                  {group.plans.map((plan) => (
                    <PlanRow
                      key={plan.id ?? plan.slug}
                      plan={plan}
                      saving={savingKey === String(plan.id ?? plan.slug)}
                      onToggle={togglePlan}
                    />
                  ))}
                </section>
              )
            )}
          </div>
        )}
      </div>
    </div>
  );
}
