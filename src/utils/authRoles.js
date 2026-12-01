import Cookies from "js-cookie";

export const PARAG_ADMIN_EMAIL = "paragshah.devac@gmail.com";

export function getCookieRole() {
  return String(Cookies.get("role") || "").trim().toLowerCase();
}

export function normalizeRole(role) {
  return String(role || "")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "");
}

export function isAdminRole(role = getCookieRole()) {
  const raw = String(role || "").trim().toLowerCase();
  if (!raw) return false;
  if (raw === "admin") return true;
  return raw.split(/[,|/\s]+/).filter(Boolean).includes("admin");
}

export function isChannelPartnerRole(role = getCookieRole()) {
  return normalizeRole(role) === "channelpartner";
}

/** Roles that must have an assigned number; admin may use the default Plivo caller ID. */
export function mustHaveAssignedNumberToCall(role = getCookieRole()) {
  const r = normalizeRole(role);
  return r === "salesperson" || r === "csi" || r === "channelpartner";
}

export function isSalesPersonRole(role = getCookieRole()) {
  const r = normalizeRole(role);
  return r === "salesperson" || r === "csi";
}

/** CSI is the same as salesperson. Also treats other non-admin/non-ASA twilio_user=0 roles as salesperson. */
export function isSalesPersonLike(role = getCookieRole(), twilioUser) {
  const r = normalizeRole(role);
  if (r === "admin" || r === "channelpartner") return false;
  if (isSalesPersonRole(r)) return true;
  const twilio =
    twilioUser != null
      ? Number(twilioUser)
      : Number(Cookies.get("twilio_user") || "0");
  return twilio === 0;
}

export function isChannelPartnerOrCsiRole(role = getCookieRole()) {
  return isChannelPartnerRole(role);
}

export function canAccessBdeAgentsPage(role = getCookieRole()) {
  const r = normalizeRole(role);
  const email = String(Cookies.get("email") || "").trim().toLowerCase();
  return r === "admin" && email === PARAG_ADMIN_EMAIL;
}

export function isParagAdminUser() {
  const email = String(Cookies.get("email") || "").trim().toLowerCase();
  return isAdminRole() && email === PARAG_ADMIN_EMAIL;
}

export function canAccessPlanManagement() {
  return isParagAdminUser();
}

export function canAccessSalesCsiNetwork() {
  return isParagAdminUser() || isSalesPersonRole();
}

export function canAccessChannelPartnerP100(role = getCookieRole()) {
  return isChannelPartnerRole(role);
}

export function canAccessAdminP100(role = getCookieRole()) {
  return isAdminRole(role);
}

export function canAccessCsiP100(role = getCookieRole()) {
  return normalizeRole(role) === "csi";
}

const REDJINNI_QR_EMAILS = new Set([
  "jaiswalstores001@gmail.com",
  "mishravimlendu99@gmail.com",
]);

export function canAccessRedjinniQr(email) {
  const value = String(email ?? Cookies.get("email") ?? "")
    .trim()
    .toLowerCase();
  return REDJINNI_QR_EMAILS.has(value);
}
