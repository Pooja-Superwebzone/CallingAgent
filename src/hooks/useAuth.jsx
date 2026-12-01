import Cookies from "js-cookie";
import service from "../api/axios";
import axios from "axios";

const SIGNUP_TWILLIO_USER_URL = "https://api-main.ibcrm.in/api/twillio-create-user-signup";

export function login(formData) {
  return service
    .post(`login`, formData)
    .then((res) => {
      const data = res.data;

      if (data) {
        Cookies.set("CallingAgent", data?.token, {
          expires: 365,
          secure: true,
          sameSite: "Strict",
        });

        Cookies.set("role", data?.data?.role, {
          expires: 365,
          secure: true,
          sameSite: "Strict",
        });

        // ✅ Set twilio_user cookie properly
        Cookies.set("twilio_user", String(data?.data?.twilio_user || "0"), {
          expires: 365,
          secure: true,
          sameSite: "Strict",
        });
      }

      return res.data;
    })
    .catch((error) => {
      let errorMessage = "Failed to login";
      if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      }

      throw new Error(errorMessage);
    });
}



export function getWhatsappLogs() {
  return service
    .get("twillio-wplogs")
    .then((res) => res.data)
    .catch((error) => {
      let errorMessage = "Failed to fetch WhatsApp logs";
      if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      }
      throw new Error(errorMessage);
    });
}

export function getCallLogs() {
  return service
    .get("twillio-leads")
    .then((res) => res.data)
    .catch((error) => {
      let errorMessage = "Failed to fetch Call Logs";
      if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      }
      throw new Error(errorMessage);
    });
}

export function sendManualCall(payload) {
  return service
    .post("twillio-send-manual-call", payload)
    .then((res) => res.data)
    .catch((error) => {
      console.error("❌ Call API failed:", error);
      let errorMessage = "Failed to send manual call.";
      if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      }
      throw new Error(errorMessage);
    });
}



export function getWhatsappChats() {
  return service
    .get("whatsapp/chats")
    .then((res) => res.data)
    .catch((error) => {
      console.error("❌ Failed to fetch WhatsApp chats:", error);
      let errorMessage = "Failed to fetch WhatsApp chats.";
      if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      }
      throw new Error(errorMessage);
    });
}


export function getWhatsappChatByNumber(phone) {
  return service
    .get(`whatsapp/chats/${phone}`)
    .then((res) => res.data)
    .catch((error) => {
      console.error(`❌ Failed to fetch chat for ${phone}:`, error);
      let errorMessage = "Failed to fetch chat history.";
      if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      }
      throw new Error(errorMessage);
    });
}

export function getCustomerCareHeadByPhone() {
  // Call directly (no params), similar to:
  // curl -X GET "https://api-main.ibcrm.in/api/customer-care-head-by-phone" \
  //  -H "Authorization: Bearer YOUR_TOKEN"
  const token = Cookies.get("CallingAgent") || localStorage.getItem("ibcrmtoken");

  return service
    .get("customer-care-head-by-phone", {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    })
    .then((res) => res.data)
    .catch((error) => {
      console.error("❌ customer-care-head-by-phone failed:", error);
      // If backend returns structured error payload (e.g. 404 with {status:false,...}),
      // surface it to UI for proper rendering instead of throwing.
      const payload = error?.response?.data;
      if (payload && typeof payload === "object") return payload;

      const msg =
        error?.message || "Failed to fetch customer care head details.";
      throw new Error(msg);
    });
}

export function getAdminCustomerCareHeadUsers() {
  // GET /api/admin/customer-care-head-users
  const token = Cookies.get("CallingAgent") || localStorage.getItem("ibcrmtoken");
  return service
    .get("admin/customer-care-head-users", {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    })
    .then((res) => res.data)
    .catch((error) => {
      const payload = error?.response?.data;
      if (payload && typeof payload === "object") return payload;
      throw new Error(error?.message || "Failed to fetch customer care head users.");
    });
}

