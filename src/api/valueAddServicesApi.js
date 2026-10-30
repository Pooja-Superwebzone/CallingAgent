import service from "./axios";

export const VALUE_ADD_GST_RATE = 0.18;

function extractError(error, fallback) {
  const data = error?.response?.data;
  if (typeof data?.message === "string" && data.message.trim()) return data.message;
  if (typeof data?.error === "string" && data.error.trim()) return data.error;
  if (data?.errors && typeof data.errors === "object") {
    const first = Object.values(data.errors).flat().find(Boolean);
    if (first) return String(first);
  }
  return error?.message || fallback;
}

export function roundMoney(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Number(n.toFixed(2));
}

export function calculateValueAddGst(amount) {
  const base = roundMoney(amount);
  const gst = roundMoney(base * VALUE_ADD_GST_RATE);
  return {
    amount: base,
    gst,
    total_amount: roundMoney(base + gst),
  };
}

export function extractValueAddRows(payload) {
  const raw = payload?.data !== undefined ? payload.data : payload;
  if (Array.isArray(raw)) return raw;
  if (Array.isArray(raw?.data)) return raw.data;
  if (Array.isArray(raw?.data?.data)) return raw.data.data;
  if (Array.isArray(raw?.services)) return raw.services;
  return [];
}

export function extractValueAddPagination(payload) {
  const root = payload && typeof payload === "object" ? payload : {};
  const inner = root.data && typeof root.data === "object" && !Array.isArray(root.data) ? root.data : root;
  const rows = extractValueAddRows(payload);
  const currentPage = Number(inner?.current_page ?? root?.current_page ?? 1) || 1;
  const lastPage = Number(inner?.last_page ?? root?.last_page ?? 1) || 1;
  const total = Number(inner?.total ?? root?.total ?? rows.length) || rows.length;
  return { rows, currentPage, lastPage, total };
}

export async function createValueAddService(payload) {
  try {
    const res = await service.post("admin/value-add-services", {
      ...payload,
      payment_status: payload?.payment_status ?? 0,
    });
    return res?.data?.data ?? res?.data ?? res;
  } catch (error) {
    throw new Error(extractError(error, "Failed to create value added service."));
  }
}

export async function getValueAddServices({ page = 1, perPage = 15 } = {}) {
  try {
    const res = await service.get("value-add-services", {
      params: { page, per_page: perPage },
    });
    return extractValueAddPagination(res?.data);
  } catch (error) {
    throw new Error(extractError(error, "Failed to load value added services."));
  }
}

export function getValueAddPaymentStatus(row) {
  const ps = row?.payment_status ?? row?.paymentStatus;
  return Number(ps) === 1 ? 1 : 0;
}

export function isValueAddServicePaid(row) {
  return getValueAddPaymentStatus(row) === 1;
}

export async function updateValueAddPaymentStatus({ id, paymentStatus = 1 }) {
  if (id == null || id === "") {
    throw new Error("Service id is required.");
  }
  try {
    const res = await service.post("admin/value-add-services/payment-status", {
      id: Number(id),
      payment_status: Number(paymentStatus) === 1 ? 1 : 0,
    });
    return res?.data ?? res;
  } catch (error) {
    throw new Error(extractError(error, "Failed to update payment status."));
  }
}
