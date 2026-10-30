import React, { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "react-hot-toast";
import { isParagAdminUser, isSalesPersonRole, getCookieRole } from "../../utils/authRoles";
import {
  getAdminSalesCsiNetwork,
  getSalesRoleNetwork,
  updateUserIsActive,
} from "../../api/salesCsiNetworkApi";

const EMPTY_ADMIN = {
  summary: {
    salesperson_count: 0,
    csi_count: 0,
    total_members: 0,
    total_linked_customer_care_users: 0,
  },
  salespersons: [],
  csi_users: [],
  members: [],
};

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

function LinkedUsersList({ users, canToggle, savingId, onToggle }) {
  if (!Array.isArray(users) || users.length === 0) {
    return <p className="px-4 py-3 text-sm text-slate-500">No linked users.</p>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="min-w-[760px] w-full text-sm">
        <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-3 py-2 font-semibold">Name</th>
            <th className="px-3 py-2 font-semibold">Email</th>
            <th className="px-3 py-2 font-semibold">Contact</th>
            <th className="px-3 py-2 font-semibold">Role</th>
            <th className="px-3 py-2 font-semibold">Care number</th>
            <th className="px-3 py-2 font-semibold">Status</th>
            <th className="px-3 py-2 font-semibold">Created</th>
          </tr>
        </thead>
        <tbody>
          {users.map((user) => (
            <tr key={user.id} className="border-t border-slate-100">
              <td className="px-3 py-2 font-medium">{user.name || "—"}</td>
              <td className="px-3 py-2 break-words">{user.email || "—"}</td>
              <td className="px-3 py-2">{user.contact_no || "—"}</td>
              <td className="px-3 py-2 capitalize">{user.role || "—"}</td>
              <td className="px-3 py-2">{user.customer_care_head_no || "—"}</td>
              <td className="px-3 py-2">
                <div className="flex items-center gap-2">
                  <ActiveBadge active={user.isActive} />
                  {canToggle ? (
                    <button
                      type="button"
                      disabled={savingId === user.id}
                      onClick={() => onToggle(user)}
                      className="text-xs font-semibold text-indigo-700 hover:text-indigo-900 disabled:opacity-50"
                    >
                      {savingId === user.id
                        ? "Saving..."
                        : Number(user.isActive) === 1
                          ? "Deactivate"
                          : "Activate"}
                    </button>
                  ) : null}
                </div>
              </td>
              <td className="px-3 py-2">{formatWhen(user.created_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CsiTeamList({ team }) {
  if (!Array.isArray(team) || team.length === 0) {
    return <p className="px-4 py-3 text-sm text-slate-500">No CSI team members.</p>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="min-w-[640px] w-full text-sm">
        <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-3 py-2 font-semibold">Name</th>
            <th className="px-3 py-2 font-semibold">Email</th>
            <th className="px-3 py-2 font-semibold">Contact</th>
            <th className="px-3 py-2 font-semibold">Status</th>
          </tr>
        </thead>
        <tbody>
          {team.map((member) => (
            <tr key={member.id} className="border-t border-slate-100">
              <td className="px-3 py-2 font-medium">{member.name || "—"}</td>
              <td className="px-3 py-2 break-words">{member.email || "—"}</td>
              <td className="px-3 py-2">{member.contact_no || "—"}</td>
              <td className="px-3 py-2">
                <ActiveBadge active={member.isActive} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function patchActive(list, id, isActive) {
  if (!Array.isArray(list)) return list;
  return list.map((row) => {
    const next = { ...row };
    if (row.id === id) next.isActive = isActive;
    if (Array.isArray(row.linked_users)) {
      next.linked_users = row.linked_users.map((user) =>
        user.id === id ? { ...user, isActive } : user
      );
    }
    if (Array.isArray(row.csi_team)) {
      next.csi_team = row.csi_team.map((member) =>
        member.id === id ? { ...member, isActive } : member
      );
    }
    return next;
  });
}

export default function SalesCsiNetworkPage() {
  const isAdmin = isParagAdminUser();
  const ownRole = getCookieRole();
  const isSalesOrCsi = isSalesPersonRole(ownRole);
  const canAccess = isAdmin || isSalesOrCsi;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [forbidden, setForbidden] = useState(false);
  const [adminData, setAdminData] = useState(EMPTY_ADMIN);
  const [ownData, setOwnData] = useState(null);
  const [tab, setTab] = useState("salespersons");
  const [openKey, setOpenKey] = useState("");
  const [savingId, setSavingId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    setForbidden(false);
    try {
      if (isAdmin) {
        const data = await getAdminSalesCsiNetwork();
        setAdminData({
          summary: data?.summary || EMPTY_ADMIN.summary,
          salespersons: Array.isArray(data?.salespersons) ? data.salespersons : [],
          csi_users: Array.isArray(data?.csi_users) ? data.csi_users : [],
          members: Array.isArray(data?.members) ? data.members : [],
        });
      } else if (isSalesOrCsi) {
        const data = await getSalesRoleNetwork();
        setOwnData(data || null);
      }
    } catch (err) {
      const status = Number(err?.status || 0);
      setForbidden(status === 403);
      setError(err?.message || "Failed to load network.");
    } finally {
      setLoading(false);
    }
  }, [isAdmin, isSalesOrCsi]);

  useEffect(() => {
    if (!canAccess) return;
    load();
  }, [canAccess, load]);

  const rows = useMemo(() => {
    if (tab === "csi") return adminData.csi_users;
    if (tab === "all") return adminData.members;
    return adminData.salespersons;
  }, [adminData, tab]);

  const toggleActive = async (user) => {
    if (!user?.id) return;
    const next = Number(user.isActive) === 1 ? 0 : 1;
    setSavingId(user.id);
    try {
      await updateUserIsActive({ id: user.id, isActive: next });
      setAdminData((current) => ({
        ...current,
        salespersons: patchActive(current.salespersons, user.id, next),
        csi_users: patchActive(current.csi_users, user.id, next),
        members: patchActive(current.members, user.id, next),
      }));
      setOwnData((current) => {
        if (!current) return current;
        return {
          ...current,
          linked_users: patchActive(current.linked_users, user.id, next),
          csi_team: patchActive(current.csi_team, user.id, next),
        };
      });
      toast.success(next === 1 ? "User activated" : "User deactivated");
    } catch (err) {
      toast.error(err?.message || "Failed to update active status");
    } finally {
      setSavingId(null);
    }
  };

  if (!canAccess) {
    return <div className="p-6 text-sm text-slate-700">Unauthorized</div>;
  }

  const summary = adminData.summary || EMPTY_ADMIN.summary;

  return (
    <div className="min-h-screen bg-slate-100 px-3 py-4 sm:px-4 sm:py-6">
      <div className="mx-auto max-w-6xl">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-[24px] font-bold tracking-tight text-gray-700 sm:text-3xl">
              {isAdmin ? "Sales & CSI Network" : "My Network"}
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              {isAdmin
                ? "Salespersons, CSI users, and the customers linked to their care numbers."
                : "Customers linked to your care number, and your CSI relationship."}
            </p>
          </div>
          <button
            type="button"
            onClick={load}
            disabled={loading}
            className="self-start rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {loading ? "Loading..." : "Refresh"}
          </button>
        </div>

        {loading ? (
          <div className="rounded-3xl border border-slate-200 bg-white px-4 py-10 text-center text-sm text-slate-500">
            Loading network...
          </div>
        ) : error ? (
          <div className="rounded-3xl border border-rose-200 bg-rose-50 px-4 py-6 text-sm text-rose-700">
            <p className="font-semibold">
              {forbidden ? "You do not have access to this network." : "Could not load the network."}
            </p>
            <p className="mt-1">{error}</p>
          </div>
        ) : isAdmin ? (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[
                ["Salespersons", summary.salesperson_count],
                ["CSI", summary.csi_count],
                ["Total members", summary.total_members],
                ["Linked users", summary.total_linked_customer_care_users],
              ].map(([label, value]) => (
                <div key={label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</div>
                  <div className="mt-2 text-2xl font-extrabold text-slate-900">{value ?? 0}</div>
                </div>
              ))}
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              {[
                ["salespersons", "Salespersons"],
                ["csi", "CSI"],
                ["all", "All members"],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setTab(id);
                    setOpenKey("");
                  }}
                  className={`rounded-xl px-4 py-2 text-sm font-semibold ${
                    tab === id ? "bg-slate-900 text-white" : "bg-white text-slate-700 border border-slate-200"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="mt-4 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
              {rows.length === 0 ? (
                <div className="px-4 py-10 text-center text-sm text-slate-500">No members found.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-[980px] w-full text-sm">
                    <thead className="bg-slate-50 text-left text-slate-600">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Name</th>
                        <th className="px-4 py-3 font-semibold">Email</th>
                        <th className="px-4 py-3 font-semibold">Contact</th>
                        <th className="px-4 py-3 font-semibold">Role</th>
                        <th className="px-4 py-3 font-semibold">Status</th>
                        <th className="px-4 py-3 font-semibold">Network</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((member) => {
                        const linkedKey = `${member.id}-linked`;
                        const teamKey = `${member.id}-csi`;
                        const isCsi = String(member.role || "").toLowerCase() === "csi";
                        const parent = member.parent_salesperson;
                        return (
                          <React.Fragment key={member.id}>
                            <tr className="border-t border-slate-100 align-top">
                              <td className="px-4 py-3 font-semibold">{member.name || "—"}</td>
                              <td className="px-4 py-3 break-words">{member.email || "—"}</td>
                              <td className="px-4 py-3">{member.contact_no || "—"}</td>
                              <td className="px-4 py-3 capitalize">{member.role || "—"}</td>
                              <td className="px-4 py-3">
                                <div className="flex flex-col items-start gap-1">
                                  <ActiveBadge active={member.isActive} />
                                  <button
                                    type="button"
                                    disabled={savingId === member.id}
                                    onClick={() => toggleActive(member)}
                                    className="text-xs font-semibold text-indigo-700 hover:text-indigo-900 disabled:opacity-50"
                                  >
                                    {savingId === member.id
                                      ? "Saving..."
                                      : Number(member.isActive) === 1
                                        ? "Deactivate"
                                        : "Activate"}
                                  </button>
                                </div>
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex flex-col items-start gap-1">
                                  <button
                                    type="button"
                                    onClick={() => setOpenKey((current) => (current === linkedKey ? "" : linkedKey))}
                                    className="text-left text-xs font-semibold text-slate-700 underline"
                                  >
                                    Linked users: {member.linked_users_count ?? 0}
                                  </button>
                                  {!isCsi ? (
                                    <button
                                      type="button"
                                      onClick={() => setOpenKey((current) => (current === teamKey ? "" : teamKey))}
                                      className="text-left text-xs font-semibold text-slate-700 underline"
                                    >
                                      CSI team: {member.csi_count ?? 0}
                                    </button>
                                  ) : (
                                    <div className="text-xs text-slate-500">
                                      Parent:{" "}
                                      {parent?.name
                                        ? `${parent.name}${parent.contact_no ? ` · ${parent.contact_no}` : ""}`
                                        : "Not assigned"}
                                    </div>
                                  )}
                                </div>
                              </td>
                            </tr>
                            {openKey === linkedKey ? (
                              <tr className="bg-slate-50">
                                <td colSpan={6} className="px-2 py-2">
                                  <LinkedUsersList
                                    users={member.linked_users}
                                    canToggle
                                    savingId={savingId}
                                    onToggle={toggleActive}
                                  />
                                </td>
                              </tr>
                            ) : null}
                            {openKey === teamKey ? (
                              <tr className="bg-slate-50">
                                <td colSpan={6} className="px-2 py-2">
                                  <CsiTeamList team={member.csi_team} />
                                </td>
                              </tr>
                            ) : null}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        ) : (
          <OwnNetwork data={ownData} canToggle={false} savingId={savingId} onToggle={toggleActive} />
        )}
      </div>
    </div>
  );
}

function OwnNetwork({ data }) {
  const role = String(data?.role || "").toLowerCase();
  const user = data?.user || {};
  const linked = Array.isArray(data?.linked_users) ? data.linked_users : [];
  const team = Array.isArray(data?.csi_team) ? data.csi_team : [];
  const missingContact = !String(user.contact_no || "").trim();

  return (
    <div className="space-y-5">
      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          {role === "csi" ? "CSI" : "Salesperson"}
        </div>
        <div className="mt-1 text-xl font-bold text-slate-900">{user.name || "—"}</div>
        <div className="mt-1 text-sm text-slate-600">
          {user.email || "—"}
          {user.contact_no ? ` · ${user.contact_no}` : ""}
        </div>
        <div className="mt-2">
          <ActiveBadge active={user.isActive} />
        </div>
        {missingContact ? (
          <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">
            Your contact number is missing, so linked users cannot be resolved.
          </p>
        ) : null}
      </div>

      {role === "csi" ? (
        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-lg font-bold text-slate-900">Parent salesperson</h3>
          {data?.parent_salesperson ? (
            <div className="mt-3 text-sm text-slate-700">
              <div className="font-semibold">{data.parent_salesperson.name || "—"}</div>
              <div>{data.parent_salesperson.email || "—"}</div>
              <div>{data.parent_salesperson.contact_no || "No phone"}</div>
            </div>
          ) : (
            <p className="mt-3 text-sm text-slate-500">Not assigned</p>
          )}
        </section>
      ) : null}

      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between px-4 py-3">
          <h3 className="text-lg font-bold text-slate-900">Users using my customer care number</h3>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
            {data?.linked_users_count ?? linked.length}
          </span>
        </div>
        <LinkedUsersList users={linked} />
      </section>

      {role === "salesperson" ? (
        <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between px-4 py-3">
            <h3 className="text-lg font-bold text-slate-900">My CSI team</h3>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
              {data?.csi_count ?? team.length}
            </span>
          </div>
          <CsiTeamList team={team} />
        </section>
      ) : null}
    </div>
  );
}