// ASA Documents (multipart CRUD)
export function createChannelPartnerDocuments(payload) {
  const formData = new FormData();
  const put = (key, value) => {
    if (value === undefined || value === null) return;
    formData.append(key, value);
  };
  const pick = (...vals) => vals.find((v) => v !== undefined && v !== null);

  // For create: backend should take user_id from auth; keep optional for compatibility
  put("user_id", payload?.user_id);

  put("aadhar_number", pick(payload?.aadhar_number, payload?.aadharNumber));
  put("aadhar_image", pick(payload?.aadhar_image, payload?.aadharImage));

  put("pan_number", pick(payload?.pan_number, payload?.panNumber));
  put("pan_image", pick(payload?.pan_image, payload?.panImage));

  put("gst_number", pick(payload?.gst_number, payload?.gstNumber));
  // API expects gst_certificate_image
  put(
    "gst_certificate_image",
    pick(payload?.gst_certificate_image, payload?.gst_image, payload?.gstCertificateImage)
  );

  // API expects bank_detail_image
  put(
    "bank_detail_image",
    pick(payload?.bank_detail_image, payload?.bank_image, payload?.bankDetailImage)
  );
  put(
    "bank_account_number",
    pick(payload?.bank_account_number, payload?.bank_ac_no, payload?.bankAccountNumber)
  );
  put(
    "bank_account_name",
    pick(payload?.bank_account_name, payload?.bank_ac_name, payload?.bankAccountName)
  );
  put(
    "bank_account_type",
    pick(payload?.bank_account_type, payload?.account_type, payload?.bankAccountType)
  );
  put("bank_name", pick(payload?.bank_name, payload?.bankName));
  put("bank_ifsc", pick(payload?.bank_ifsc, payload?.ifsc, payload?.bankIfsc));

  return service
    .post("channel-partner-documents", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    })
    .then((res) => res.data)
    .catch((error) => {
      const msg =
        error?.response?.data?.message || error?.message || "Failed to create documents";
      throw new Error(msg);
    });
}

export function getAllChannelPartnerDocuments() {
  return service
    .get("channel-partner-documents")
    .then((res) => res.data)
    .catch((error) => {
      const msg =
        error?.response?.data?.message || error?.message || "Failed to fetch documents";
      throw new Error(msg);
    });
}

export function getChannelPartnerDocumentsByUserId(userId) {
  const uid = String(userId || "").trim();
  if (!uid) return Promise.reject(new Error("user_id is required"));
  return service
    .get(`channel-partner-documents/${uid}`)
    .then((res) => res.data)
    .catch((error) => {
      const payload = error?.response?.data;
      if (payload && typeof payload === "object") return payload;
      const msg =
        error?.message || "Failed to fetch ASA documents";
      throw new Error(msg);
    });
}

export function updateChannelPartnerDocumentsByUserId(userId, payload) {
  const uid = String(userId || "").trim();
  if (!uid) return Promise.reject(new Error("user_id is required"));

  const formData = new FormData();
  const put = (key, value) => {
    if (value === undefined || value === null || value === "") return;
    formData.append(key, value);
  };
  const pick = (...vals) => vals.find((v) => v !== undefined && v !== null);

  put("aadhar_number", pick(payload?.aadhar_number, payload?.aadharNumber));
  put("aadhar_image", pick(payload?.aadhar_image, payload?.aadharImage));

  put("pan_number", pick(payload?.pan_number, payload?.panNumber));
  put("pan_image", pick(payload?.pan_image, payload?.panImage));

  put("gst_number", pick(payload?.gst_number, payload?.gstNumber));
  put(
    "gst_certificate_image",
    pick(payload?.gst_certificate_image, payload?.gst_image, payload?.gstCertificateImage)
  );

  put(
    "bank_detail_image",
    pick(payload?.bank_detail_image, payload?.bank_image, payload?.bankDetailImage)
  );
  put(
    "bank_account_number",
    pick(payload?.bank_account_number, payload?.bank_ac_no, payload?.bankAccountNumber)
  );
  put(
    "bank_account_name",
    pick(payload?.bank_account_name, payload?.bank_ac_name, payload?.bankAccountName)
  );
  put(
    "bank_account_type",
    pick(payload?.bank_account_type, payload?.account_type, payload?.bankAccountType)
  );
  put("bank_name", pick(payload?.bank_name, payload?.bankName));
  put("bank_ifsc", pick(payload?.bank_ifsc, payload?.ifsc, payload?.bankIfsc));

  return service
    .post(`channel-partner-documents/${uid}`, formData, {
      headers: { "Content-Type": "multipart/form-data" },
    })
    .then((res) => res.data)
    .catch((error) => {
      const msg =
        error?.response?.data?.message || error?.message || "Failed to update documents";
      throw new Error(msg);
    });
}

