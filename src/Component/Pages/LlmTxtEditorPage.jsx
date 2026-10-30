import React, { useEffect, useMemo, useState } from "react";
import Cookies from "js-cookie";
import toast from "react-hot-toast";
import { PARAG_ADMIN_EMAIL, isParagAdminUser } from "../../utils/authRoles";

const STORAGE_KEY = "llm_txt_editor_sites";

const LLM_SITES = [
  {
    id: "richa",
    name: "Richa AI",
    subtitle: "This panel",
    website: "https://www.richasales.com/",
    fileUrl: "/llm.txt",
  },
  {
    id: "ibhrms",
    name: "IBHRMS",
    subtitle: "HR management",
    website: "https://www.ibhrms.com/",
  },
  {
    id: "redjinni",
    name: "Redjinni",
    subtitle: "Redjinni Industries",
    website: "https://www.redjinni.com/",
  },
  {
    id: "infinitybrains",
    name: "Infinity Brains",
    subtitle: "IT services",
    website: "https://www.infinitybrains.com/",
    fileUrl: "/llm-sites/infinitybrains.txt",
  },
  {
    id: "smlk",
    name: "SMlLK",
    subtitle: "Shree Mahalakshmi Krupa",
  },
  {
    id: "redrestro",
    name: "Redrestro",
    subtitle: "Restaurant management",
    website: "https://www.redrestro.com/",
  },
];

const readStore = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
};

const writeStore = (next) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
};

const formatSavedAt = (value) => {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
};

