import React, { useCallback, useEffect, useState } from "react";
import { toast } from "react-hot-toast";
import {
  createP100Record,
  getAdminCustomerCareLinked,
  getCustomerCareLinkedUsers,
  listAdminP100Records,
  listMyP100Records,
} from "../../api/p100Api";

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

function formatDateTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function formatSalesDone(value) {
  if (value === true || value === 1 || value === "1" || String(value).toLowerCase() === "yes" || String(value).toLowerCase() === "done") {
    return "Done";
  }
  if (value === false || value === 0 || value === "0" || String(value).toLowerCase() === "no" || String(value).toLowerCase() === "not") {
    return "Not done";
  }
  return value ? String(value) : "—";
}

function defaultDateTimeLocal() {
  const now = new Date();
  const offset = now.getTimezoneOffset();
  const local = new Date(now.getTime() - offset * 60_000);
  return local.toISOString().slice(0, 16);
}

function truncate(value, length = 80) {
  const text = String(value || "");
  if (!text) return "—";
  return text.length > length ? `${text.slice(0, length)}…` : text;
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

function StatusMessage({ status, message, onRetry }) {
  if (status === 403) {
    return (
      <p className="rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm text-rose-700">
        You do not have access to this page.
      </p>
    );
  }
  return (
    <div className="rounded-xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm text-amber-800">
      <p>{message || "Something went wrong."}</p>
      {onRetry ? (
        <button type="button" onClick={onRetry} className="mt-2 font-semibold text-indigo-700">
          Try again
        </button>
      ) : null}
    </div>
  );
}

function Pagination({ page, lastPage, total, onPage }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-1 text-sm text-slate-600">
      <span>{total} records</span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
          className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold disabled:opacity-40"
        >
          Previous
        </button>
        <span>
          Page {page} of {Math.max(lastPage, 1)}
        </span>
        <button
          type="button"
          disabled={page >= lastPage}
          onClick={() => onPage(page + 1)}
          className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold disabled:opacity-40"
        >
          Next
        </button>
      </div>
    </div>
  );
}