export function deleteChannelPartnerDocumentsByUserId(userId) {
  const uid = String(userId || "").trim();
  if (!uid) return Promise.reject(new Error("user_id is required"));
  return service
    .delete(`channel-partner-documents/${uid}`)
    .then((res) => res.data)
    .catch((error) => {
      const msg =
        error?.response?.data?.message || error?.message || "Failed to delete documents";
      throw new Error(msg);
    });
}

// Users Documents (admin profile completion)
export function getUsersDocuments() {
  return service
    .get("users-documents")
    .then((res) => res.data)
    .catch((error) => {
      const payload = error?.response?.data;
      if (payload && typeof payload === "object") return payload;
      const msg = error?.message || "Failed to fetch user documents";
      throw new Error(msg);
    });
}

export function getAllUsersDocuments() {
  return service
    .get("users-documents/all")
    .then((res) => res.data)
    .catch((error) => {
      const payload = error?.response?.data;
      if (payload && typeof payload === "object") return payload;
      const msg = error?.message || "Failed to fetch user documents";
      throw new Error(msg);
    });
}

export function createUsersDocuments(payload) {
  const formData = new FormData();
  const put = (key, value) => {
    if (value === undefined || value === null || value === "") return;
    formData.append(key, value);
  };

  put("gst_number", payload?.gst_number);
  put("aadhar_card", payload?.aadhar_card);
  put("gst", payload?.gst);
  put("photo", payload?.photo);

  return service
    .post("users-documents", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    })
    .then((res) => res.data)
    .catch((error) => {
      const msg =
        error?.response?.data?.message || error?.message || "Failed to create user documents";
      throw new Error(msg);
    });
}

export function updateUsersDocuments(payload) {
  const formData = new FormData();
  const put = (key, value) => {
    if (value === undefined || value === null || value === "") return;
    formData.append(key, value);
  };

  put("gst_number", payload?.gst_number);
  put("aadhar_card", payload?.aadhar_card);
  put("gst", payload?.gst);
  put("photo", payload?.photo);

  return service
    .post("users-documents/update", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    })
    .then((res) => res.data)
    .catch((error) => {
      const msg =
        error?.response?.data?.message || error?.message || "Failed to update user documents";
      throw new Error(msg);
    });
}

export function sendWhatsappTextMessage(payload) {
  return service
    .post("twilio/send-message-text", payload)
    .then(res => res.data)
    .catch(error => {
      console.error("❌ Failed to send WhatsApp message:", error);
      let errorMessage = "Failed to send message.";
      if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      }
      throw new Error(errorMessage);
    });
}

export function sendWhatsappPersonalMessage(payload) {
  return service
    .post("twilio/send-message-personal", payload)
    .then(res => res.data)
    .catch(error => {
      console.error("❌ Failed to send WhatsApp personal message:", error);
      let errorMessage = "Failed to send message.";
      if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      }
      throw new Error(errorMessage);
    });
}

export function sendPerplexityMessage(payload) {
  return service
    .post("omni/call", payload)
    .then(res => res.data)
    .catch(error => {
      console.error("❌ Failed to send Perplexity message:", error);
      let errorMessage = "Failed to send message.";
      if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      }
      throw new Error(errorMessage);
    });
}

export function startPerplexityCall(payload) {
  return service
    .post("start-call", payload)
    .then((res) => res.data)
    .catch((error) => {
      console.error("❌ start-call failed:", error);
      let errorMessage = "Failed to start call.";
      if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      }
      throw new Error(errorMessage);
    });
}

export function startPerplexityCallExcel({ file, agent }) {
  const formData = new FormData();
  formData.append("excel", file);
  formData.append("agent", agent);
  return service
    .post("start-call-excel", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    })
    .then((res) => res.data)
    .catch((error) => {
      console.error("❌ start-call-excel failed:", error);
      let errorMessage = "Failed to start excel calls.";
      if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      }
      throw new Error(errorMessage);
    });
}


