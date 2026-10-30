import React, { useCallback, useEffect, useState } from "react";
import { toast } from "react-hot-toast";
import { getAllUsers } from "../../../hooks/useAuth";
import {
  createUserAssignedNumber,
  getUserAssignedNumbers,
  normalizePhoneInput,
} from "../../../api/assignedNumbersApi";
import {
  fetchPlivoAvailableNumbers,
  getPlivoAvailableNumbersError,
} from "../../../api/plivoAvailableNumbersApi";
import { startBackendCall } from "../../../api/plivoCall";
import {
  createManualDid,
  fetchAssignedNumbers,
  fetchVobizAvailableNumbers,
  fetchVobizNumbers,
  providerOf,
  purchaseVobizNumber,
  syncAssignedNumbers,
  syncVobizNumbers,
  telephonyError,
} from "../../../api/telephonyApi";
import NumberPurchasesTab from "../assignedNumbers/NumberPurchasesTab";
import { ProviderBadge, useTelephonyConfig } from "./TelephonyLayout";

function formatWhen(value) {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? String(value) : d.toLocaleString();
}

export function TelephonyOverview() {
  const { config, loading, error } = useTelephonyConfig();
  if (loading) return <p className="text-sm text-slate-500">Loading provider config…</p>;
  if (error) return <p className="text-sm text-red-600">{error}</p>;
  const providers = config?.providers || {};
  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">
        Default carrier:{" "}
        <span className="font-semibold uppercase">{config?.default_telephony_provider || "—"}</span>
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {["plivo", "vobiz"].map((key) => {
          const row = providers[key] || {};
          return (
            <div key={key} className="rounded-2xl border border-slate-200 p-4">
              <div className="flex items-center justify-between">
                <ProviderBadge provider={key} />
                <span className={`text-xs font-semibold ${row.configured ? "text-emerald-700" : "text-amber-700"}`}>
                  {row.configured ? "Configured" : "Not configured"}
                </span>
              </div>
              <p className="mt-3 text-sm text-slate-600">Auth ID: {row.auth_id_masked || "—"}</p>
              {row.account_id ? (
                <p className="text-sm text-slate-600">Account: {row.account_id}</p>
              ) : null}
            </div>
          );
        })}
      </div>
      <p className="text-xs text-slate-400">
        Secrets stay on the server. Vobiz voice uses the same webhooks as Plivo; the stream path is /ws/vobiz.
      </p>
    </div>
  );
}

export function VobizBuyPage() {
  const { vobizReady, loading } = useTelephonyConfig();
  const [country, setCountry] = useState("IN");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState(false);
  const [buying, setBuying] = useState("");

  const load = useCallback(async () => {
    if (!vobizReady) return;
    setBusy(true);
    try {
      const res = await fetchVobizAvailableNumbers({
        country,
        search: search.trim() || undefined,
        page,
        per_page: 25,
      });
      setRows(res.data);
    } catch (err) {
      toast.error(telephonyError(err, "Failed to load Vobiz inventory"));
      setRows([]);
    } finally {
      setBusy(false);
    }
  }, [country, search, page, vobizReady]);

  useEffect(() => {
    load();
  }, [load]);

  const buy = async (e164) => {
    setBuying(e164);
    try {
      await purchaseVobizNumber({ e164, sync_assigned: true });
      toast.success("Number purchased. Assigned numbers were refreshed.");
      await fetchAssignedNumbers({ telephony_provider: "vobiz", skip_sync: 1 });
    } catch (err) {
      toast.error(telephonyError(err, "Purchase failed"));
    } finally {
      setBuying("");
    }
  };

  if (!loading && !vobizReady) {
    return <p className="text-sm text-amber-700">Vobiz is not configured on the server.</p>;
  }

  return (
    <div>
      <form
        className="mb-4 flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          load();
        }}
      >
        <input className="rounded-lg border px-3 py-2 text-sm w-24" value={country} onChange={(e) => setCountry(e.target.value)} placeholder="IN" />
        <input className="rounded-lg border px-3 py-2 text-sm" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search prefix, e.g. 80" />
        <button className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white" type="submit">Search</button>
      </form>
      {busy ? <p className="text-sm text-slate-500">Loading…</p> : null}
      <div className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead className="text-left text-slate-500">
            <tr>
              <th className="py-2 pr-3">Number</th>
              <th className="py-2 pr-3">Region</th>
              <th className="py-2">Action</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const e164 = row.e164 || row.number_e164 || row.number || row.phone_no;
              return (
                <tr key={e164} className="border-t border-slate-100">
                  <td className="py-2 pr-3">{e164}</td>
                  <td className="py-2 pr-3">{row.region || row.city || "—"}</td>
                  <td className="py-2">
                    <button
                      type="button"
                      disabled={!e164 || buying === e164}
                      onClick={() => buy(e164)}
                      className="rounded-lg bg-violet-700 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                    >
                      {buying === e164 ? "Buying…" : "Buy"}
                    </button>
                  </td>
                </tr>
              );
            })}
            {!busy && rows.length === 0 ? (
              <tr><td className="py-4 text-slate-500" colSpan={3}>No numbers found.</td></tr>
            ) : null}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex gap-2">
        <button type="button" className="text-sm underline" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Previous</button>
        <span className="text-sm text-slate-500">Page {page}</span>
        <button type="button" className="text-sm underline" onClick={() => setPage((p) => p + 1)}>Next</button>
      </div>
    </div>
  );
}

