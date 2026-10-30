import service from "./axios";

function extractError(error, fallback) {
  const data = error?.response?.data;
  const fieldErrors = data?.errors;
  if (fieldErrors && typeof fieldErrors === "object") {
    const first = Object.values(fieldErrors).flat().find(Boolean);
    if (first) return String(first);
  }
  if (typeof data?.message === "string" && data.message.trim()) return data.message;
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

async function request(method, path, { params, body, fallback }) {
  try {
    const res = await service.request({
      method,
      url: path,
      params,
      data: body,
      headers: { Accept: "application/json" },
    });
    return unwrap(res?.data);
  } catch (error) {
    if (error?.status && !error?.response) throw error;
    const wrapped = new Error(extractError(error, fallback));
    wrapped.status = statusFrom(error);
    throw wrapped;
  }
}

export function createP100Record(payload) {
  return request("post", "p100-records", {
    body: payload,
    fallback: "Failed to save the record.",
  });
}

export function listMyP100Records({ page = 1, perPage = 20 } = {}) {
  return request("get", "p100-records", {
    params: { page, per_page: perPage },
    fallback: "Failed to load P100 records.",
  });
}

export function getCustomerCareLinkedUsers() {
  return request("get", "p100-records/customer-care-linked-users", {
    fallback: "Failed to load linked users.",
  });
}

export function listAdminP100Records({ page = 1, perPage = 50, userId, name } = {}) {
  const params = { page, per_page: perPage };
  if (userId) params.user_id = userId;
  if (name) params.name = name;
  return request("get", "admin/p100-records", {
    params,
    fallback: "Failed to load P100 records.",
  });
}

export function getCsiP100Network() {
  return request("get", "salesperson/csi-p100-network", {
    fallback: "Failed to load the CSI P100 network.",
  });
}

export function getAdminCustomerCareLinked() {
  return request("get", "admin/p100-records/customer-care-linked", {
    fallback: "Failed to load the partner network.",
  });
}
