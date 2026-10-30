import React, { useCallback, useEffect, useState } from "react";
import { getCsiP100Network } from "../../api/p100Api";

function formatWhen(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function ActiveBadge({ active }) {
  const on = Number(active) === 1;
  return (
    <span
      className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
        on ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"
      }`}
    >
      {on ? "Active" : "Inactive"}
    </span>
  );
}

function P100Table({ records }) {
  if (!records?.length) {
    return <p className="px-3 py-3 text-sm text-slate-500">No P100 entries matched for this user.</p>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="min-w-[860px] w-full text-sm">
        <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-3 py-2">Name</th>
            <th className="px-3 py-2">Contact</th>
            <th className="px-3 py-2">Email</th>
            <th className="px-3 py-2">Location</th>
            <th className="px-3 py-2">Remarks</th>
            <th className="px-3 py-2">Created by</th>
            <th className="px-3 py-2">Created</th>
          </tr>
        </thead>
        <tbody>
          {records.map((row) => (
            <tr key={row.id} className="border-t border-slate-100">
              <td className="px-3 py-2 font-medium">{row.name || "—"}</td>
              <td className="px-3 py-2">{row.contact || "—"}</td>
              <td className="px-3 py-2">{row.email || "—"}</td>
              <td className="px-3 py-2">{row.location || "—"}</td>
              <td className="px-3 py-2">{row.remarks || "—"}</td>
              <td className="px-3 py-2">
                {row.created_by?.name || "—"}
                {row.created_by?.role ? (
                  <span className="block text-xs capitalize text-slate-500">{row.created_by.role}</span>
                ) : null}
              </td>
              <td className="px-3 py-2">{formatWhen(row.created_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function CsiP100NetworkPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [status, setStatus] = useState(0);
  const [openId, setOpenId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    setStatus(0);
    try {
      const next = await getCsiP100Network();
      setData(next || null);
    } catch (err) {
      setStatus(Number(err?.status || 0));
      setError(err?.message || "Failed to load the CSI P100 network.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const csi = data?.csi_user || {};
  const parent = data?.parent_salesperson;
  const linked = Array.isArray(data?.linked_users) ? data.linked_users : [];
  const mine = Array.isArray(data?.my_p100_records) ? data.my_p100_records : [];

  return (
    <div className="mx-auto max-w-6xl p-4 sm:p-6">
      <h1 className="text-2xl font-bold text-slate-900">P100 network</h1>
      <p className="mt-1 text-sm text-slate-600">
        Users who listed your phone as their customer care head, and the P100 records matched to them.
      </p>

      {loading ? (
        <p className="mt-6 text-sm text-slate-500">Loading...</p>
      ) : error ? (
        <div className="mt-6 rounded-xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <p>
            {status === 403
              ? "Access denied."
              : status === 422
                ? error || "Ask an admin to set a phone number on your profile."
                : error}
          </p>
          {status !== 403 ? (
            <button type="button" onClick={load} className="mt-2 font-semibold text-indigo-700">
              Try again
            </button>
          ) : null}
        </div>
      ) : (
        <>
          <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">CSI</p>
                <h2 className="mt-1 text-xl font-bold text-slate-900">{csi.name || "—"}</h2>
                <p className="text-sm text-slate-600">{csi.email || "—"}</p>
                <p className="text-sm text-slate-600">{csi.contact_no || "No phone"}</p>
              </div>
              <ActiveBadge active={csi.isActive} />
            </div>
            {parent ? (
              <p className="mt-3 text-sm text-slate-600">
                Parent salesperson: <span className="font-semibold text-slate-900">{parent.name || "—"}</span>
                {parent.contact_no ? ` · ${parent.contact_no}` : ""}
                {parent.email ? ` · ${parent.email}` : ""}
              </p>
            ) : null}
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {[
              ["Linked users", data?.linked_users_count ?? linked.length],
              ["P100 on linked users", data?.summary?.total_p100_on_linked_users ?? 0],
              ["My P100 records", data?.my_p100_records_count ?? mine.length],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border border-slate-200 bg-white px-4 py-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
                <p className="mt-1 text-2xl font-bold text-slate-900">{value}</p>
              </div>
            ))}
          </div>

          <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
            <table className="min-w-[860px] w-full text-sm">
              <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-3 py-2">Name</th>
                  <th className="px-3 py-2">Role</th>
                  <th className="px-3 py-2">Contact</th>
                  <th className="px-3 py-2">Email</th>
                  <th className="px-3 py-2">Care number</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">P100</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody>
                {linked.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-3 py-8 text-center text-slate-500">
                      No one has set your number as their customer care head.
                    </td>
                  </tr>
                ) : (
                  linked.map((user) => (
                    <React.Fragment key={user.id}>
                      <tr className="border-t border-slate-100">
                        <td className="px-3 py-2 font-medium">{user.name || "—"}</td>
                        <td className="px-3 py-2 capitalize">{user.role || "—"}</td>
                        <td className="px-3 py-2">{user.contact_no || "—"}</td>
                        <td className="px-3 py-2">{user.email || "—"}</td>
                        <td className="px-3 py-2">{user.customer_care_head_no || "—"}</td>
                        <td className="px-3 py-2">
                          <ActiveBadge active={user.isActive} />
                        </td>
                        <td className="px-3 py-2">
                          <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-700">
                            {user.p100_count ?? user.p100_records?.length ?? 0}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right">
                          <button
                            type="button"
                            onClick={() => setOpenId((current) => (current === user.id ? null : user.id))}
                            className="text-xs font-semibold text-indigo-700"
                          >
                            {openId === user.id ? "Hide" : "View P100"}
                          </button>
                        </td>
                      </tr>
                      {openId === user.id ? (
                        <tr className="bg-slate-50">
                          <td colSpan={8} className="px-3 py-3">
                            <P100Table records={user.p100_records || []} />
                          </td>
                        </tr>
                      ) : null}
                    </React.Fragment>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="mt-6">
            <h2 className="text-lg font-semibold text-slate-900">My P100 records</h2>
            <div className="mt-2 rounded-2xl border border-slate-200 bg-white">
              {mine.length === 0 ? (
                <p className="px-4 py-6 text-sm text-slate-500">You have no P100 records.</p>
              ) : (
                <P100Table records={mine} />
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