export function VobizNumbersPage() {
  const { vobizReady, loading } = useTelephonyConfig();
  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (sync) => {
    setBusy(true);
    try {
      const list = sync ? await fetchVobizNumbers({ sync: true }) : await fetchVobizNumbers();
      setRows(list);
    } catch (err) {
      toast.error(telephonyError(err, "Failed to load Vobiz numbers"));
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (vobizReady) load(false);
  }, [vobizReady, load]);

  const sync = async () => {
    setBusy(true);
    try {
      await syncVobizNumbers();
      toast.success("Synced from Vobiz into assigned numbers");
      await load(true);
      await fetchAssignedNumbers({ telephony_provider: "vobiz", skip_sync: 1 });
    } catch (err) {
      toast.error(telephonyError(err, "Sync failed"));
    } finally {
      setBusy(false);
    }
  };

  if (!loading && !vobizReady) {
    return <p className="text-sm text-amber-700">Vobiz is not configured on the server.</p>;
  }

  return (
    <div>
      <div className="mb-4 flex gap-2">
        <button type="button" onClick={() => load(false)} className="rounded-lg border px-3 py-2 text-sm">Refresh (DB)</button>
        <button type="button" onClick={sync} disabled={busy} className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">
          Sync from Vobiz
        </button>
      </div>
      {busy ? <p className="text-sm text-slate-500">Working…</p> : null}
      <ul className="divide-y divide-slate-100 text-sm">
        {rows.map((row) => (
          <li key={row.id || row.phone_no || row.e164} className="flex items-center justify-between py-2">
            <span>{row.phone_no || row.e164 || row.number}</span>
            <ProviderBadge provider={row.telephony_provider || "vobiz"} />
          </li>
        ))}
        {!busy && rows.length === 0 ? <li className="py-3 text-slate-500">No owned numbers yet.</li> : null}
      </ul>
    </div>
  );
}