export function createTwillioUser(payload) {
  return service
    .post("twillio-create-user", payload)
    .then((res) => res.data)
    .catch((error) => {
      console.error("❌ Failed to create Twillio user:", error);
      let errorMessage = "Failed to create Twillio user.";
      if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      }
      throw new Error(errorMessage);
    });
}

export function getAllTwillioUsers(params) {
  return service
    .get("twillio-create-readall", params ? { params } : undefined)
    .then(res => res.data)
    .catch((error) => {
      let errorMessage = "Failed to fetch Twillio users";
      if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      }
      throw new Error(errorMessage);
    });
}


export const updateTwillioUser = async (id, data) => {
  try {
    const res = await service.post(`twillio-create-update/${id}`, data);
    return res.data;
  } catch (error) {
    console.error("❌ Failed to update Twillio user:", error);
    throw error;
  }
};


export function getUserProfile() {
  return service
    .get("Profile")
    .then((res) => res.data)
    .catch((error) => {
      console.error("❌ Failed to fetch profile:", error);
      let errorMessage = "Failed to fetch profile.";
      if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      }
      throw new Error(errorMessage);
    });
}


export function translateTextAPI(text, targetLang) {
  return fetch("https://libretranslate.de/translate", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      q: text,
      source: "en",
      target: targetLang,
      format: "text",
    }),
  })
    .then((res) => res.json())
    .then((data) => data.translatedText)
    .catch((error) => {
      console.error("❌ Translation API failed:", error);
      throw new Error("Translation failed");
    });
}


export function signupTwillioUser(payload) {
  return service
    .post(SIGNUP_TWILLIO_USER_URL, payload)
    .then((res) => res.data)
    .catch((error) => {
      let errorMessage = "Signup failed.";
      if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      }
      throw new Error(errorMessage);
    });
}



export function verifyEmailOtp(payload) {
  return service
    .post("twillio-email-verify", payload)
    .then((res) => res.data)
    .catch((error) => {
      console.error("❌ Email OTP verification failed:", error);
      let errorMessage = "OTP verification failed.";
      if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      }
      throw new Error(errorMessage);
    });
}


export function resendTwillioOtp(payload) {
  return service
    .post("twillio-resend-otp", payload)
    .then((res) => res.data)
    .catch((error) => {
      console.error("❌ Resend OTP failed:", error);
      let errorMessage = "Failed to resend OTP.";
      if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      }
      throw new Error(errorMessage);
    });
}


//whatsapp template 

export function getWhatsappTemplates() {
  return service
    .get("twilio/wa/templates")
    .then((res) => res.data?.data || res.data)

    .catch((error) => {
      let msg = "Failed to fetch WhatsApp templates";
      if (error.response?.data?.message) msg = error.response.data.message;
      throw new Error(msg);
    });
}


export function submitWhatsappTemplate({ static_script, template_name }) {
  return service
    .post("twilio/wa/templates/submit", { static_script, template_name })
    .then((res) => res.data)
    .catch((error) => {
      let msg = "Failed to submit WhatsApp template";
      if (error.response?.data?.message) msg = error.response.data.message;
      throw new Error(msg);
    });
}



export function getCallSchedule() {
  return service
    .get("twilio/set-call")
    .then((res) => res.data?.data || res.data)
    .catch((error) => {
      let msg = "Failed to fetch call schedules";
      if (error.response?.data?.message) msg = error.response.data.message;
      throw new Error(msg);
    });
}


export function submitCallSchedule({ day, static_script, calling_script, email_script }) {
  return service
    .post("twilio/set-call", { day, static_script, calling_script, email_script })
    .then((res) => res.data)
    .catch((error) => {
      let msg = "Failed to save call schedule";
      if (error.response?.data?.message) msg = error.response.data.message;
      throw new Error(msg);
    });
}

export function getTithiSchedules(params = {}) {
  const token = Cookies.get("CallingAgent") || localStorage.getItem("ibcrmtoken");
  const query = {};
  if (params.per_page != null) query.per_page = params.per_page;
  if (params.page != null) query.page = params.page;
  if (params.date_from) query.date_from = params.date_from;
  if (params.date_to) query.date_to = params.date_to;

  return service
    .get("tithi/schedules", {
      params: query,
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    })
    .then((res) => res.data)
    .catch((error) => {
      const payload = error?.response?.data;
      if (payload && typeof payload === "object") return payload;
      throw new Error(error?.message || "Failed to fetch Tithi schedules.");
    });
}

