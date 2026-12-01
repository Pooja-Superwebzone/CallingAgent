import service from "./axios";

function unwrapBody(res) {
  return res?.data ?? {};
}

/**
 * Primary — products by agent id
 * GET /api/voice-perplexity-agents/{voice_perplexity_agent_id}/products
 */
export async function listProductsByAgentId(voicePerplexityAgentId) {
  const res = await service.get(`voice-perplexity-agents/${voicePerplexityAgentId}/products`, {
    headers: { Accept: "application/json" },
  });
  const body = unwrapBody(res);
  const data = body?.data ?? body ?? {};
  const products = Array.isArray(data?.products)
    ? data.products
    : Array.isArray(data)
      ? data
      : [];
  return {
    status: body?.status !== false,
    message: body?.message || "Agent products fetched successfully.",
    voice_perplexity_agent_id: data?.voice_perplexity_agent_id ?? voicePerplexityAgentId,
    user_id: data?.user_id,
    agent_keyword: data?.agent_keyword,
    agent_name: data?.agent_name,
    currency: data?.currency || "INR",
    products_count: data?.products_count ?? products.length,
    products,
  };
}

/**
 * Alternate — query filters
 * GET /api/voice-agent-products
 * Params: voice_perplexity_agent_id | agent_keyword | user_id
 */
export async function listVoiceAgentProducts({
  voicePerplexityAgentId,
  agentKeyword,
  userId,
} = {}) {
  const params = {};
  if (voicePerplexityAgentId != null && String(voicePerplexityAgentId).trim() !== "") {
    params.voice_perplexity_agent_id = voicePerplexityAgentId;
  }
  if (agentKeyword) params.agent_keyword = agentKeyword;
  if (userId != null && String(userId).trim() !== "") {
    params.user_id = userId;
  }

  const res = await service.get("voice-agent-products", {
    params,
    headers: { Accept: "application/json" },
  });
  const body = unwrapBody(res);
  const data = body?.data ?? body ?? [];

  if (Array.isArray(data)) {
    return {
      status: body?.status !== false,
      message: body?.message || "Products fetched successfully.",
      products: data,
      currency: data[0]?.currency || "INR",
      products_count: data.length,
    };
  }

  const products = Array.isArray(data?.products) ? data.products : [];
  return {
    status: body?.status !== false,
    message: body?.message || "Products fetched successfully.",
    voice_perplexity_agent_id: data?.voice_perplexity_agent_id,
    user_id: data?.user_id,
    agent_keyword: data?.agent_keyword,
    agent_name: data?.agent_name,
    currency: data?.currency || "INR",
    products_count: data?.products_count ?? products.length,
    products,
  };
}

export function normalizeAgentProduct(product) {
  if (!product || typeof product !== "object") return null;
  return {
    id: product.id,
    voice_perplexity_agent_id: product.voice_perplexity_agent_id,
    name: product.name || product.product_name || "Product",
    price: Number(product.price ?? product.product_price ?? 0) || 0,
    currency: product.currency || "INR",
    stock: Number(product.stock_qty ?? product.stock ?? product.quantity ?? 0) || 0,
    image: product.image_url || product.image || product.thumbnail || "",
    sort_order: product.sort_order,
    is_active: product.is_active !== false,
    agent_keyword: product.agent_keyword,
    agent_name: product.agent_name,
    raw: product,
  };
}

/**
 * POST /api/voice-agent-products
 */
export async function createVoiceAgentProduct(payload) {
  const res = await service.post("voice-agent-products", payload, {
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
  });
  const body = unwrapBody(res);
  if (body?.status === false) {
    const error = new Error(body?.message || "Failed to create product.");
    error.response = { data: body, status: body?.status_code || 400 };
    throw error;
  }
  return {
    status: true,
    message: body?.message || "Product created successfully.",
    data: body?.data ?? body ?? null,
  };
}

export function extractVoicePerplexityAgentId(response) {
  const root = response?.data ?? response ?? {};
  const candidates = [
    root?.voice_perplexity_agent_id,
    root?.voicePerplexityAgentId,
    root?.data?.voice_perplexity_agent_id,
    root?.data?.voicePerplexityAgentId,
    root?.agent?.voice_perplexity_agent_id,
    root?.data?.agent?.voice_perplexity_agent_id,
    root?.id,
    root?.data?.id,
    root?.agent?.id,
    root?.data?.agent?.id,
  ];
  for (const value of candidates) {
    if (value == null || value === "") continue;
    const n = Number(value);
    if (Number.isFinite(n) && n > 0) return n;
  }
  return null;
}
