import service from "./axios";
import { getApiErrorMessage } from "./assignedNumbersApi";

const json = { headers: { Accept: "application/json" } };

function unwrapList(body) {
  if (Array.isArray(body?.data)) return body.data;
  if (Array.isArray(body?.data?.data)) return body.data.data;
  if (Array.isArray(body)) return body;
  return [];
}

export function telephonyError(err, fallback) {
  return getApiErrorMessage(err, fallback);
}

export async function getTelephonyConfig() {
  const res = await service.get("telephony/config", json);
  const body = res?.data ?? {};
  return body?.data ?? body;
}

export async function fetchVobizAvailableNumbers(params = {}) {
  const res = await service.get("vobiz/available-numbers", { ...json, params });
  const body = res?.data ?? {};
  return {
    data: unwrapList(body),
    meta: body.meta ?? body?.data?.meta ?? null,
    message: body.message || "",
  };
}

export async function purchaseVobizNumber({ e164, sync_assigned = true }) {
  const res = await service.post(
    "vobiz/numbers/purchase",
    { e164, sync_assigned },
    json
  );
  return res?.data;
}

export async function fetchVobizNumbers({ sync = false } = {}) {
  const res = await service.get("vobiz/numbers", {
    ...json,
    params: sync ? { sync: 1 } : { skip_sync: 1 },
  });
  return unwrapList(res?.data);
}

export async function syncVobizNumbers() {
  const res = await service.post("vobiz/numbers/sync", {}, json);
  return res?.data;
}

export async function fetchAssignedNumbers(params = {}) {
  const res = await service.get("assigned-numbers", { ...json, params });
  const body = res?.data ?? {};
  return { data: unwrapList(body), message: body.message || "" };
}

export async function syncAssignedNumbers(telephonyProvider) {
  const res = await service.post("assigned-numbers/sync", {}, {
    ...json,
    params: telephonyProvider ? { telephony_provider: telephonyProvider } : undefined,
  });
  return res?.data;
}

export async function createManualDid({ phone_no, telephony_provider, alias }) {
  const res = await service.post(
    "assigned-numbers",
    { phone_no, telephony_provider, alias },
    json
  );
  return res?.data;
}

export function providerOf(row) {
  return (
    row?.telephony_provider ||
    row?.assignedNumber?.telephony_provider ||
    row?.assigned_number?.telephony_provider ||
    ""
  );
}