export function getTithiSchedule() {
  return service
    .get("tithi-ai/schedule")
    .then((res) => res.data)
    .catch((error) => {
      let msg = "Failed to fetch Tithi schedule";
      if (error.response?.data?.message) msg = error.response.data.message;
      throw new Error(msg);
    });
}

export function saveTithiSchedule(schedule) {
  return service
    .post("tithi-ai/schedule", schedule)
    .then((res) => res.data)
    .catch((error) => {
      let msg = "Failed to save Tithi schedule";
      if (error.response?.data?.message) msg = error.response.data.message;
      throw new Error(msg);
    });
}


export function sendConversationCall(payload) {
  return service
    .post("omni/call", payload)
    .then((res) => res.data)
    .catch((error) => {
      console.error("❌ omni/call failed:", error);
      let errorMessage = "Failed to trigger conversation call.";
      if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      }
      throw new Error(errorMessage);
    });
}

export function getChannelPartners() {
  return service
    .get("channel-partner")
    .then((res) => {

      const out = Array.isArray(res?.data) ? res.data : res?.data?.data || [];
      return out;
    })
    .catch((error) => {
      let msg = "Failed to fetch ASAs.";
      if (error.response?.data?.message) msg = error.response.data.message;
      throw new Error(msg);
    });
}


export function createChannelPartner(payload) {
  return service
    .post("channel-partner", payload)
    .then((res) => {
      console.log(" API Response:", res.data);
      return res.data;
    })
    .catch((error) => {
      throw new Error(error.response?.data?.message || "Failed to create ASA");
    });
}

export function updateChannelPartner(channelPartnerId, payload) {
  if (!channelPartnerId) {
    return Promise.reject(new Error("ASA id is required"));
  }
  return service
    .post(`channel-partner/${channelPartnerId}`, payload)
    .then((res) => res.data)
    .catch((error) => {
      throw new Error(error.response?.data?.message || "Failed to update ASA");
    });
}

export function donateChannelPartnerMinute(payload) {
  return service
    .post("channel-partner-donate-minute", payload)
    .then((res) => res.data)
    .catch((error) => {
      throw new Error(error.response?.data?.message || "Failed to donate minutes");
    });
}

export function getChannelPartnerMinuteTransactions() {
  return service
    .get("channel-partner-minute-transactions")
    .then((res) => {
      const d = res?.data;
      const candidates = [
        d,
        d?.data,
        d?.data?.data,
        d?.minute_transactions,
        d?.transactions,
        d?.results,
        d?.records,
        d?.data?.minute_transactions,
        d?.data?.transactions,
        d?.data?.results,
        d?.data?.records,
      ];
      const raw = candidates.find((x) => Array.isArray(x)) || [];

      // Some responses return partner list with nested minute_transactions.
      const hasNestedTransactions = raw.some(
        (item) => Array.isArray(item?.minute_transactions)
      );
      if (!hasNestedTransactions) return raw;

      return raw.flatMap((partner) => {
        const txList = Array.isArray(partner?.minute_transactions)
          ? partner.minute_transactions
          : [];
        return txList.map((tx) => ({
          ...tx,
          // Attach remaining minute info from channel-partner response
          // so UI can show correct minutes without extra joins.
          omni_minute: partner?.omni_minute ?? tx?.omni_minute ?? tx?.omniMinute ?? undefined,
          // Preserve partner identity for UI fallback when tx lacks nested user object
          created_by_user: tx?.created_by_user || {
            id: partner?.user_id ?? partner?.id,
            name: partner?.name ?? "",
            email: partner?.email ?? "",
            contact_no: partner?.phone_no ?? "",
          },
          channel_partner_id:
            tx?.channel_partner_id ?? partner?.user_id ?? partner?.id ?? "",
          channel_partner_name:
            tx?.channel_partner_name ?? partner?.name ?? "",
        }));
      });
    })
    .catch((error) => {
      throw new Error(
        error.response?.data?.message ||
        error.message ||
        "Failed to fetch ASA minute transactions"
      );
    });
}


