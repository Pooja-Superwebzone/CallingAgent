import axios from "axios";
import Cookies from "js-cookie";
import service from "./axios";

function extractError(error, fallback) {
  const data = error?.response?.data;
  if (typeof data?.message === "string" && data.message.trim()) return data.message;
  if (typeof data?.error === "string" && data.error.trim()) return data.error;
  return error?.message || fallback;
}

export function isPlanOn(plan) {
  return Number(plan?.status) === 1;
}

export function extractAdminPlanGroups(payload) {
  const data = payload?.data !== undefined ? payload.data : payload;
  const grouped = data?.grouped && typeof data.grouped === "object" ? data.grouped : {};
  const items = Array.isArray(data?.items) ? data.items : [];

  const enterprise = Array.isArray(grouped.enterprise_banner) ? grouped.enterprise_banner : [];
  const services = Array.isArray(grouped.service_options) ? grouped.service_options : [];
  const subscriptions = Array.isArray(grouped.subscription_plans) ? grouped.subscription_plans : [];

  if (enterprise.length || services.length || subscriptions.length) {
    return [
      { key: "enterprise_banner", title: "Enterprise", plans: enterprise },
      { key: "service_options", title: "Service options", plans: services },
      { key: "subscription_plans", title: "Subscription plans", plans: subscriptions },
    ];
  }

  const buckets = {
    enterprise_banner: [],
    service_option: [],
    subscription_plan: [],
  };
  items.forEach((plan) => {
    const category = String(plan?.category || "");
    if (buckets[category]) buckets[category].push(plan);
    else buckets.subscription_plan.push(plan);
  });

  return [
    { key: "enterprise_banner", title: "Enterprise", plans: buckets.enterprise_banner },
    { key: "service_options", title: "Service options", plans: buckets.service_option },
    { key: "subscription_plans", title: "Subscription plans", plans: buckets.subscription_plan },
  ];
}

export function parseSubscriptionPlanCatalog(payload) {
  const data = payload?.data !== undefined ? payload.data : payload;
  const grouped =
    data?.grouped && typeof data.grouped === "object" ? data.grouped : data || {};
  const pick = (key) => (Array.isArray(grouped?.[key]) ? grouped[key] : []);
  const visible = (list) =>
    list.filter((plan) => plan?.status == null || Number(plan.status) === 1);

  return {
    enterprise: visible(pick("enterprise_banner")),
    services: visible(pick("service_options")),
    subscriptions: visible(pick("subscription_plans")),
  };
}

async function fetchPlanCatalog(path, { withAuth = false } = {}) {
  const headers = { Accept: "application/json" };
  if (withAuth) {
    const token = Cookies.get("CallingAgent") || localStorage.getItem("ibcrmtoken") || "";
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  const res = await axios.get(`${service.defaults.baseURL}${path}`, { headers });
  const body = res?.data;
  if (body?.status === false) {
    throw new Error(body?.message || "Failed to load plans.");
  }
  return parseSubscriptionPlanCatalog(body);
}

export async function getUpgradeSubscriptionPlans() {
  try {
    return await fetchPlanCatalog("admin/richa-subscription-plans", { withAuth: true });
  } catch (adminError) {
    try {
      return await fetchPlanCatalog("richa-subscription-plans");
    } catch (publicError) {
      throw new Error(
        extractError(adminError, extractError(publicError, "Failed to load plans."))
      );
    }
  }
}

export async function getAdminSubscriptionPlans() {
  try {
    const res = await service.get("admin/richa-subscription-plans", {
      headers: { Accept: "application/json" },
    });
    const body = res?.data;
    if (body?.status === false) {
      throw new Error(body?.message || "Failed to load plans.");
    }
    return extractAdminPlanGroups(body);
  } catch (error) {
    throw new Error(extractError(error, "Failed to load plans."));
  }
}

export async function updateSubscriptionPlanStatus({ id, slug, status }) {
  const nextStatus = Number(status) === 1 ? 1 : 0;
  const payload = { status: nextStatus };
  if (id != null && id !== "") payload.id = Number(id);
  else if (slug) payload.slug = String(slug);
  else throw new Error("Plan id or slug is required.");

  try {
    const res = await service.post("admin/richa-subscription-plans/status", payload, {
      headers: { Accept: "application/json" },
    });
    const body = res?.data;
    if (body?.status === false) {
      throw new Error(body?.message || "Failed to update plan status.");
    }
    return {
      message: body?.message || "Plan status updated successfully.",
      plan: body?.data || null,
    };
  } catch (error) {
    throw new Error(extractError(error, "Failed to update plan status."));
  }
}