export default function LlmTxtEditorPage() {
  const canAccess =
    isParagAdminUser() ||
    String(Cookies.get("email") || "").trim().toLowerCase() === PARAG_ADMIN_EMAIL;

  const [selectedId, setSelectedId] = useState(LLM_SITES[0].id);
  const [content, setContent] = useState("");
  const [savedSnapshot, setSavedSnapshot] = useState("");
  const [savedAt, setSavedAt] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const selectedSite = useMemo(
    () => LLM_SITES.find((s) => s.id === selectedId) || LLM_SITES[0],
    [selectedId]
  );

  const dirty = content !== savedSnapshot;

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      const store = readStore();
      const saved = store[selectedId];
      const savedContent =
        typeof saved?.content === "string" && saved.content.trim() !== ""
          ? saved.content
          : null;

      if (savedContent != null) {
        if (!cancelled) {
          setContent(savedContent);
          setSavedSnapshot(savedContent);
          setSavedAt(saved?.updatedAt || "");
          setLoading(false);
        }
        return;
      }

      const site = LLM_SITES.find((s) => s.id === selectedId);
      if (site?.fileUrl) {
        try {
          const res = await fetch(site.fileUrl, { cache: "no-store" });
          const text = res.ok ? await res.text() : "";
          if (!cancelled) {
            setContent(text);
            setSavedSnapshot(text);
            setSavedAt("");
          }
        } catch {
          if (!cancelled) {
            setContent("");
            setSavedSnapshot("");
            setSavedAt("");
            toast.error("Could not load llm.txt from this site");
          }
        } finally {
          if (!cancelled) setLoading(false);
        }
        return;
      }

      if (!cancelled) {
        setContent("");
        setSavedSnapshot("");
        setSavedAt("");
        setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [selectedId]);

  const switchSite = (id) => {
    if (id === selectedId) return;
    if (dirty && !window.confirm("You have unsaved changes. Switch site anyway?")) return;
    setSelectedId(id);
    setContent("");
    setSavedSnapshot("");
    setSavedAt("");
    setLoading(true);
  };

  const handleSave = () => {
    setSaving(true);
    try {
      const next = {
        ...readStore(),
        [selectedId]: {
          content,
          updatedAt: new Date().toISOString(),
        },
      };
      writeStore(next);
      setSavedSnapshot(content);
      setSavedAt(next[selectedId].updatedAt);
      toast.success(`${selectedSite.name} llm.txt saved in this browser`);
    } catch (err) {
      toast.error(err?.message || "Failed to save llm.txt");
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content || "");
      toast.success("Copied llm.txt");
    } catch {
      toast.error("Could not copy");
    }
  };

  const handleDownload = () => {
    const blob = new Blob([content || ""], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "llm.txt";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleLoadFromFile = async () => {
    if (!selectedSite.fileUrl) return;
    if (dirty && !window.confirm("Replace the editor with the current published llm.txt?")) return;
    setLoading(true);
    try {
      const res = await fetch(selectedSite.fileUrl, { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load llm.txt");
      const text = await res.text();
      setContent(text);
      toast.success("Loaded llm.txt from this site");
    } catch (err) {
      toast.error(err?.message || "Could not load llm.txt");
    } finally {
      setLoading(false);
    }
  };

  const handleDiscard = () => {
    if (!dirty) return;
    setContent(savedSnapshot);
  };

  if (!canAccess) {
    return <div className="p-6 text-sm text-slate-700">Unauthorized</div>;
  }

  return (
    <div className="p-4 sm:p-6">
      <div className="mx-auto max-w-7xl">
        <div className="mb-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-100 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            Admin
          </div>
          <h2 className="mt-2 text-2xl font-extrabold text-gray-800 sm:text-3xl">
            LLM.txt editor
          </h2>
          <p className="mt-1 text-sm text-gray-600">
            Edit llm.txt for each site. Content is saved in this browser only (localStorage).
          </p>
        </div>

        <div className="flex flex-col gap-4 lg:flex-row lg:items-stretch">
          <aside className="w-full shrink-0 lg:w-64">
            <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
              <div className="mb-2 px-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Edit site
              </div>
              <div className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
                {LLM_SITES.map((site) => {
                  const active = site.id === selectedId;
                  return (
                    <button
                      key={site.id}
                      type="button"
                      onClick={() => switchSite(site.id)}
                      className={`min-w-[148px] rounded-xl px-3 py-2.5 text-left transition lg:min-w-0 ${
                        active
                          ? "bg-slate-800 text-white"
                          : "bg-slate-50 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold">{site.name}</span>
                        {site.id === "richa" ? (
                          <span
                            className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                              active ? "bg-white/15 text-white" : "bg-indigo-50 text-indigo-700"
                            }`}
                          >
                            This
                          </span>
                        ) : null}
                      </div>
                      <div className={`mt-0.5 text-xs ${active ? "text-slate-300" : "text-slate-500"}`}>
                        {site.subtitle}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>

          <section className="min-w-0 flex-1 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  {selectedSite.name}
                  <span className="ml-2 text-sm font-semibold text-slate-500">llm.txt</span>
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  {savedAt
                    ? `Last saved in this browser: ${formatSavedAt(savedAt)}`
                    : selectedSite.fileUrl
                      ? "Showing published llm.txt until you save a browser copy."
                      : "Not saved yet. Save keeps a copy in this browser."}
                  {dirty ? " · Unsaved changes" : ""}
                </p>
                {selectedSite.website ? (
                  <a
                    href={selectedSite.website}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-block text-xs font-medium text-indigo-600 hover:underline"
                  >
                    {selectedSite.website}
                  </a>
                ) : null}
              </div>

              <div className="flex flex-wrap gap-2">
                {selectedSite.fileUrl ? (
                  <button
                    type="button"
                    onClick={handleLoadFromFile}
                    disabled={loading}
                    className="rounded-xl bg-gray-200 px-3 py-2 text-sm font-semibold hover:bg-gray-300 disabled:opacity-60"
                  >
                    Load from file
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={handleDiscard}
                  disabled={!dirty || loading}
                  className="rounded-xl bg-gray-200 px-3 py-2 text-sm font-semibold hover:bg-gray-300 disabled:opacity-60"
                >
                  Discard
                </button>
                <button
                  type="button"
                  onClick={handleCopy}
                  disabled={loading}
                  className="rounded-xl bg-gray-200 px-3 py-2 text-sm font-semibold hover:bg-gray-300 disabled:opacity-60"
                >
                  Copy
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  disabled={loading}
                  className="rounded-xl bg-gray-200 px-3 py-2 text-sm font-semibold hover:bg-gray-300 disabled:opacity-60"
                >
                  Download
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving || loading}
                  className="rounded-xl bg-slate-800 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-900 disabled:opacity-60"
                >
                  {saving ? "Saving..." : "Save"}
                </button>
              </div>
            </div>

            {loading ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-10 text-center text-sm text-slate-500">
                Loading…
              </div>
            ) : (
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                spellCheck={false}
                className="h-[min(68vh,720px)] min-h-[420px] w-full resize-y rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 font-mono text-sm leading-6 text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                placeholder={`Write llm.txt for ${selectedSite.name}...`}
              />
            )}

            <div className="mt-2 flex justify-between text-xs text-slate-500">
              <span>
                {content.length.toLocaleString()} characters · {content ? content.split(/\r?\n/).length : 0} lines
              </span>
              <span>Saved in localStorage only</span>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