function LinkedUsersTable({ users }) {
  if (!users?.length) {
    return <p className="px-4 py-3 text-sm text-slate-500">No linked users.</p>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="min-w-[820px] w-full text-sm">
        <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-3 py-2">Name</th>
            <th className="px-3 py-2">Email</th>
            <th className="px-3 py-2">Contact</th>
            <th className="px-3 py-2">Role</th>
            <th className="px-3 py-2">Care number</th>
            <th className="px-3 py-2">Status</th>
            <th className="px-3 py-2">Created</th>
          </tr>
        </thead>
        <tbody>
          {users.map((user) => (
            <tr key={user.id} className="border-t border-slate-100">
              <td className="px-3 py-2 font-medium">{user.name || "—"}</td>
              <td className="px-3 py-2">{user.email || "—"}</td>
              <td className="px-3 py-2">{user.contact_no || "—"}</td>
              <td className="px-3 py-2 capitalize">{user.role || "—"}</td>
              <td className="px-3 py-2">{user.customer_care_head_no || "—"}</td>
              <td className="px-3 py-2">
                <ActiveBadge active={user.isActive} />
              </td>
              <td className="px-3 py-2">{formatWhen(user.created_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const EMPTY_FORM = {
  name: "",
  contact: "",
  location: "",
  remarks: "",
  email: "",
  route_name: "",
  current_location: "",
  client_name: "",
  sales_done: "",
  date_time: "",
};

function AddRecordModal({ open, onClose, onSaved }) {
  const [form, setForm] = useState({ ...EMPTY_FORM, date_time: defaultDateTimeLocal() });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setForm({ ...EMPTY_FORM, date_time: defaultDateTimeLocal() });
      setError("");
    }
  }, [open]);

  if (!open) return null;

  const setField = (key) => (event) => {
    setForm((current) => ({ ...current, [key]: event.target.value }));
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!form.name.trim()) {
      setError("Name is required.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const payload = { name: form.name.trim() };
      if (form.contact.trim()) payload.contact = form.contact.trim();
      const currentLocation = form.current_location.trim() || form.location.trim();
      if (currentLocation) {
        payload.location = currentLocation;
        payload.current_location = currentLocation;
      }
      if (form.remarks.trim()) payload.remarks = form.remarks.trim();
      if (form.email.trim()) payload.email = form.email.trim();
      if (form.route_name.trim()) payload.route_name = form.route_name.trim();
      if (form.client_name.trim()) payload.client_name = form.client_name.trim();
      if (form.sales_done !== "") {
        payload.sales_done = form.sales_done === "yes";
        payload.sales_done_status = form.sales_done === "yes" ? "done" : "not";
      }
      if (form.date_time.trim()) {
        payload.date_time = form.date_time.trim();
        payload.visited_at = form.date_time.trim();
      }
      await createP100Record(payload);
      toast.success("Record saved");
      setForm({ ...EMPTY_FORM, date_time: defaultDateTimeLocal() });
      onSaved();
      onClose();
    } catch (err) {
      setError(err?.message || "Failed to save the record.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 px-4">
      <form
        onSubmit={submit}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-lg font-bold text-slate-900">Add P100</h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700">
            ✕
          </button>
        </div>
        <div className="mt-4 space-y-3">
          <label className="block text-sm font-semibold text-slate-700">
            Name
            <input
              value={form.name}
              onChange={setField("name")}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-normal"
              required
            />
          </label>
          <label className="block text-sm font-semibold text-slate-700">
            Client name
            <input
              value={form.client_name}
              onChange={setField("client_name")}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-normal"
            />
          </label>
          <label className="block text-sm font-semibold text-slate-700">
            Contact
            <input
              value={form.contact}
              onChange={setField("contact")}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-normal"
            />
          </label>
          <label className="block text-sm font-semibold text-slate-700">
            Route name
            <input
              value={form.route_name}
              onChange={setField("route_name")}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-normal"
            />
          </label>
          <label className="block text-sm font-semibold text-slate-700">
            Current location
            <input
              value={form.current_location}
              onChange={setField("current_location")}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-normal"
              placeholder="Enter current location"
            />
          </label>
          <label className="block text-sm font-semibold text-slate-700">
            Email
            <input
              type="email"
              value={form.email}
              onChange={setField("email")}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-normal"
            />
          </label>
          <label className="block text-sm font-semibold text-slate-700">
            Sales done/not
            <select
              value={form.sales_done}
              onChange={setField("sales_done")}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-normal"
            >
              <option value="">Select</option>
              <option value="yes">Sales done</option>
              <option value="no">Sales not done</option>
            </select>
          </label>
          <label className="block text-sm font-semibold text-slate-700">
            Date and time
            <input
              type="datetime-local"
              value={form.date_time}
              onChange={setField("date_time")}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-normal"
            />
          </label>
          <label className="block text-sm font-semibold text-slate-700">
            Remarks
            <textarea
              value={form.remarks}
              onChange={setField("remarks")}
              rows={3}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-normal"
            />
          </label>
          {error ? <p className="text-sm text-rose-600">{error}</p> : null}
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm font-semibold text-slate-600">
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </form>
    </div>
  );
}

function RecordsTable({ rows, showPartner }) {
  if (!rows.length) {
    return <p className="px-4 py-8 text-center text-sm text-slate-500">No P100 records yet.</p>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="min-w-[1180px] w-full text-sm">
        <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-3 py-2">ID</th>
            <th className="px-3 py-2">Name</th>
            <th className="px-3 py-2">Client name</th>
            <th className="px-3 py-2">Contact</th>
            <th className="px-3 py-2">Route name</th>
            <th className="px-3 py-2">Current location</th>
            <th className="px-3 py-2">Email</th>
            <th className="px-3 py-2">Sales</th>
            <th className="px-3 py-2">Date & time</th>
            {showPartner ? <th className="px-3 py-2">Channel partner</th> : null}
            <th className="px-3 py-2">Remarks</th>
            <th className="px-3 py-2">Created</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const partner = row.user || {};
            const currentLocation = row.current_location || row.location || "";
            const dateTime = row.date_time || row.visited_at || "";
            const salesValue = row.sales_done ?? row.sales_done_status;
            return (
              <tr key={row.id} className="border-t border-slate-100">
                <td className="px-3 py-2">{row.id}</td>
                <td className="px-3 py-2 font-medium">{row.name || "—"}</td>
                <td className="px-3 py-2">{row.client_name || "—"}</td>
                <td className="px-3 py-2">{row.contact || "—"}</td>
                <td className="px-3 py-2">{row.route_name || "—"}</td>
                <td className="px-3 py-2">{currentLocation || "—"}</td>
                <td className="px-3 py-2">{row.email || "—"}</td>
                <td className="px-3 py-2">{formatSalesDone(salesValue)}</td>
                <td className="px-3 py-2">{formatDateTime(dateTime)}</td>
                {showPartner ? (
                  <td className="px-3 py-2">
                    <div className="font-medium">{partner.name || "—"}</div>
                    <div className="text-xs text-slate-500">{partner.email || ""}</div>
                  </td>
                ) : null}
                <td className="px-3 py-2" title={row.remarks || ""}>
                  {truncate(row.remarks)}
                </td>
                <td className="px-3 py-2">{formatWhen(row.created_at)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function readPage(payload) {
  const page = payload?.current_page || payload?.meta?.current_page || 1;
  const lastPage = payload?.last_page || payload?.meta?.last_page || 1;
  const total = payload?.total || payload?.meta?.total || 0;
  const rows = Array.isArray(payload?.data) ? payload.data : Array.isArray(payload) ? payload : [];
  return { page, lastPage, total, rows };
}

export function ChannelPartnerP100Page() {
  const [tab, setTab] = useState("records");
  const [page, setPage] = useState(1);
  const [list, setList] = useState({ page: 1, lastPage: 1, total: 0, rows: [] });
  const [linked, setLinked] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [status, setStatus] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);

  const loadRecords = useCallback(async (nextPage = 1) => {
    setLoading(true);
    setError("");
    setStatus(0);
    try {
      const data = await listMyP100Records({ page: nextPage, perPage: 20 });
      setList(readPage(data));
      setPage(nextPage);
    } catch (err) {
      setStatus(Number(err?.status || 0));
      setError(err?.message || "Failed to load P100 records.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadLinked = useCallback(async () => {
    setLoading(true);
    setError("");
    setStatus(0);
    try {
      const data = await getCustomerCareLinkedUsers();
      setLinked(data || null);
    } catch (err) {
      setStatus(Number(err?.status || 0));
      setError(err?.message || "Failed to load linked users.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (tab === "records") loadRecords(1);
    else loadLinked();
  }, [tab, loadRecords, loadLinked]);

  return (
    <div className="mx-auto max-w-6xl p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">P100</h1>
          <p className="mt-1 text-sm text-slate-600">Contacts you save, and users linked to your customer care number.</p>
        </div>
        {tab === "records" ? (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white"
          >
            Add P100
          </button>
        ) : null}
      </div>

      <div className="mt-4 flex gap-2">
        {[
          ["records", "My records"],
          ["linked", "Linked users"],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold ${
              tab === id ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="mt-4 rounded-2xl border border-slate-200 bg-white">
        {loading ? (
          <p className="px-4 py-8 text-center text-sm text-slate-500">Loading...</p>
        ) : error ? (
          <div className="p-4">
            <StatusMessage
              status={status}
              message={
                status === 422 && tab === "linked"
                  ? error || "Add a phone number on your channel partner profile to see linked users."
                  : error
              }
              onRetry={() => (tab === "records" ? loadRecords(page) : loadLinked())}
            />
          </div>
        ) : tab === "records" ? (
          <>
            <RecordsTable rows={list.rows} />
            <div className="border-t border-slate-100 p-3">
              <Pagination
                page={list.page}
                lastPage={list.lastPage}
                total={list.total}
                onPage={loadRecords}
              />
            </div>
          </>
        ) : (
          <div className="p-4">
            <h2 className="text-lg font-semibold text-slate-900">Users linked to my customer care number</h2>
            <p className="mt-1 text-sm text-slate-600">
              Phone {linked?.contact_no || "—"} · {linked?.linked_users_count ?? linked?.linked_users?.length ?? 0} linked
              users
            </p>
            <div className="mt-3">
              <LinkedUsersTable users={linked?.linked_users || []} />
            </div>
          </div>
        )}
      </div>

      <AddRecordModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={() => loadRecords(1)}
      />
    </div>
  );
}

export function AdminP100Page() {
  const [tab, setTab] = useState("records");
  const [list, setList] = useState({ page: 1, lastPage: 1, total: 0, rows: [] });
  const [page, setPage] = useState(1);
  const [userId, setUserId] = useState("");
  const [name, setName] = useState("");
  const [applied, setApplied] = useState({ userId: "", name: "" });
  const [network, setNetwork] = useState(null);
  const [openId, setOpenId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [status, setStatus] = useState(0);

  const loadRecords = useCallback(async (nextPage = 1, filters = applied) => {
    setLoading(true);
    setError("");
    setStatus(0);
    try {
      const data = await listAdminP100Records({
        page: nextPage,
        perPage: 50,
        userId: filters.userId,
        name: filters.name,
      });
      setList(readPage(data));
      setPage(nextPage);
    } catch (err) {
      setStatus(Number(err?.status || 0));
      setError(err?.message || "Failed to load P100 records.");
    } finally {
      setLoading(false);
    }
  }, [applied]);

  const loadNetwork = useCallback(async () => {
    setLoading(true);
    setError("");
    setStatus(0);
    try {
      const data = await getAdminCustomerCareLinked();
      setNetwork(data || null);
    } catch (err) {
      setStatus(Number(err?.status || 0));
      setError(err?.message || "Failed to load the partner network.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (tab === "records") loadRecords(1, applied);
    else loadNetwork();
  }, [tab]);

  const summary = network?.summary || {};
  const partners = Array.isArray(network?.channel_partners) ? network.channel_partners : [];

  return (
    <div className="mx-auto max-w-6xl p-4 sm:p-6">
      <h1 className="text-2xl font-bold text-slate-900">P100</h1>
      <p className="mt-1 text-sm text-slate-600">All channel partner records and the customer care network.</p>

      <div className="mt-4 flex gap-2">
        {[
          ["records", "All records"],
          ["network", "Partner network"],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold ${
              tab === id ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "records" ? (
        <form
          className="mt-4 flex flex-wrap items-end gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            const next = { userId: userId.trim(), name: name.trim() };
            setApplied(next);
            loadRecords(1, next);
          }}
        >
          <label className="text-sm font-semibold text-slate-700">
            Channel partner user ID
            <input
              value={userId}
              onChange={(event) => setUserId(event.target.value)}
              className="mt-1 block rounded-lg border border-slate-200 px-3 py-2 font-normal"
            />
          </label>
          <label className="text-sm font-semibold text-slate-700">
            Name
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="mt-1 block rounded-lg border border-slate-200 px-3 py-2 font-normal"
            />
          </label>
          <button type="submit" className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white">
            Apply filters
          </button>
        </form>
      ) : null}

      <div className="mt-4 rounded-2xl border border-slate-200 bg-white">
        {loading ? (
          <p className="px-4 py-8 text-center text-sm text-slate-500">Loading...</p>
        ) : error ? (
          <div className="p-4">
            <StatusMessage
              status={status}
              message={error}
              onRetry={() => (tab === "records" ? loadRecords(page, applied) : loadNetwork())}
            />
          </div>
        ) : tab === "records" ? (
          <>
            <RecordsTable rows={list.rows} showPartner />
            <div className="border-t border-slate-100 p-3">
              <Pagination page={list.page} lastPage={list.lastPage} total={list.total} onPage={(next) => loadRecords(next, applied)} />
            </div>
          </>
        ) : (
          <div className="p-4">
            <div className="grid gap-3 sm:grid-cols-3">
              {[
                ["Channel partners", summary.channel_partner_count || 0],
                ["Linked users", summary.total_linked_users || 0],
                ["P100 records", summary.total_p100_records || 0],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl bg-slate-50 px-4 py-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
                  <p className="mt-1 text-2xl font-bold text-slate-900">{value}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-[760px] w-full text-sm">
                <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-3 py-2">Partner</th>
                    <th className="px-3 py-2">Phone</th>
                    <th className="px-3 py-2">P100 records</th>
                    <th className="px-3 py-2">Linked users</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2" />
                  </tr>
                </thead>
                <tbody>
                  {partners.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-3 py-8 text-center text-slate-500">
                        No channel partners.
                      </td>
                    </tr>
                  ) : (
                    partners.map((partner) => (
                      <React.Fragment key={partner.user_id}>
                        <tr className="border-t border-slate-100">
                          <td className="px-3 py-2">
                            <div className="font-medium">{partner.name || "—"}</div>
                            <div className="text-xs text-slate-500">{partner.email || ""}</div>
                          </td>
                          <td className="px-3 py-2">{partner.contact_no || "—"}</td>
                          <td className="px-3 py-2">{partner.p100_records_count ?? 0}</td>
                          <td className="px-3 py-2">{partner.linked_users_count ?? 0}</td>
                          <td className="px-3 py-2">
                            <ActiveBadge active={partner.isActive} />
                          </td>
                          <td className="px-3 py-2 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                setOpenId((current) => (current === partner.user_id ? null : partner.user_id))
                              }
                              className="text-xs font-semibold text-indigo-700"
                            >
                              {openId === partner.user_id ? "Hide" : "View users"}
                            </button>
                          </td>
                        </tr>
                        {openId === partner.user_id ? (
                          <tr className="bg-slate-50">
                            <td colSpan={6} className="px-3 py-3">
                              <LinkedUsersTable users={partner.linked_users || []} />
                            </td>
                          </tr>
                        ) : null}
                      </React.Fragment>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
