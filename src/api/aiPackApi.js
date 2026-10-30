import service from "./axios";

const LIST_URL = "channel-partner/ai-pack-customers";
const CREATE_URL = "channel-partner/ai-pack-customers";

export async function listAiPackCustomers() {
  const res = await service.get(LIST_URL);
  const data = res?.data?.data ?? res?.data ?? [];
  return Array.isArray(data) ? data : data?.customers || [];
}

export async function listAdminAiPackCustomers() {
  const res = await service.get("admin/ai-pack-customers");
  const data = res?.data?.data ?? res?.data ?? [];
  if (Array.isArray(data)) return data;
  return data?.partners || data?.asas || data?.customers || [];
}

export async function createAiPackCustomer(payload) {
  const res = await service.post(CREATE_URL, payload);
  return res?.data?.data ?? res?.data;
}
