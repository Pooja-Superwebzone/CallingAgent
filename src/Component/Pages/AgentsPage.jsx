// src/pages/AgentsPage.jsx
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "react-hot-toast";
import DOMPurify from "dompurify";
import { useNavigate } from "react-router-dom";
import Cookies from "js-cookie";
import { FiEdit, FiPlusCircle } from "react-icons/fi";
import service from "../../api/axios";
import {
  ensureHtmlBody,
  fetchSalespersonVoiceAgents,
  fetchVoiceAgents,
  getSalespersonAgentsError,
  getVoiceAgentBody,
} from "../../api/salespersonAgentsApi";
import { isChannelPartnerRole } from "../../utils/authRoles";

function mapVoiceAgentRow(agent, index) {
  const body = agent.body ?? getVoiceAgentBody(agent);
  const sp = agent.salesperson || agent.user || {};
  return {
    id: agent.id ?? index + 1,
    voice_agent_id: agent.id ?? null,
    name: agent.name ?? "",
    welcome_message: agent.welcome_message ?? agent.opening_message ?? "",
    body: ensureHtmlBody(body),
    salesperson_name: sp.name ?? agent.salesperson_name ?? "",
    salesperson_email: sp.email ?? agent.salesperson_email ?? "",
  };
}

function mergeAgentsById(...lists) {
  const byId = new Map();
  lists.flat().forEach((agent, index) => {
    if (!agent || typeof agent !== "object") return;
    const key = agent.id != null && String(agent.id).trim() ? String(agent.id) : `row-${index}`;
    byId.set(key, agent);
  });
  return [...byId.values()];
}

async function resolveProfileId() {
  try {
    const res = await service.get("Profile");
    const profile = res?.data?.data || res?.data || {};
    const id =
      profile?.id ??
      profile?.user_id ??
      profile?.twilio_create_id ??
      "";
    return id ? String(id) : "";
  } catch {
    return "";
  }
}

function isSingleAgentAccount() {
  return String(Cookies.get("email") || "").trim().toLowerCase() === "jaiswalstores001@gmail.com";
}

export default function AgentsPage() {
  const isTeamManager = useMemo(() => isChannelPartnerRole(), []);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  const [page, setPage] = useState(1);
  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const pageRows = rows.slice((page - 1) * pageSize, page * pageSize);
  const colSpan = isTeamManager ? 6 : 5;

  const navigate = useNavigate();
  const singleAgentAccount = isSingleAgentAccount();
  const canCreateAgent = !singleAgentAccount || (!loading && rows.length < 1);

  const loadRows = useCallback(async () => {
    setLoading(true);
    try {
      if (isTeamManager) {
        const profileId = await resolveProfileId();
        const teamParams = { include_inactive: true };
        if (profileId) teamParams.admin_id = profileId;

        let teamRes = { data: [] };
        let ownRes = { data: [] };
        let teamFailed = false;
        let ownFailed = false;
        try {
          teamRes = await fetchSalespersonVoiceAgents(teamParams);
        } catch {
          teamFailed = true;
        }
        try {
          ownRes = await fetchVoiceAgents();
        } catch {
          ownFailed = true;
        }
        if (teamFailed && ownFailed) {
          throw new Error("Failed to fetch agents");
        }
        const merged = mergeAgentsById(
          Array.isArray(ownRes.data) ? ownRes.data : [],
          Array.isArray(teamRes.data) ? teamRes.data : []
        );
        setRows(merged.map(mapVoiceAgentRow));
      } else {
        const res = await fetchVoiceAgents();
        const list = Array.isArray(res.data) ? res.data : [];
        setRows(list.map(mapVoiceAgentRow));
      }
      setPage(1);
    } catch (e) {
      toast.error(getSalespersonAgentsError(e, "Failed to fetch agents"));
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [isTeamManager]);

  useEffect(() => {
    loadRows();
  }, [loadRows]);

  const openEdit = (voiceAgentId) => {
    if (!voiceAgentId) return;
    navigate(`/agents/${voiceAgentId}/edit`);
  };

  return (
    <div className="p-4 sm:p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-2xl font-bold text-gray-700">Agents</h2>
        {canCreateAgent ? (
          <button
            onClick={() => navigate("/agents/new")}
            className="relative px-4 py-2 bg-gray-600 text-white cursor-pointer animate-bounce rounded-md hover:bg-gray-700 overflow-hidden"
          >
            <span className="relative z-10 flex items-center gap-2">
              <FiPlusCircle size={16} />
              Create Agent
            </span>
          </button>
        ) : singleAgentAccount && !loading ? (
          <p className="text-sm text-gray-500">This account can create only one agent.</p>
        ) : null}
      </div>

      <div className="overflow-x-auto rounded-xl shadow">
        <table className="min-w-full bg-white text-sm table-fixed">
          <thead className="bg-gray-100 text-left text-gray-600">
            <tr>
              <th className="px-4 py-2 w-12">Sr No</th>
              <th className="px-4 py-2 w-48">Name</th>
              {isTeamManager ? (
                <th className="px-4 py-2 w-48">Salesperson</th>
              ) : null}
              <th className="px-4 py-2 w-56">Welcome Message</th>
              <th className="px-4 py-2">Body</th>
              <th className="px-4 py-2 w-16">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={colSpan} className="text-center py-6">
                  Loading…
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={colSpan} className="text-center py-6">
                  No agents found
                </td>
              </tr>
            ) : (
              pageRows.map((r, i) => (
                <tr
                  key={r.id}
                  className="border-b hover:bg-gray-50 text-gray-700 align-top"
                >
                  <td className="px-4 py-2">{(page - 1) * pageSize + i + 1}</td>
                  <td className="px-4 py-2 font-medium">{r.name}</td>
                  {isTeamManager ? (
                    <td className="px-4 py-2">
                      <div className="font-medium">{r.salesperson_name || "—"}</div>
                      {r.salesperson_email ? (
                        <div className="text-xs text-gray-500">{r.salesperson_email}</div>
                      ) : null}
                    </td>
                  ) : null}
                  <td className="px-4 py-2">{r.welcome_message}</td>
                  <td
                    className="px-4 py-2 whitespace-pre-line break-words"
                    dangerouslySetInnerHTML={{
                      __html: DOMPurify.sanitize(r.body || ""),
                    }}
                  />
                  <td className="px-4 py-2">
                    <button
                      type="button"
                      title="Edit agent"
                      aria-label={`Edit ${r.name}`}
                      onClick={() => openEdit(r.voice_agent_id)}
                      disabled={!r.voice_agent_id}
                      className="rounded border border-gray-300 bg-white p-2 text-gray-600 shadow-sm transition hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <FiEdit size={16} />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {rows.length > pageSize && (
        <div className="flex items-center justify-between mt-4 text-sm text-gray-600">
          <div>
            Showing {(page - 1) * pageSize + 1}–
            {Math.min(page * pageSize, rows.length)} of {rows.length}
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1 border rounded disabled:opacity-50"
              disabled={page === 1}
            >
              Prev
            </button>
            {[...Array(totalPages)].map((_, idx) => (
              <button
                key={idx}
                onClick={() => setPage(idx + 1)}
                className={`px-3 py-1 border rounded ${
                  page === idx + 1 ? "bg-indigo-600 text-white" : ""
                }`}
              >
                {idx + 1}
              </button>
            ))}
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-3 py-1 border rounded disabled:opacity-50"
              disabled={page === totalPages}
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
