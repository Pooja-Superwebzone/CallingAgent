import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { getTithiSchedule, saveTithiSchedule } from "../../hooks/useAuth";
import {
  TITHI_WEEKDAYS,
  defaultTithiSchedule,
  extractScheduleFromApiResponse,
  loadTithiScheduleFromStorage,
  saveTithiScheduleToStorage,
} from "../../utils/tithiSchedule";

const TITHI_PLANS = [
  {
    id: "six_month",
    title: "6 Month Tithi AI",
    subtitle: "500 minutes talktime",
    tab: "six_month",
    minutes: 500,
    duration: "6 months",
    original: "₹ 7,500/-",
    price: "₹ 6,999/-",
    off: 7,
  },
  {
    id: "one_year",
    title: "1 Year Tithi AI",
    subtitle: "1000+ minutes talktime",
    tab: "one_year",
    minutes: 1000,
    duration: "12 months",
    original: "₹ 15,000/-",
    price: "₹ 13,500/-",
    off: 10,
  },
];

function formatHolidayLabel(dateStr) {
  try {
    const d = new Date(`${dateStr}T12:00:00`);
    return d.toLocaleDateString("en-IN", {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return dateStr;
  }
}

export default function TithiAiPage() {
  const navigate = useNavigate();
  const [schedule, setSchedule] = useState(defaultTithiSchedule);
  const [loadingSchedule, setLoadingSchedule] = useState(true);
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [scheduleTab, setScheduleTab] = useState("availability");
  const [holidayDate, setHolidayDate] = useState("");
  const [holidayName, setHolidayName] = useState("");

  const weeklyOffKeys = useMemo(
    () =>
      TITHI_WEEKDAYS.filter(({ key }) => schedule.days[key]?.isWeeklyOff).map(
        ({ key }) => key
      ),
    [schedule.days]
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoadingSchedule(true);
      try {
        const res = await getTithiSchedule();
        const fromApi = extractScheduleFromApiResponse(res);
        if (!cancelled && fromApi) {
          setSchedule(fromApi);
          saveTithiScheduleToStorage(fromApi);
        } else if (!cancelled) {
          setSchedule(loadTithiScheduleFromStorage());
        }
      } catch {
        if (!cancelled) setSchedule(loadTithiScheduleFromStorage());
      } finally {
        if (!cancelled) setLoadingSchedule(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const setDayField = useCallback((dayKey, field, value) => {
    setSchedule((prev) => ({
      ...prev,
      days: {
        ...prev.days,
        [dayKey]: {
          ...prev.days[dayKey],
          [field]: value,
        },
      },
    }));
  }, []);

  const toggleWeeklyOff = useCallback((dayKey) => {
    setSchedule((prev) => {
      const current = prev.days[dayKey];
      return {
        ...prev,
        days: {
          ...prev.days,
          [dayKey]: {
            ...current,
            isWeeklyOff: !current.isWeeklyOff,
          },
        },
      };
    });
  }, []);

  const addHoliday = () => {
    const date = holidayDate.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      toast.error("Pick a valid holiday date.");
      return;
    }
    if (schedule.holidays.some((h) => h.date === date)) {
      toast.error("This date is already listed as a holiday.");
      return;
    }
    setSchedule((prev) => ({
      ...prev,
      holidays: [
        ...prev.holidays,
        { date, name: holidayName.trim() },
      ].sort((a, b) => a.date.localeCompare(b.date)),
    }));
    setHolidayDate("");
    setHolidayName("");
    toast.success("Holiday added. Click Save schedule to keep changes.");
  };

  const removeHoliday = (date) => {
    setSchedule((prev) => ({
      ...prev,
      holidays: prev.holidays.filter((h) => h.date !== date),
    }));
  };

  const validateSchedule = () => {
    for (const { key, label } of TITHI_WEEKDAYS) {
      const row = schedule.days[key];
      if (row.isWeeklyOff) continue;
      if (!row.start || !row.end) {
        toast.error(`Set start and end time for ${label}.`);
        return false;
      }
      if (row.start >= row.end) {
        toast.error(`${label}: end time must be after start time.`);
        return false;
      }
    }
    return true;
  };

  const handleSaveSchedule = async () => {
    if (!validateSchedule()) return;
    setSavingSchedule(true);
    saveTithiScheduleToStorage(schedule);
    try {
      await saveTithiSchedule(schedule);
      toast.success("Schedule saved.");
    } catch (err) {
      toast.success("Schedule saved on this device.");
      console.warn("Tithi schedule API save failed:", err?.message);
    } finally {
      setSavingSchedule(false);
    }
  };

  const buyPlan = (plan) => {
    navigate(`/minutes?tab=${plan.tab}&minutes=${plan.minutes}`);
  };

  const scheduleTabs = [
    { id: "availability", label: "Availability" },
    { id: "weekly_off", label: "Weekly off" },
    { id: "holidays", label: "Holidays" },
  ];

  return (
    <div className="p-4 sm:p-6">
      <div className="mx-auto max-w-6xl space-y-10">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 border border-indigo-100">
            Coming soon
          </div>
          <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            Tithi AI
          </h1>
          <p className="text-slate-600 mt-1">
            Configure when Tithi AI is available, weekly off days, and holidays. Talktime plans are below.
          </p>
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="border-b border-slate-100 px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Working schedule</h2>
              <p className="text-sm text-slate-600 mt-0.5">
                Controls when automated Tithi AI sessions can run.
              </p>
            </div>
            <button
              type="button"
              onClick={handleSaveSchedule}
              disabled={savingSchedule || loadingSchedule}
              className="shrink-0 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {savingSchedule ? "Saving…" : "Save schedule"}
            </button>
          </div>

          <div className="flex flex-wrap gap-1 border-b border-slate-100 px-4 sm:px-6 pt-3">
            {scheduleTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setScheduleTab(tab.id)}
                className={`rounded-t-lg px-4 py-2 text-sm font-semibold transition ${
                  scheduleTab === tab.id
                    ? "bg-indigo-50 text-indigo-700 border border-b-0 border-indigo-100"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="p-4 sm:p-6">
            {loadingSchedule ? (
              <p className="text-sm text-slate-500">Loading schedule…</p>
            ) : scheduleTab === "availability" ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] text-sm">
                  <thead>
                    <tr className="text-left text-slate-500 border-b border-slate-100">
                      <th className="pb-3 font-semibold">Day</th>
                      <th className="pb-3 font-semibold">Status</th>
                      <th className="pb-3 font-semibold">Start</th>
                      <th className="pb-3 font-semibold">End</th>
                    </tr>
                  </thead>
                  <tbody>
                    {TITHI_WEEKDAYS.map(({ key, label }) => {
                      const row = schedule.days[key];
                      const off = row.isWeeklyOff;
                      return (
                        <tr key={key} className="border-b border-slate-50">
                          <td className="py-3 font-medium text-slate-800">{label}</td>
                          <td className="py-3">
                            {off ? (
                              <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 border border-amber-100">
                                Weekly off
                              </span>
                            ) : (
                              <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 border border-emerald-100">
                                Available
                              </span>
                            )}
                          </td>
                          <td className="py-3">
                            <input
                              type="time"
                              value={row.start}
                              disabled={off}
                              onChange={(e) => setDayField(key, "start", e.target.value)}
                              className="rounded-lg border border-slate-200 px-2 py-1.5 disabled:bg-slate-50 disabled:text-slate-400"
                            />
                          </td>
                          <td className="py-3">
                            <input
                              type="time"
                              value={row.end}
                              disabled={off}
                              onChange={(e) => setDayField(key, "end", e.target.value)}
                              className="rounded-lg border border-slate-200 px-2 py-1.5 disabled:bg-slate-50 disabled:text-slate-400"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <p className="mt-3 text-xs text-slate-500">
                  Times use your local timezone. Weekly off days are set under the Weekly off tab.
                </p>
              </div>
            ) : null}

            {!loadingSchedule && scheduleTab === "weekly_off" ? (
              <div>
                <p className="text-sm text-slate-600 mb-4">
                  Select days when Tithi AI should not run. Selected:{" "}
                  <span className="font-semibold text-slate-800">
                    {weeklyOffKeys.length
                      ? TITHI_WEEKDAYS.filter(({ key }) => weeklyOffKeys.includes(key))
                          .map(({ label }) => label)
                          .join(", ")
                      : "None"}
                  </span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {TITHI_WEEKDAYS.map(({ key, short, label }) => {
                    const active = schedule.days[key].isWeeklyOff;
                    return (
                      <button
                        key={key}
                        type="button"
                        title={label}
                        onClick={() => toggleWeeklyOff(key)}
                        className={`min-w-[4.5rem] rounded-xl border px-4 py-3 text-sm font-semibold transition ${
                          active
                            ? "border-amber-300 bg-amber-50 text-amber-900"
                            : "border-slate-200 bg-white text-slate-700 hover:border-indigo-200 hover:bg-indigo-50"
                        }`}
                      >
                        {short}
                        {active ? (
                          <span className="block text-[10px] font-normal mt-0.5 opacity-80">Off</span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {!loadingSchedule && scheduleTab === "holidays" ? (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row gap-3 sm:items-end">
                  <div className="flex-1">
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Holiday date
                    </label>
                    <input
                      type="date"
                      value={holidayDate}
                      onChange={(e) => setHolidayDate(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="flex-1">
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Name (optional)
                    </label>
                    <input
                      type="text"
                      value={holidayName}
                      onChange={(e) => setHolidayName(e.target.value)}
                      placeholder="e.g. Diwali, Company off"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={addHoliday}
                    className="rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-700"
                  >
                    Add holiday
                  </button>
                </div>

                {schedule.holidays.length === 0 ? (
                  <p className="text-sm text-slate-500 rounded-xl border border-dashed border-slate-200 p-6 text-center">
                    No holidays added yet.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 overflow-hidden">
                    {schedule.holidays.map((h) => (
                      <li
                        key={h.date}
                        className="flex items-center justify-between gap-3 px-4 py-3 bg-white"
                      >
                        <div>
                          <p className="font-medium text-slate-900">
                            {formatHolidayLabel(h.date)}
                          </p>
                          {h.name ? (
                            <p className="text-sm text-slate-500">{h.name}</p>
                          ) : null}
                        </div>
                        <button
                          type="button"
                          onClick={() => removeHoliday(h.date)}
                          className="text-sm font-semibold text-red-600 hover:text-red-700"
                        >
                          Remove
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : null}
          </div>
        </section>

        <section>
          <h2 className="text-lg font-bold text-slate-900 mb-4">Talktime plans</h2>
          <div className="grid gap-6 grid-cols-1 sm:grid-cols-2 xl:grid-cols-4">
            {TITHI_PLANS.map((plan) => (
              <button
                key={plan.id}
                type="button"
                onClick={() => buyPlan(plan)}
                className="group relative flex min-h-[320px] w-full flex-col rounded-3xl border border-slate-200 bg-white p-6 text-left text-slate-900 shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
              >
                {plan.off ? (
                  <div className="absolute -top-2 -right-2 z-10">
                    <span className="bg-red-500 text-white px-3 py-1 rounded-full text-xs font-bold shadow-lg">
                      {plan.off}% OFF
                    </span>
                  </div>
                ) : null}

                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="flex-1">
                    <h3 className="text-lg font-semibold leading-tight">{plan.title}</h3>
                    <span className="inline-block mt-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 border border-indigo-100">
                      {plan.duration}
                    </span>
                  </div>
                </div>

                <p className="mt-2 text-sm text-slate-600 min-h-[20px]">{plan.subtitle}</p>

                <div className="mt-4 flex items-baseline justify-between">
                  <div className="flex flex-col">
                    <span className="text-sm line-through text-slate-400">{plan.original}</span>
                    <span className="text-2xl font-extrabold">{plan.price}</span>
                  </div>
                  <span className="text-sm text-slate-500">+GST</span>
                </div>

                <p className="mt-3 text-sm text-slate-600">
                  Selected minutes:{" "}
                  <span className="font-semibold text-slate-900">
                    {plan.minutes.toLocaleString("en-IN")}
                  </span>
                </p>

                <div className="mt-auto">
                  <div className="inline-flex w-full justify-center rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow transition hover:bg-indigo-700">
                    Buy Plan
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
