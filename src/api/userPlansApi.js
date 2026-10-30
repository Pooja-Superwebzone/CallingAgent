import service from "./axios";

export const PLAN_NORMAL = "normal";
export const PLAN_ENTERPRISE = "enterprise";

function extractError(error, fallback) {
  const data = error?.response?.data;
  if (typeof data?.message === "string" && data.message.trim()) return data.message;
  if (typeof data?.error === "string" && data.error.trim()) return data.error;
  return error?.message || fallback;
}

export function isEnterprisePlanValue(source) {
  if (!source) return false;
  if (typeof source === "string") {
    return source.trim().toLowerCase() === PLAN_ENTERPRISE;
  }
  if (
    source.is_enterprise === true ||
    source.is_enterprise === 1 ||
    source.is_enterprise === "1"
  ) {
    return true;
  }
  const type = String(source.plan_type || source.planType || "")
    .trim()
    .toLowerCase();
  return type === PLAN_ENTERPRISE;
}

export function normalizePlanPayload(payload) {
  const raw = payload?.data !== undefined ? payload.data : payload;
  const planType = isEnterprisePlanValue(raw) ? PLAN_ENTERPRISE : PLAN_NORMAL;
  return {
    user_id: raw?.user_id ?? raw?.id ?? null,
    plan_type: planType,
    is_enterprise: planType === PLAN_ENTERPRISE,
  };
}

function isPaidStatus(value) {
  const status = String(value ?? "").trim().toLowerCase();
  return status === "1" || status === "paid" || status === "success" || status === "completed";
}

function payloadHasPaidPlan(payload) {
  const raw = payload?.data?.data ?? payload?.data ?? payload;
  if (!raw || typeof raw !== "object") return false;
  const nodes = [raw, raw.subscription, raw.user_subscription, raw.plan].filter(
    (node) => node && typeof node === "object"
  );
  return nodes.some((node) => isPaidStatus(node.payment_status ?? node.paymentStatus));
}

/** True when the logged-in user has a subscription marked paid. 404 means none. */
export async function hasPurchasedPlan() {
  try {
    const res = await service.get("user-plan");
    if (payloadHasPaidPlan(res?.data)) return true;
  } catch (error) {
    if (error?.response?.status !== 404) {
      throw new Error(extractError(error, "Failed to load your plan."));
    }
  }

  try {
    const profileRes = await service.get("Profile");
    return payloadHasPaidPlan(profileRes?.data);
  } catch (error) {
    if (error?.response?.status === 404) return false;
    throw new Error(extractError(error, "Failed to load your plan."));
  }
}

export async function getMyPlan() {
  try {
    const res = await service.get("user-plan");
    return normalizePlanPayload(res?.data);
  } catch (error) {
    if (error?.response?.status === 404) return null;
    throw new Error(extractError(error, "Failed to load your plan."));
  }
}

export async function searchUsersForPlanManagement(search = "") {
  try {
    const res = await service.get("admin/user-plans", {
      params: { search: String(search || "").trim() },
    });
    const body = res?.data;
    const rows = Array.isArray(body?.data) ? body.data : [];
    return rows.map((row) => ({
      ...row,
      plan_type: isEnterprisePlanValue(row) ? PLAN_ENTERPRISE : PLAN_NORMAL,
      is_enterprise: isEnterprisePlanValue(row),
    }));
  } catch (error) {
    throw new Error(extractError(error, "Failed to search users."));
  }
}

export async function updateUserPlan({ userId, planType }) {
  const normalized = planType === PLAN_ENTERPRISE ? PLAN_ENTERPRISE : PLAN_NORMAL;
  try {
    const res = await service.post("admin/user-plans", {
      user_id: Number(userId),
      plan_type: normalized,
    });
    const body = res?.data;
    return {
      message: body?.message || "Plan updated.",
      user: body?.data
        ? {
            ...body.data,
            plan_type: isEnterprisePlanValue(body.data) ? PLAN_ENTERPRISE : PLAN_NORMAL,
            is_enterprise: isEnterprisePlanValue(body.data),
          }
        : null,
    };
  } catch (error) {
    throw new Error(extractError(error, "Failed to update plan."));
  }
}
