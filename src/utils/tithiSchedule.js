import Cookies from "js-cookie";

export const TITHI_WEEKDAYS = [
  { key: "monday", label: "Monday", short: "Mon" },
  { key: "tuesday", label: "Tuesday", short: "Tue" },
  { key: "wednesday", label: "Wednesday", short: "Wed" },
  { key: "thursday", label: "Thursday", short: "Thu" },
  { key: "friday", label: "Friday", short: "Fri" },
  { key: "saturday", label: "Saturday", short: "Sat" },
  { key: "sunday", label: "Sunday", short: "Sun" },
];

export function defaultTithiSchedule() {
  const days = {};
  for (const { key } of TITHI_WEEKDAYS) {
    days[key] = {
      isWeeklyOff: key === "sunday",
      start: "09:00",
      end: "18:00",
    };
  }
  return { days, holidays: [] };
}

export function tithiScheduleStorageKey() {
  const email = String(Cookies.get("email") || "").trim().toLowerCase();
  const userId = String(Cookies.get("user_id") || Cookies.get("userid") || "").trim();
  const suffix = userId || email || "guest";
  return `tithi_ai_schedule_${suffix}`;
}

export function loadTithiScheduleFromStorage() {
  try {
    const raw = localStorage.getItem(tithiScheduleStorageKey());
    if (!raw) return defaultTithiSchedule();
    const parsed = JSON.parse(raw);
    return normalizeTithiSchedule(parsed);
  } catch {
    return defaultTithiSchedule();
  }
}

export function saveTithiScheduleToStorage(schedule) {
  localStorage.setItem(tithiScheduleStorageKey(), JSON.stringify(normalizeTithiSchedule(schedule)));
}

export function normalizeTithiSchedule(input) {
  const base = defaultTithiSchedule();
  if (!input || typeof input !== "object") return base;

  const days = { ...base.days };
  if (input.days && typeof input.days === "object") {
    for (const { key } of TITHI_WEEKDAYS) {
      const row = input.days[key];
      if (!row || typeof row !== "object") continue;
      days[key] = {
        isWeeklyOff: Boolean(row.isWeeklyOff),
        start: String(row.start || "09:00").slice(0, 5),
        end: String(row.end || "18:00").slice(0, 5),
      };
    }
  }

  let holidays = [];
  if (Array.isArray(input.holidays)) {
    holidays = input.holidays
      .map((h) => ({
        date: String(h?.date || "").slice(0, 10),
        name: String(h?.name || "").trim(),
      }))
      .filter((h) => /^\d{4}-\d{2}-\d{2}$/.test(h.date));
  }

  return { days, holidays };
}

export function extractScheduleFromApiResponse(res) {
  const raw =
    res?.data?.schedule ??
    res?.data ??
    res?.schedule ??
    res;
  if (raw && typeof raw === "object" && (raw.days || raw.holidays)) {
    return normalizeTithiSchedule(raw);
  }
  return null;
}