export function getAgents() {
  return service
    .get("agents")
    .then((res) => {
      const out = Array.isArray(res?.data) ? res.data : res?.data?.data || [];
      return out;
    })
    .catch((error) => {
      let msg = "Failed to fetch agents.";
      if (error.response?.data?.message) msg = error.response.data.message;
      throw new Error(msg);
    });
}

export function getAgentsCategory() {
  return service
    .get("agents-category")
    .then((res) => {
      const d = res?.data;
      const candidates = [
        d,
        d?.data,
        d?.data?.data,
        d?.categories,
        d?.agents_categories,
        d?.agentsCategories,
        d?.records,
        d?.results,
        d?.data?.categories,
        d?.data?.agents_categories,
      ];
      const out = candidates.find((x) => Array.isArray(x)) || [];
      return out;
    })
    .catch((error) => {
      let msg = "Failed to fetch agents category.";
      if (error.response?.data?.message) msg = error.response.data.message;
      throw new Error(msg);
    });
}

export function getAgentsUsers() {
  return service
    .get("agents-users")
    .then((res) => {
      const out = Array.isArray(res?.data) ? res.data : res?.data?.data || [];
      return out;
    })
    .catch((error) => {
      let msg = "Failed to fetch agents.";
      if (error.response?.data?.message) msg = error.response.data.message;
      throw new Error(msg);
    });
}

export function updateAgentLanguages(agentId, languages) {
  if (!agentId) return Promise.reject(new Error("Agent id is required"));
  const langs = Array.isArray(languages) ? languages : [];
  return service
    .post(`agents/${agentId}/languages`, { languages: langs })
    .then((res) => res.data)
    .catch((error) => {
      let msg = "Failed to update agent languages.";
      if (error.response?.data?.message) msg = error.response.data.message;
      throw new Error(msg);
    });
}

export function createAgent(payload) {
  const email = String(Cookies.get("email") || "").trim().toLowerCase();
  const limitCheck =
    email === "jaiswalstores001@gmail.com"
      ? service
          .get("voice-perplexity-agents", { headers: { Accept: "application/json" } })
          .then((res) => {
            const body = res?.data ?? {};
            const list = Array.isArray(body.data) ? body.data : Array.isArray(body) ? body : [];
            if (list.length >= 1) {
              throw new Error("This account can create only one agent.");
            }
          })
      : Promise.resolve();

  return limitCheck.then(() =>
    service
      .post("agents", payload)
      .then((res) => res.data)
      .catch((error) => {
        console.error("❌ createAgent failed:", error);
        let msg = "Failed to create agent.";
        if (error.response?.data?.message) msg = error.response.data.message;
        if (error?.message === "This account can create only one agent.") msg = error.message;
        throw new Error(msg);
      })
  );
}

export function updateAgent(agentId, payload) {
  if (!agentId) return Promise.reject(new Error("Agent id is required"));
  const body = {
    agent_id: String(agentId),
    ...(payload?.welcome_message !== undefined && {
      welcome_message: payload.welcome_message,
    }),
    ...(payload?.name !== undefined && { name: payload.name }),
    ...(payload?.body !== undefined && { body: payload.body }),
  };
  return service
    .post("agents-update", body)
    .then((res) => res.data)
    .catch((error) => {
      console.error("❌ updateAgent failed:", error);
      let msg = "Failed to update agent.";
      if (error.response?.data?.message) msg = error.response.data.message;
      throw new Error(msg);
    });
}

export function startAgentTopic(payload) {
  return service
    .post("start", payload)
    .then((res) => res.data)
    .catch((error) => {
      console.error("❌ start failed:", error);
      let msg = "Failed to start topic.";
      if (error.response?.data?.message) msg = error.response.data.message;
      throw new Error(msg);
    });
}

export function sendAgentChatMessage(payload) {
  return service
    .post("chat", payload)
    .then((res) => res.data)
    .catch((error) => {
      console.error("❌ chat failed:", error);
      let msg = "Failed to send chat message.";
      if (error.response?.data?.message) msg = error.response.data.message;
      throw new Error(msg);
    });
}

export function generateAgentFaq(payload) {
  return service
    .post("generate", payload)
    .then((res) => res.data)
    .catch((error) => {
      console.error("❌ generate failed:", error);
      let msg = "Failed to generate FAQ.";
      if (error.response?.data?.message) msg = error.response.data.message;
      throw new Error(msg);
    });
}




