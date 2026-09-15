import service from "../../api/axios";

export const EMPTY_ENQUIRY_FORM = {
  name: "",
  email: "",
  contact: "",
  location: "",
};

export const ENQUIRY_HAS_AUTH_KEY = "richa_has_logged_in";

export function hasEnquiryAuthHistory() {
  try {
    return localStorage.getItem(ENQUIRY_HAS_AUTH_KEY) === "1";
  } catch {
    return false;
  }
}

export function markUserHasAuthenticated() {
  try {
    localStorage.setItem(ENQUIRY_HAS_AUTH_KEY, "1");
  } catch {
    // ignore storage errors
  }
}

export const INDIAN_STATES = [
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
  "Andaman and Nicobar Islands",
  "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Jammu and Kashmir",
  "Ladakh",
  "Lakshadweep",
  "Puducherry",
];

export function digitsOnly(value) {
  return String(value || "").replace(/\D/g, "");
}

export function normalizeContactNumber(value) {
  const digits = digitsOnly(value);
  if (digits.length === 10) return digits;
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
  return "";
}

export function validateEnquiryForm(form) {
  const next = {};
  if (!form.name.trim()) next.name = "Name is required";
  if (!form.email.trim()) next.email = "Email is required";
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
    next.email = "Enter a valid email";
  }
  const contact = normalizeContactNumber(form.contact);
  if (!form.contact.trim()) next.contact = "Contact number is required";
  else if (contact.length !== 10) next.contact = "Enter a valid 10-digit number";
  if (!form.location.trim()) next.location = "State is required";
  else if (!INDIAN_STATES.includes(form.location.trim())) next.location = "Select a valid state";
  return next;
}

export function extractEnquiryError(error) {
  const data = error?.response?.data;
  if (typeof data?.message === "string" && data.message.trim()) return data.message;
  if (typeof data?.error === "string" && data.error.trim()) return data.error;
  if (data?.errors && typeof data.errors === "object") {
    const first = Object.values(data.errors).flat().find(Boolean);
    if (first) return String(first);
  }
  return error?.message || "Failed to send enquiry. Please try again.";
}

export async function submitEnquiry(form) {
  const payload = {
    name: form.name.trim(),
    email: form.email.trim(),
    contact_number: normalizeContactNumber(form.contact),
    state: form.location.trim(),
  };

  try {
    const res = await service.post("enquiries", payload);
    return res.data;
  } catch (error) {
    const status = error?.response?.status;
    if (status === 404) {
      throw new Error("Failed to send enquiry. Please try again.");
    }
    throw new Error(extractEnquiryError(error));
  }
}

export function extractEnquiryRows(payload) {
  const raw = payload?.data !== undefined ? payload.data : payload;
  if (Array.isArray(raw)) return raw;
  if (Array.isArray(raw?.data)) return raw.data;
  if (Array.isArray(raw?.data?.data)) return raw.data.data;
  if (Array.isArray(raw?.enquiries)) return raw.enquiries;
  return [];
}

export async function getAllEnquiries() {
  try {
    const res = await service.get("enquiries", { params: { all: 1 } });
    return extractEnquiryRows(res?.data);
  } catch (error) {
    throw new Error(extractEnquiryError(error));
  }
}

export const enquiryInputClass = (hasError) =>
  `mt-1 w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm outline-none transition focus:ring-2 ${
    hasError
      ? "border-rose-400 focus:border-rose-400 focus:ring-rose-100"
      : "border-slate-200 focus:border-indigo-500 focus:ring-indigo-100"
  }`;
