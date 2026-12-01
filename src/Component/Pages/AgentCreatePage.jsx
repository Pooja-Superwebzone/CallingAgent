// src/pages/AgentCreatePage.jsx
import React, { useEffect, useState } from "react";
import { toast } from "react-hot-toast";
import { useNavigate, useParams } from "react-router-dom";
import Cookies from "js-cookie";
import { CKEditor } from "@ckeditor/ckeditor5-react";
import ClassicEditor from "@ckeditor/ckeditor5-build-classic";
import { Plus, Trash2 } from "lucide-react";

import { createAgent } from "../../hooks/useAuth";
import {
  ensureHtmlBody,
  fetchVoiceAgentById,
  fetchVoiceAgents,
  getSalespersonAgentsError,
  getVoiceAgentBody,
  updateVoiceAgent,
} from "../../api/salespersonAgentsApi";
import {
  createVoiceAgentProduct,
  extractVoicePerplexityAgentId,
  listProductsByAgentId,
  normalizeAgentProduct,
} from "../../api/voiceAgentProductsApi";

const emptyProductRow = () => ({
  key: `p-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  name: "",
  price: "",
});

const isSingleAgentAccount = () =>
  String(Cookies.get("email") || "").trim().toLowerCase() === "jaiswalstores001@gmail.com";

async function singleAgentLimitReached() {
  if (!isSingleAgentAccount()) return false;
  const res = await fetchVoiceAgents();
  const list = Array.isArray(res?.data) ? res.data : [];
  return list.length >= 1;
}

export default function AgentCreatePage() {
  const { id } = useParams();
  const isEdit = Boolean(id);

  const [name, setName] = useState("");
  const [welcomeMessage, setWelcomeMessage] = useState("");
  const [bodyHtml, setBodyHtml] = useState("<p></p>");
  const [products, setProducts] = useState([emptyProductRow()]);
  const [existingProducts, setExistingProducts] = useState([]);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);

  const navigate = useNavigate();

  useEffect(() => {
    if (isEdit || !isSingleAgentAccount()) return;
    let cancelled = false;
    (async () => {
      try {
        const blocked = await singleAgentLimitReached();
        if (!cancelled && blocked) {
          toast.error("This account can create only one agent.");
          navigate("/agents_page");
        }
      } catch {
        // The save action checks the limit again.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isEdit, navigate]);

  useEffect(() => {
    if (!isEdit) return;

    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await fetchVoiceAgentById(id);
        const agent = res.data;
        if (cancelled) return;
        if (!agent) {
          toast.error("Agent not found");
          navigate("/agents_page");
          return;
        }
        setName(agent.name ?? "");
        setWelcomeMessage(agent.welcome_message ?? agent.opening_message ?? "");
        setBodyHtml(ensureHtmlBody(agent.body ?? getVoiceAgentBody(agent)));

        try {
          const productsRes = await listProductsByAgentId(id);
          if (!cancelled) {
            setExistingProducts(
              (productsRes?.products || []).map(normalizeAgentProduct).filter(Boolean)
            );
          }
        } catch {
          if (!cancelled) setExistingProducts([]);
        }
      } catch (err) {
        if (!cancelled) {
          toast.error(getSalespersonAgentsError(err, "Failed to load agent"));
          navigate("/agents_page");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [id, isEdit, navigate]);

  const updateProductRow = (key, field, value) => {
    setProducts((rows) =>
      rows.map((row) => (row.key === key ? { ...row, [field]: value } : row))
    );
  };

  const addProductRow = () => {
    setProducts((rows) => [...rows, emptyProductRow()]);
  };

  const removeProductRow = (key) => {
    setProducts((rows) => (rows.length <= 1 ? rows : rows.filter((row) => row.key !== key)));
  };

  const getValidProducts = () =>
    products
      .map((row, index) => ({
        name: String(row.name || "").trim(),
        price: Number(row.price),
        sort_order: index + 1,
      }))
      .filter((row) => row.name && Number.isFinite(row.price) && row.price >= 0);

  const createProductsForAgent = async (voicePerplexityAgentId) => {
    const validProducts = getValidProducts();
    if (!validProducts.length) return { created: 0, failed: 0 };

    let created = 0;
    let failed = 0;
    for (const product of validProducts) {
      try {
        await createVoiceAgentProduct({
          voice_perplexity_agent_id: Number(voicePerplexityAgentId),
          name: product.name,
          price: product.price,
          sort_order: product.sort_order,
          is_active: true,
        });
        created += 1;
      } catch {
        failed += 1;
      }
    }
    return { created, failed };
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!name?.trim()) {
      toast.error("Name is required");
      return;
    }

    const invalidNamed = products.some(
      (row) => String(row.name || "").trim() && !Number.isFinite(Number(row.price))
    );
    if (invalidNamed) {
      toast.error("Enter a valid price for each product name");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        welcome_message: welcomeMessage,
        body: bodyHtml,
      };

      let voicePerplexityAgentId = null;

      if (isEdit) {
        const res = await updateVoiceAgent(id, payload);
        toast.success(res.message || "Agent updated successfully");
        voicePerplexityAgentId = Number(id);
      } else {
        if (await singleAgentLimitReached()) {
          toast.error("This account can create only one agent.");
          navigate("/agents_page");
          return;
        }
        const created = await createAgent(payload);
        voicePerplexityAgentId = extractVoicePerplexityAgentId(created);
        toast.success("Agent created successfully");
      }

      if (getValidProducts().length) {
        if (!voicePerplexityAgentId) {
          toast.error("Agent saved, but product agent id was missing. Products were not created.");
        } else {
          const result = await createProductsForAgent(voicePerplexityAgentId);
          if (result.created && !result.failed) {
            toast.success(
              `${result.created} product${result.created === 1 ? "" : "s"} added to agent`
            );
          } else if (result.created && result.failed) {
            toast.error(
              `Agent saved. ${result.created} product(s) added, ${result.failed} failed.`
            );
          } else if (result.failed) {
            toast.error("Agent saved, but products could not be created.");
          }
        }
      }

      navigate("/agents_page");
    } catch (err) {
      toast.error(
        getSalespersonAgentsError(
          err,
          `Failed to ${isEdit ? "update" : "save"} agent`
        )
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="p-4 sm:p-6 max-w-3xl mx-auto">
        <p className="text-gray-500">Loading agent…</p>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 max-w-3xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-gray-700">
          {isEdit ? "Edit Agent" : "Create Agent"}
        </h2>
        <button
          onClick={() => navigate("/agents_page")}
          className="px-3 py-1 border rounded"
          disabled={saving}
        >
          Back
        </button>
      </div>

      <div className="bg-white rounded-lg shadow p-6">
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-sm font-medium">Name</label>
            <input
              className="mt-1 w-full border rounded px-3 py-2"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter a Name"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium">Welcome Message</label>
            <input
              className="mt-1 w-full border rounded px-3 py-2"
              value={welcomeMessage}
              onChange={(e) => setWelcomeMessage(e.target.value)}
              placeholder="Write a message"
            />
          </div>

          <div>
            <label className="block text-sm font-medium">Body</label>
            <CKEditor
              editor={ClassicEditor}
              data={bodyHtml}
              config={{
                toolbar: [
                  "bold",
                  "italic",
                  "underline",
                  "bulletedList",
                  "numberedList",
                  "undo",
                  "redo",
                ],
              }}
              onChange={(event, editor) => {
                setBodyHtml(editor.getData());
              }}
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-800">Products</h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Add product name and price. After the agent is saved, products are created with that
                  agent id.
                </p>
              </div>
              <button
                type="button"
                onClick={addProductRow}
                className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Add product
              </button>
            </div>

            {isEdit && existingProducts.length ? (
              <div className="mt-3 space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Existing products
                </p>
                {existingProducts.map((product) => (
                  <div
                    key={product.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                  >
                    <span className="font-medium text-slate-800">{product.name}</span>
                    <span className="font-semibold text-slate-700">
                      ₹{Number(product.price || 0).toLocaleString("en-IN")}
                    </span>
                  </div>
                ))}
              </div>
            ) : null}

            <div className="mt-3 space-y-3">
              {products.map((row, index) => (
                <div
                  key={row.key}
                  className="grid gap-3 rounded-xl border border-slate-200 bg-white p-3 sm:grid-cols-[1fr_140px_auto]"
                >
                  <label className="text-xs font-semibold text-slate-600">
                    Product name
                    <input
                      className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal"
                      value={row.name}
                      onChange={(e) => updateProductRow(row.key, "name", e.target.value)}
                      placeholder={`Product ${index + 1}`}
                    />
                  </label>
                  <label className="text-xs font-semibold text-slate-600">
                    Price
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal"
                      value={row.price}
                      onChange={(e) => updateProductRow(row.key, "price", e.target.value)}
                      placeholder="2499"
                    />
                  </label>
                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={() => removeProductRow(row.key)}
                      disabled={products.length <= 1}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-40"
                      aria-label="Remove product"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <button
              type="button"
              className="px-4 py-2 border rounded-md hover:bg-gray-100"
              onClick={() => navigate("/agents_page")}
              disabled={saving}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700"
              disabled={saving}
            >
              {saving ? "Saving..." : isEdit ? "Update" : "Save"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