// API to send Omni Call
export function sendOmniCall(payload) {
  return service
    .post("omni/call", payload)
    .then((res) => res.data)
    .catch((error) => {
      console.error("❌ sendOmniCall failed:", error);
      let errorMessage = "Failed to send Omni call.";
      if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      }
      throw new Error(errorMessage);
    });
}

export function runOmniFlow(payload) {
  return service
    .post("run-omni-flow", payload)
    .then((res) => res.data)
    .catch((error) => {
      console.error("❌ run-omni-flow failed:", error);
      let errorMessage = "Failed to run omni flow.";
      if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      }
      throw new Error(errorMessage);
    });
}

export function runOmniFlowComplete(payload) {
  return service
    .post("run-omni-flow-complete", payload)
    .then((res) => res.data)
    .catch((error) => {
      console.error("❌ run-omni-flow-complete failed:", error);
      let errorMessage = "Failed to complete omni flow.";
      if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      }
      throw new Error(errorMessage);
    });
}


// in hooks/useAuth.js (or wherever you keep those functions)
export function downloadTemplateExcel() {
  return service
    .get("email-template-twillio-sample-excel", { responseType: "blob" })
    .then((res) => {

      const contentDisposition = res.headers["content-disposition"] || "";
      let filename = "call_template_demo.xlsx";
      const match = /filename\*?=(?:UTF-8'')?["']?([^;"']+)/i.exec(contentDisposition);
      if (match && match[1]) {
        filename = decodeURIComponent(match[1]);
      }
      return { blob: res.data, filename };
    })
    .catch((error) => {
      console.error("❌ downloadTemplateExcel failed:", error);
      let msg = "Failed to download template";
      if (error.response?.data?.message) msg = error.response.data.message;
      throw new Error(msg);
    });
}

export function generateSpeech(payload) {
  return service
    .post("elevenlabs/generate-speech", payload)
    .then((res) => res.data)
    .catch((error) => {
      console.error("❌ generateSpeech failed:", error);
      let msg = "Failed to generate speech/text.";
      if (error.response?.data?.message) msg = error.response.data.message;
      throw new Error(msg);
    });
}

export function getCallLogss(page = 1, signup_data) {
  return service
    .get("calls-logs", {
      params: {
        page,
        ...(signup_data === 0 || signup_data === "0" || signup_data === 1 || signup_data === "1"
          ? { signup_data }
          : {}),
      },
      headers: { Authorization: `Bearer ${Cookies.get("CallingAgent")}` },
    })
    .then((res) => res.data)
    .catch((error) => {
      console.error("❌ Failed to fetch Call Logs:", error);
      let errorMessage = "Failed to fetch Call Logs";
      if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      }
      throw new Error(errorMessage);
    });
}


export function getCallTranscript(logId) {
  return service
    .get(`ai-call/transcript/${logId}`, {
      headers: { Authorization: `Bearer ${Cookies.get("CallingAgent")}` },
    })
    .then((res) => res.data)
    .catch((error) => {
      console.error("❌ Failed to fetch call transcript:", error);
      let msg = "Failed to fetch transcript.";
      if (error.response?.data?.message) msg = error.response.data.message;
      throw new Error(msg);
    });
}

export function generateExcelSheet(callSids) {
  return service
    .post("generate-excel-sheet",
      { call_sids: callSids },
      {
        headers: {
          Authorization: `Bearer ${Cookies.get("CallingAgent")}`,
          'Content-Type': 'application/json'
        }
      }
    )
    .then((res) => res.data)
    .catch((error) => {
      console.error("❌ generateExcelSheet failed:", error);
      let errorMessage = "Failed to generate Excel file.";
      if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      }
      throw new Error(errorMessage);
    });
}


export function getAllUsers() {
  return service
    .get("all-users")
    .then((res) => {
      const out = Array.isArray(res?.data) ? res.data : res?.data?.data || [];
      return out;
    })
    .catch((error) => {
      console.error("❌ Failed to fetch all-users:", error);
      let msg = "Failed to fetch users.";
      if (error.response?.data?.message) msg = error.response.data.message;
      throw new Error(msg);
    });
}


