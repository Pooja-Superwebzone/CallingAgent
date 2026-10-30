import service from "./axios";

function extractError(error, fallback) {
  const data = error?.response?.data;
  if (typeof data?.message === "string" && data.message.trim()) return data.message;
  if (data?.status === false && data?.message) return String(data.message);
  return error?.message || fallback;
}

function statusFrom(error) {
  return error?.response?.status || error?.response?.data?.status_code || error?.status || 0;
}

function unwrap(body) {
  if (body && body.status === false) {
    const error = new Error(body.message || "Request failed.");
    error.status = body.status_code || 400;
    throw error;
  }
  return body?.data !== undefined ? body.data : body;
}

async function getNetwork(path, fallback) {
  try {
    const res = await service.get(path, {
      headers: { Accept: "application/json" },
    });
    return unwrap(res?.data);
  } catch (error) {
    if (error?.status) throw error;
    const wrapped = new Error(extractError(error, fallback));
    wrapped.status = statusFrom(error);
    throw wrapped;
  }
}

export function getAdminSalesCsiNetwork() {
  return getNetwork("admin/sales-csi-network", "Failed to load the sales and CSI network.");
}

export function getSalesRoleNetwork() {
  return getNetwork("salesperson/sales-csi-network", "Failed to load your network.");
}

export async function updateUserIsActive({ id, isActive }) {
  try {
    const res = await service.post(
      "admin/users/is-active",
      { id: Number(id), isActive: Number(isActive) === 1 ? 1 : 0 },
      { headers: { Accept: "application/json" } }
    );
    return unwrap(res?.data);
  } catch (error) {
    if (error?.status) throw error;
    const wrapped = new Error(extractError(error, "Failed to update active status."));
    wrapped.status = statusFrom(error);
    throw wrapped;
  }
}
