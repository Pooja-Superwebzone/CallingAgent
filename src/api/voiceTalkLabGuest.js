import axios from "axios";

const API_BASE = String(
  import.meta.env.VITE_CRM_API_URL ||
    import.meta.env.VITE_API_BASE_URL ||
    "https://api-main.ibcrm.in/api"
).replace(/\/$/, "");

const guestClient = axios.create({
  baseURL: `${API_BASE}/voice-talk-lab`,
  headers: { Accept: "application/json" },
});

function unwrap(res) {
  return res?.data ?? {};
}

function apiError(error, fallback) {
  const status = error?.response?.status;
  const message = error?.response?.data?.message;
  if (typeof message === "string" && message.trim()) return message;
  if (status === 404) return "Voice agent is not available right now.";
  if (status === 429) return "Too many requests. Please wait a moment and try again.";
  if (status === 503) return "Voice agent is temporarily unavailable.";
  return error?.message || fallback;
}

/**
 * GET /voice-talk-lab/bootstrap-guest (public, no Bearer)
 */
export async function bootstrapGuest() {
  try {
    const res = await guestClient.get("/bootstrap-guest");
    const body = unwrap(res);
    if (body?.status === false) {
      throw new Error(body?.message || "Failed to start voice agent.");
    }
    const data = body?.data ?? {};
    const agent = data?.agent || {};
    return {
      mode: data?.mode || "guest",
      session_id: data?.session_id || null,
      agent: {
        id: agent?.id,
        name: agent?.name || "Richa AI",
        keyword: agent?.keyword || data?.default_agent || "richa",
      },
      default_agent: data?.default_agent || agent?.keyword || "richa",
      raw: data,
    };
  } catch (error) {
    const err = new Error(apiError(error, "Failed to start voice agent."));
    err.status = error?.response?.status || 0;
    throw err;
  }
}

/**
 * POST /voice-talk-lab/turn (multipart)
 */
export async function sendTurn({ sessionId, agent, message, audioFile } = {}) {
  const form = new FormData();
  if (sessionId) form.append("session_id", String(sessionId));
  if (agent) form.append("agent", String(agent));
  if (message != null && String(message).trim() !== "") {
    form.append("message", String(message));
  }
  if (audioFile) {
    form.append("audio", audioFile, audioFile.name || "speech.webm");
  }

  try {
    const res = await guestClient.post("/turn", form);
    const body = unwrap(res);
    if (body?.status === false) {
      throw new Error(body?.message || "Failed to send message.");
    }
    const data = body?.data ?? body ?? {};
    return {
      session_id: data?.session_id,
      user_message: data?.user_message,
      assistant_reply: data?.assistant_reply,
      agent_keyword: data?.agent_keyword,
      agent_name: data?.agent_name,
      turns: data?.turns,
      raw: data,
    };
  } catch (error) {
    const err = new Error(apiError(error, "Failed to send message."));
    err.status = error?.response?.status || 0;
    throw err;
  }
}

/**
 * POST /voice-talk-lab/reset
 */
export async function resetSession(sessionId) {
  try {
    const res = await guestClient.post(
      "/reset",
      { session_id: sessionId },
      { headers: { "Content-Type": "application/json" } }
    );
    const body = unwrap(res);
    if (body?.status === false) {
      throw new Error(body?.message || "Failed to end session.");
    }
    return body?.data ?? body ?? {};
  } catch (error) {
    const err = new Error(apiError(error, "Failed to end session."));
    err.status = error?.response?.status || 0;
    throw err;
  }
}