export function getAgentWhatsappConnect() {
  return service
    .get("agent-whatsapp-connect")
    .then((res) => {
      const out = Array.isArray(res?.data) ? res.data : res?.data?.data || [];
      return out;
    })
    .catch((error) => {
      console.error("❌ Failed to fetch agent-whatsapp-connect:", error);
      let msg = "Failed to fetch agent WhatsApp connections.";
      if (error.response?.data?.message) msg = error.response.data.message;
      throw new Error(msg);
    });
}



export function getEmailTemplates() {
  return service
    .get("email-template-twilio")
    .then((res) => {
      if (res?.data?.data) return res.data.data;
      return Array.isArray(res?.data) ? res.data : res?.data || [];
    })
    .catch((error) => {
      console.error("❌ Failed to fetch email-template-twilio:", error);
      let msg = "Failed to fetch email templates.";
      if (error.response?.data?.message) msg = error.response.data.message;
      throw new Error(msg);
    });
}


export function createAgentWhatsappConnect(payload) {
  return service
    .post("agent-whatsapp-connect", payload)
    .then((res) => res.data)
    .catch((error) => {
      console.error("❌ Failed to create agent-whatsapp-connect:", error);
      let msg = "Failed to create connection.";
      if (error.response?.data?.message) msg = error.response.data.message;
      throw new Error(msg);
    });
}

// GET single connection
export function getAgentWhatsappConnectById(id) {
  return service
    .get(`agent-whatsapp-connect/${id}`)
    .then((res) => {
      // backend returns { status: true, data: { ... } } or the object directly
      if (res?.data?.data) return res.data.data;
      return res?.data || {};
    })
    .catch((error) => {
      console.error("❌ Failed to fetch agent-whatsapp-connect/:id", error);
      let msg = "Failed to fetch connection.";
      if (error.response?.data?.message) msg = error.response.data.message;
      throw new Error(msg);
    });
}

// UPDATE (note: you said POST agent-whatsapp-connect/:id for update)
export function updateAgentWhatsappConnect(id, payload) {
  return service
    .post(`agent-whatsapp-connect/${id}`, payload)
    .then((res) => res.data)
    .catch((error) => {
      console.error("❌ Failed to update agent-whatsapp-connect/:id", error);
      let msg = "Failed to update connection.";
      if (error.response?.data?.message) msg = error.response.data.message;
      throw new Error(msg);
    });
}

// DELETE
export function deleteAgentWhatsappConnect(id) {
  return service
    .delete(`agent-whatsapp-connect/${id}`)
    .then((res) => res.data)
    .catch((error) => {
      console.error("❌ Failed to delete agent-whatsapp-connect/:id", error);
      let msg = "Failed to delete connection.";
      if (error.response?.data?.message) msg = error.response.data.message;
      throw new Error(msg);
    });
}


export function createEmailTemplate(payload) {
  return service
    .post("email-template-twilio", payload)
    .then((res) => {
      // If API returns created object under data.data or data, return that.
      if (res?.data?.data) return res.data.data;
      if (res?.data) return res.data;
      return res;
    })
    .catch((error) => {
      console.error("❌ Failed to create email-template-twilio:", error);
      // try to extract useful message
      let msg = "Failed to create email template.";
      if (error.response?.data?.message) msg = error.response.data.message;
      else if (error.response?.data) msg = JSON.stringify(error.response.data);
      throw new Error(msg);
    });
}


// useAut
export function updateEmailTemplate(id, payload) {
  if (!id) return Promise.reject(new Error("Missing template id"));
  return service
    .post(`email-template-twilio/${id}`, payload)
    .then((res) => {

      if (res?.data?.data) return res.data.data;
      return res?.data ?? res;
    })
    .catch((error) => {
      console.error(`❌ Failed to update email-template-twilio/${id}:`, error);
      let msg = "Failed to update email template.";
      if (error.response?.data?.message) msg = error.response.data.message;
      throw new Error(msg);
    });
}


export function submitWhatsappTemplateScript(templateId, { static_script }) {
  return service
    .post(`twilio/wa/templates/submit/${templateId}`, { static_script })
    .then((res) => res.data)
    .catch((error) => {
      let msg = "Failed to update WhatsApp template";
      if (error?.response?.data?.message) msg = error.response.data.message;
      throw new Error(msg);
    });
}


