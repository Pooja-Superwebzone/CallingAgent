import React, { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "react-hot-toast";
import { getTithiSchedules } from "../../hooks/useAuth";

function pad2(n) {
  return String(n).padStart(2, "0");
}

function defaultMonthRange() {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const lastDay = new Date(y, m + 1, 0).getDate();
  return {
    date_from: `${y}-${pad2(m + 1)}-01`,
    date_to: `${y}-${pad2(m + 1)}-${pad2(lastDay)}`,
  };
}

function formatDateTime(value) {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString();
}

function formatScheduleTime(value) {
  if (!value) return "-";
  const s = String(value).trim();
  const match = s.match(/^(\d{1,2}:\d{2})/);
  if (match) return match[1];
  const d = new Date(s);
  if (!Number.isNaN(d.getTime())) {
    return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  }
  return s;
}

function extractScheduleRows(payload) {
  if (!payload) return { rows: [], meta: null, message: "" };

  const message = String(payload?.message || "").trim();
  const ok = typeof payload?.status === "boolean" ? payload.status : null;

  const paginatedBlock =
    payload?.data && typeof payload.data === "object" && !Array.isArray(payload.data)
      ? payload.data
      : null;

  const listCandidates = [
    paginatedBlock?.data,
    payload?.data?.data,
    payload?.data,
    payload?.results,
    payload?.schedules,
  ];
  const rawList = listCandidates.find((x) => Array.isArray(x)) || [];

  const rows = rawList.map((item, i) => ({
    id: item?.id ?? i,
    name: item?.name ?? "",
    contact_no: item?.contact_no ?? item?.contactNo ?? "",
    reason: item?.reason ?? "",
    schedule_date: item?.schedule_date ?? item?.scheduleDate ?? "",
    schedule_time: formatScheduleTime(
      item?.schedule_time ?? item?.scheduleTime ?? ""
    ),
    scheduled_at: item?.scheduled_at ?? item?.scheduledAt ?? "",
    created_at: item?.created_at ?? item?.createdAt ?? "",
    updated_at: item?.updated_at ?? item?.updatedAt ?? "",
  }));

  const metaSource = paginatedBlock ?? payload?.meta ?? null;
  const meta =
    metaSource &&
    typeof metaSource === "object" &&
    (metaSource.current_page != null || metaSource.last_page != null)
      ? {
          current_page: Number(metaSource.current_page ?? metaSource.currentPage ?? 1),
          last_page: Number(metaSource.last_page ?? metaSource.lastPage ?? 1),
          per_page: Number(metaSource.per_page ?? metaSource.perPage ?? 15),
          total: Number(metaSource.total ?? rows.length),
        }
      : null;

  return { rows, meta, message, ok };
}

export default function TithiCalendarsPage() {
  const initialRange = useMemo(() => defaultMonthRange(), []);
  const [dateFrom, setDateFrom] = useState(initialRange.date_from);
  const [dateTo, setDateTo] = useState(initialRange.date_to);
  const [perPage, setPerPage] = useState(15);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [payload, setPayload] = useState(null);

  const parsed = useMemo(() => extractScheduleRows(payload), [payload]);

  const fetchSchedules = useCallback(async (pageOverride) => {
    if (!dateFrom || !dateTo) {
      toast.error("Select both date from and date to.");
      return;
    }
    if (dateFrom > dateTo) {
      toast.error("Date from must be on or before date to.");
      return;
    }

    const activePage = pageOverride ?? page;

    setLoading(true);
    try {
      const res = await getTithiSchedules({
        per_page: perPage,
        page: activePage,
        date_from: dateFrom,
        date_to: dateTo,
      });
      setPayload(res);
      if (res?.status === false) {
        toast.error(res?.message || "Could not load schedules.");
      }
    } catch (e) {
      toast.error(e?.message || "Failed to fetch Tithi schedules");
      setPayload(null);
    } finally {
      setLoading(false);
    }
  }, [dateFrom, dateTo, perPage, page]);

  useEffect(() => {
    fetchSchedules();
  }, [fetchSchedules]);

  const applyFilters = (e) => {
    e.preventDefault();
    setPage(1);
    fetchSchedules(1);
  };

  const lastPage = parsed.meta?.last_page || 1;
  const currentPage = parsed.meta?.current_page || page;

  return (
    <div className="p-4 sm:p-6">
      <div className="max-w-[100rem] mx-auto">
        <h2 className="text-2xl font-bold text-gray-800">Tithi Calendars</h2>
        <p className="text-sm text-slate-600 mt-1">
          Scheduled Tithi appointments from{" "}
          <code className="text-xs bg-slate-100 px-1 rounded">tithi/schedules</code>
        </p>

        <form
          onSubmit={applyFilters}
          className="mt-5 flex flex-wrap items-end gap-3 rounded-2xl bg-white shadow p-4 sm:p-5"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Date from
            </label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Date to
            </label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Per page
            </label>
            <select
              value={perPage}
              onChange={(e) => {
                setPerPage(Number(e.target.value));
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            >
              {[15, 25, 50, 100].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {loading ? "Loading…" : "Apply filters"}
          </button>
        </form>

        <div className="mt-5 rounded-2xl bg-white shadow p-4 sm:p-6 overflow-x-auto">
          <table className="min-w-[1200px] w-full text-sm">
            <thead className="bg-slate-50 text-left text-slate-600">
              <tr>
                <th className="px-3 py-3 font-semibold">Name</th>
                <th className="px-3 py-3 font-semibold">Contact No</th>
                <th className="px-3 py-3 font-semibold">Reason</th>
                <th className="px-3 py-3 font-semibold">Schedule date</th>
                <th className="px-3 py-3 font-semibold">Schedule time</th>
                <th className="px-3 py-3 font-semibold">Scheduled at</th>
                <th className="px-3 py-3 font-semibold">Created at</th>
                <th className="px-3 py-3 font-semibold">Updated at</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr className="border-t border-slate-100">
                  <td colSpan={9} className="px-4 py-8 text-slate-600">
                    Loading schedules…
                  </td>
                </tr>
              ) : parsed.ok === false ? (
                <tr className="border-t border-slate-100">
                  <td colSpan={9} className="px-4 py-8">
                    <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-800">
                      {parsed.message || "No schedules found."}
                    </div>
                  </td>
                </tr>
              ) : parsed.rows.length ? (
                parsed.rows.map((r) => (
                  <tr key={r.id} className="border-t border-slate-100 text-slate-800">
                    <td className="px-3 py-3">{r.name || "-"}</td>
                    <td className="px-3 py-3 whitespace-nowrap">{r.contact_no || "-"}</td>
                    <td className="px-3 py-3 max-w-[200px] whitespace-pre-wrap break-words">
                      {r.reason || "-"}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">{r.schedule_date || "-"}</td>
                    <td className="px-3 py-3 whitespace-nowrap">{r.schedule_time}</td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      {formatDateTime(r.scheduled_at)}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      {formatDateTime(r.created_at)}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      {formatDateTime(r.updated_at)}
                    </td>
                  </tr>
                ))
              ) : (
                <tr className="border-t border-slate-100">
                  <td colSpan={9} className="px-4 py-8 text-slate-600">
                    {parsed.message || "No schedules in this date range."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>

          {parsed.meta && lastPage > 1 ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <p className="text-sm text-slate-600">
                Page {currentPage} of {lastPage}
                {parsed.meta.total ? ` · ${parsed.meta.total} total` : ""}
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={loading || currentPage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium disabled:opacity-50"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={loading || currentPage >= lastPage}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
