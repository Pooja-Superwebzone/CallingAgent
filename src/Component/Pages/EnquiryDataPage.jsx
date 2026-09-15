import React, { useEffect, useMemo, useState } from "react";
import Cookies from "js-cookie";
import toast from "react-hot-toast";
import { getAllEnquiries } from "./enquiryShared";

const PARAG_ADMIN_EMAIL = "paragshah.devac@gmail.com";

function getAssignedUser(row) {
  const user = row?.assigned_user || row?.assignedUser || null;
  const name =
    user?.name ||
    row?.assign_to_name ||
    row?.assigned_to_name ||
    "";
  const email = user?.email || "";
  const contact = user?.contact_no || user?.contact_number || user?.phone || "";
  const role = user?.role || "";
  const id = user?.id ?? row?.assign_to ?? "";

  if (!name && !email && !contact && !id) return null;
  return { id, name: name || "-", email, contact, role };
}

function formatDate(value) {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export default function EnquiryDataPage() {
  const role = String(Cookies.get("role") || "").trim().toLowerCase();
  const email = String(Cookies.get("email") || "").trim().toLowerCase();
  const canAccess = role === "admin" && email === PARAG_ADMIN_EMAIL;

  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState([]);
  const [q, setQ] = useState("");

  const fetchRows = async () => {
    setLoading(true);
    try {
      const list = await getAllEnquiries();
      setRows(Array.isArray(list) ? list : []);
    } catch (e) {
      toast.error(e?.message || "Failed to load enquiries");
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!canAccess) return;
    fetchRows();
  }, [canAccess]);

  const filtered = useMemo(() => {
    const term = String(q || "").trim().toLowerCase();
    if (!term) return rows;
    return rows.filter((r) => {
      const name = String(r?.name ?? "").toLowerCase();
      const mail = String(r?.email ?? "").toLowerCase();
      const contact = String(r?.contact_number ?? r?.contact ?? r?.phone ?? "");
      const state = String(r?.state ?? r?.location ?? "").toLowerCase();
      const assigned = getAssignedUser(r);
      const assignedText = [
        assigned?.name,
        assigned?.email,
        assigned?.contact,
        assigned?.role,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return (
        name.includes(term) ||
        mail.includes(term) ||
        contact.includes(term) ||
        state.includes(term) ||
        assignedText.includes(term)
      );
    });
  }, [q, rows]);

  if (!canAccess) {
    return <div className="p-6 text-sm text-slate-700">Unauthorized</div>;
  }

  return (
    <div className="p-4 sm:p-6">
      <div className="mx-auto max-w-7xl">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-100 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
              Admin
            </div>
            <h2 className="mt-2 text-2xl font-extrabold text-gray-800 sm:text-3xl">
              Enquiry data
            </h2>
            <p className="mt-1 text-sm text-gray-600">
              Guest enquiry submissions from the landing popup and enquiry page.
            </p>
          </div>

          <div className="flex w-full flex-col gap-2 sm:w-[480px] sm:flex-row sm:items-end">
            <div className="flex-1">
              <label className="mb-1 block text-xs font-semibold text-gray-600">
                Search (name / email / contact / state / assigned user)
              </label>
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                className="w-full rounded-xl border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-200"
                placeholder="Search..."
              />
            </div>
            <button
              type="button"
              onClick={fetchRows}
              disabled={loading}
              className="rounded-xl bg-gray-200 px-4 py-2 text-sm font-semibold hover:bg-gray-300 disabled:opacity-60"
            >
              {loading ? "Refreshing..." : "Refresh"}
            </button>
          </div>
        </div>

        <div className="w-full overflow-x-auto rounded-2xl bg-white shadow">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-100 text-left text-gray-600">
              <tr>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Contact number</th>
                <th className="px-4 py-3">State</th>
                <th className="px-4 py-3">Assigned user</th>
                <th className="px-4 py-3">Created</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td className="px-4 py-6 text-center text-gray-500" colSpan={7}>
                    Loading…
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td className="px-4 py-6 text-center text-gray-500" colSpan={7}>
                    No enquiry records found
                  </td>
                </tr>
              ) : (
                filtered.map((r, idx) => {
                  const id = r?.id ?? idx + 1;
                  const assigned = getAssignedUser(r);
                  return (
                    <tr
                      key={String(id)}
                      className="border-b text-gray-700 last:border-b-0 hover:bg-gray-50"
                    >
                      <td className="px-4 py-3">{id}</td>
                      <td className="px-4 py-3">{r?.name ?? "-"}</td>
                      <td className="px-4 py-3 break-words">{r?.email ?? "-"}</td>
                      <td className="px-4 py-3">
                        {r?.contact_number ?? r?.contact ?? r?.phone ?? "-"}
                      </td>
                      <td className="px-4 py-3">{r?.state ?? r?.location ?? "-"}</td>
                      <td className="px-4 py-3">
                        {assigned ? (
                          <div>
                            <div className="font-semibold">{assigned.name}</div>
                            {assigned.email ? (
                              <div className="break-words text-xs text-gray-500">{assigned.email}</div>
                            ) : null}
                            {assigned.contact ? (
                              <div className="text-xs text-gray-500">{assigned.contact}</div>
                            ) : null}
                            {assigned.role ? (
                              <div className="text-xs capitalize text-gray-500">{assigned.role}</div>
                            ) : null}
                          </div>
                        ) : (
                          "-"
                        )}
                      </td>
                      <td className="px-4 py-3">{formatDate(r?.created_at ?? r?.createdAt)}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