export function PlivoBuyPage() {
  const { plivoReady, loading } = useTelephonyConfig();
  const [pattern, setPattern] = useState("");
  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState(false);

  const load = async (event) => {
    event?.preventDefault();
    setBusy(true);
    try {
      const res = await fetchPlivoAvailableNumbers({
        country_iso: "IN",
        type: "local",
        services: "voice",
        pattern: pattern.trim() || undefined,
        limit: 20,
        offset: 0,
      });
      setRows(res.data);
    } catch (err) {
      toast.error(getPlivoAvailableNumbersError(err));
      setRows([]);
    } finally {
      setBusy(false);
    }
  };

  if (!loading && !plivoReady) {
    return <p className="text-sm text-amber-700">Plivo is not configured on the server.</p>;
  }

  return (
    <div>
      <form className="mb-4 flex gap-2" onSubmit={load}>
        <input className="rounded-lg border px-3 py-2 text-sm" value={pattern} onChange={(e) => setPattern(e.target.value)} placeholder="Pattern" />
        <button className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white" type="submit">Search</button>
      </form>
      <p className="mb-3 text-xs text-slate-500">
        Checkout still records the purchase with the existing Plivo payment flow. This list is live inventory.
      </p>
      {busy ? <p className="text-sm text-slate-500">Loading…</p> : null}
      <ul className="divide-y divide-slate-100 text-sm">
        {rows.map((row) => (
          <li key={row.number_e164 || row.number} className="flex items-center justify-between py-2">
            <span>{row.number_e164 || row.number}</span>
            <span className="text-slate-500">{row.region || row.city || ""}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function PlivoPurchasesPage() {
  return <NumberPurchasesTab />;
}

export function AllDidsPage() {
  const [tab, setTab] = useState("all");
  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ phone_no: "", telephony_provider: "vobiz", alias: "" });

  const load = useCallback(async () => {
    setBusy(true);
    try {
      const params = { skip_sync: 1 };
      if (tab !== "all") params.telephony_provider = tab;
      const res = await fetchAssignedNumbers(params);
      setRows(res.data);
    } catch (err) {
      toast.error(telephonyError(err, "Failed to load DIDs"));
    } finally {
      setBusy(false);
    }
  }, [tab]);

  useEffect(() => {
    load();
  }, [load]);

  const sync = async () => {
    setBusy(true);
    try {
      await syncAssignedNumbers(tab === "all" ? undefined : tab);
      toast.success("Assigned numbers synced");
      await load();
    } catch (err) {
      toast.error(telephonyError(err, "Sync failed"));
      setBusy(false);
    }
  };

  const add = async (event) => {
    event.preventDefault();
    try {
      await createManualDid({
        phone_no: normalizePhoneInput(form.phone_no),
        telephony_provider: form.telephony_provider,
        alias: form.alias.trim() || undefined,
      });
      toast.success("DID added");
      setForm({ phone_no: "", telephony_provider: form.telephony_provider, alias: "" });
      await load();
    } catch (err) {
      toast.error(telephonyError(err, "Could not add DID"));
    }
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {["all", "vobiz", "plivo"].map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`rounded-full px-3 py-1 text-sm font-semibold ${tab === key ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600"}`}
          >
            {key === "all" ? "All" : key === "vobiz" ? "Vobiz" : "Plivo"}
          </button>
        ))}
        <button type="button" onClick={sync} className="ml-auto rounded-lg border px-3 py-1.5 text-sm">Sync</button>
      </div>
      <form onSubmit={add} className="mb-4 flex flex-wrap gap-2">
        <input required className="rounded-lg border px-3 py-2 text-sm" placeholder="+9180…" value={form.phone_no} onChange={(e) => setForm((f) => ({ ...f, phone_no: e.target.value }))} />
        <select className="rounded-lg border px-3 py-2 text-sm" value={form.telephony_provider} onChange={(e) => setForm((f) => ({ ...f, telephony_provider: e.target.value }))}>
          <option value="vobiz">Vobiz</option>
          <option value="plivo">Plivo</option>
        </select>
        <input className="rounded-lg border px-3 py-2 text-sm" placeholder="Alias" value={form.alias} onChange={(e) => setForm((f) => ({ ...f, alias: e.target.value }))} />
        <button className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white" type="submit">Add DID</button>
      </form>
      {busy ? <p className="text-sm text-slate-500">Loading…</p> : null}
      <div className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead className="text-left text-slate-500">
            <tr>
              <th className="py-2 pr-3">Phone</th>
              <th className="py-2 pr-3">Provider</th>
              <th className="py-2 pr-3">Region</th>
              <th className="py-2 pr-3">Voice</th>
              <th className="py-2">Synced</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-t border-slate-100">
                <td className="py-2 pr-3">{row.phone_no}{row.alias ? <span className="ml-2 text-slate-400">{row.alias}</span> : null}</td>
                <td className="py-2 pr-3"><ProviderBadge provider={row.telephony_provider} /></td>
                <td className="py-2 pr-3">{row.region || "—"}</td>
                <td className="py-2 pr-3">{row.voice_enabled ? "Yes" : "No"}</td>
                <td className="py-2">{formatWhen(row.synced_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function UserMappingPage() {
  const [rows, setRows] = useState([]);
  const [users, setUsers] = useState([]);
  const [dids, setDids] = useState([]);
  const [userId, setUserId] = useState("");
  const [filterUserId, setFilterUserId] = useState("");
  const [assignedNumberId, setAssignedNumberId] = useState("");
  const [transferNumber, setTransferNumber] = useState("");

  const load = useCallback(async (uid) => {
    try {
      const res = await getUserAssignedNumbers(uid ? { user_id: uid } : {});
      setRows(res.data || []);
    } catch (err) {
      toast.error(telephonyError(err, "Failed to load mappings"));
    }
  }, []);

  useEffect(() => {
    load();
    getAssignedNumbersSafe();
    getAllUsers()
      .then((res) => {
        const list = Array.isArray(res) ? res : res?.data || [];
        setUsers(Array.isArray(list) ? list : []);
      })
      .catch(() => setUsers([]));
  }, [load]);

  async function getAssignedNumbersSafe() {
    try {
      const res = await fetchAssignedNumbers({ skip_sync: 1 });
      setDids(res.data);
    } catch {
      setDids([]);
    }
  }

  const save = async (event) => {
    event.preventDefault();
    try {
      await createUserAssignedNumber({
        user_id: Number(userId),
        assigned_number_id: Number(assignedNumberId),
        transfer_number: normalizePhoneInput(transferNumber),
      });
      toast.success("Mapping saved");
      await load(filterUserId || undefined);
    } catch (err) {
      toast.error(telephonyError(err, "Could not save mapping"));
    }
  };

  return (
    <div>
      <form onSubmit={save} className="mb-4 grid gap-2 sm:grid-cols-2">
        <select required className="rounded-lg border px-3 py-2 text-sm" value={userId} onChange={(e) => setUserId(e.target.value)}>
          <option value="">User</option>
          {users.map((user) => (
            <option key={user.id} value={user.id}>{user.name || user.email} (#{user.id})</option>
          ))}
        </select>
        <select required className="rounded-lg border px-3 py-2 text-sm" value={assignedNumberId} onChange={(e) => setAssignedNumberId(e.target.value)}>
          <option value="">DID</option>
          {dids.map((did) => (
            <option key={did.id} value={did.id}>
              {did.phone_no} · {did.telephony_provider || "plivo"}
            </option>
          ))}
        </select>
        <input required className="rounded-lg border px-3 py-2 text-sm" placeholder="Transfer number" value={transferNumber} onChange={(e) => setTransferNumber(e.target.value)} />
        <button className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white" type="submit">Save mapping</button>
      </form>
      <form
        className="mb-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          load(filterUserId || undefined);
        }}
      >
        <input className="rounded-lg border px-3 py-2 text-sm" placeholder="Filter user id" value={filterUserId} onChange={(e) => setFilterUserId(e.target.value)} />
        <button className="rounded-lg border px-3 py-2 text-sm" type="submit">Filter</button>
      </form>
      <div className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead className="text-left text-slate-500">
            <tr>
              <th className="py-2 pr-3">User</th>
              <th className="py-2 pr-3">DID</th>
              <th className="py-2 pr-3">Provider</th>
              <th className="py-2">Transfer</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const did = row.assignedNumber || row.assigned_number || {};
              return (
                <tr key={row.id} className="border-t border-slate-100">
                  <td className="py-2 pr-3">{row.user?.name || row.user_id}</td>
                  <td className="py-2 pr-3">{did.phone_no || row.assigned_number_id}</td>
                  <td className="py-2 pr-3"><ProviderBadge provider={providerOf(row)} /></td>
                  <td className="py-2">{row.transfer_number}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function TelephonyAiCallPage() {
  const [phone, setPhone] = useState("");
  const [agent, setAgent] = useState("richa");
  const [carrier, setCarrier] = useState("auto");
  const [fromNumber, setFromNumber] = useState("");
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);

  const place = async (event) => {
    event.preventDefault();
    setBusy(true);
    setResult(null);
    try {
      const res = await startBackendCall({
        phone,
        agent,
        telephony_provider: carrier,
        from_number: fromNumber,
      });
      setResult(res?.data || res);
      toast.success("Call started");
    } catch (err) {
      toast.error(err?.message || "Call failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={place} className="max-w-lg space-y-3">
      <label className="block text-sm">
        Phone
        <input required className="mt-1 w-full rounded-lg border px-3 py-2" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="9876543210" />
      </label>
      <label className="block text-sm">
        Agent
        <input required className="mt-1 w-full rounded-lg border px-3 py-2" value={agent} onChange={(e) => setAgent(e.target.value)} />
      </label>
      <label className="block text-sm">
        Carrier
        <select className="mt-1 w-full rounded-lg border px-3 py-2" value={carrier} onChange={(e) => setCarrier(e.target.value)}>
          <option value="auto">Auto (from user DID)</option>
          <option value="plivo">Plivo</option>
          <option value="vobiz">Vobiz</option>
        </select>
      </label>
      <label className="block text-sm">
        From number (optional)
        <input className="mt-1 w-full rounded-lg border px-3 py-2" value={fromNumber} onChange={(e) => setFromNumber(e.target.value)} placeholder="+9180xxxxxxx" />
      </label>
      <button disabled={busy} className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" type="submit">
        {busy ? "Calling…" : "Place AI call"}
      </button>
      {result ? (
        <pre className="overflow-auto rounded-xl bg-slate-50 p-3 text-xs text-slate-700">
          {JSON.stringify(
            {
              telephony_provider: result.telephony_provider,
              from_number: result.from_number,
              call_uuid: result.call_uuid,
              two_way_log_id: result.two_way_log_id,
            },
            null,
            2
          )}
        </pre>
      ) : null}
    </form>
  );
}
