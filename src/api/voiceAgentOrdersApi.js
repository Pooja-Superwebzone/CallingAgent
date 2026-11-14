import service from "./axios";

export async function listVoiceAgentOrders({ userId, perPage = 50, page = 1 } = {}) {
  const params = { per_page: perPage, page };
  if (userId !== undefined && userId !== null && String(userId).trim() !== "") {
    params.user_id = userId;
  }
  const res = await service.get("voice-agent-orders", {
    params,
    headers: { Accept: "application/json" },
  });
  return res.data;
}

export async function createVoiceAgentOrder(payload) {
  const res = await service.post("voice/order", payload, {
    headers: { Accept: "application/json", "Content-Type": "application/json" },
  });
  return res.data;
}
