"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AlertCircle,
  Download,
  Eye,
  EyeOff,
  FileCheck2,
  FileText,
  History,
  Loader2,
  MessageCircle,
  Pencil,
  Printer,
  Save,
  ScanLine,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { usePreferences } from "@/components/PreferencesProvider";
import { buildWhatsAppShareUrl, downloadFormPdf } from "@/lib/exportUtils";
import { maskSensitiveValue } from "@/lib/formatters";

const SOURCE_TABS = [
  { id: "all", label: "All Forms" },
  { id: "template", label: "Templates" },
  { id: "scanned", label: "Scanned" },
  { id: "custom", label: "Custom" },
];

export default function HistoryWorkspace() {
  const { uiLang } = usePreferences();
  const isUrdu = uiLang === "ur";

  const [forms, setForms] = useState([]);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [maskSensitive, setMaskSensitive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [editingForm, setEditingForm] = useState(null);
  const [editValues, setEditValues] = useState({});
  const [editStatus, setEditStatus] = useState("completed");
  const [savingEdit, setSavingEdit] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setLoading(true);
      setDebouncedSearch(search.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadForms() {
      try {
        const params = new URLSearchParams();
        if (debouncedSearch) params.set("search", debouncedSearch);
        if (sourceFilter !== "all") params.set("sourceType", sourceFilter);

        const response = await fetch(`/api/forms?${params.toString()}`, {
          signal: controller.signal,
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          setError(data.error || "Failed to load saved forms.");
          setLoading(false);
          return;
        }
        setError("");
        setForms(Array.isArray(data.forms) ? data.forms : []);
        setLoading(false);
      } catch (err) {
        if (err?.name === "AbortError") return;
        setError("Network error while loading saved forms.");
        setLoading(false);
      }
    }

    loadForms();
    return () => controller.abort();
  }, [debouncedSearch, sourceFilter]);

  function openEditModal(form) {
    setEditingForm(form);
    setEditValues(form.values || {});
    setEditStatus(form.status || "completed");
  }

  async function handleSaveEdit(event) {
    event.preventDefault();
    if (!editingForm) return;
    setSavingEdit(true);
    setError("");
    try {
      const response = await fetch(`/api/forms/${editingForm._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          values: editValues,
          status: editStatus,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error || "Unable to update form submission.");
        return;
      }
      setForms((prev) =>
        prev.map((item) => (item._id === editingForm._id ? data.form : item))
      );
      setEditingForm(null);
    } catch {
      setError("Network error while updating form.");
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDelete(id) {
    setDeletingId(id);
    setError("");
    try {
      const response = await fetch(`/api/forms/${id}`, { method: "DELETE" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error || "Unable to delete form submission.");
        return;
      }
      setForms((prev) => prev.filter((item) => item._id !== id));
      setConfirmDeleteId(null);
    } catch {
      setError("Network error while deleting form.");
    } finally {
      setDeletingId(null);
    }
  }

  function handleExportJson(form) {
    const payload = {
      title: form.title,
      titleUrdu: form.titleUrdu,
      sourceType: form.sourceType,
      status: form.status,
      submittedAt: form.createdAt,
      fields: (form.fields || []).map((f) => ({
        id: f.id,
        label: f.label,
        labelUrdu: f.labelUrdu,
        value: form.values?.[f.id] || "",
      })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${(form.title || "bolform")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const totalSavedCount = forms.length;
  const completedCount = forms.filter((f) => f.status === "completed").length;
  const scannedCount = forms.filter((f) => f.sourceType === "scanned").length;

  return (
    <div className="space-y-6">
      {/* Compact 3-Card KPI Summary Strip */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {isUrdu ? "محفوظ فارمز" : "Total Saved Forms"}
            </p>
            <p className="mt-0.5 text-xl font-extrabold text-slate-900 dark:text-white">
              {totalSavedCount}
            </p>
          </div>
          <History className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
        </div>
        <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {isUrdu ? "مکمل شدہ" : "Completed"}
            </p>
            <p className="mt-0.5 text-xl font-extrabold text-slate-900 dark:text-white">
              {completedCount}
            </p>
          </div>
          <FileCheck2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
        </div>
        <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {isUrdu ? "اسکین شدہ فارمز" : "Scanned OCR"}
            </p>
            <p className="mt-0.5 text-xl font-extrabold text-slate-900 dark:text-white">
              {scannedCount}
            </p>
          </div>
          <ScanLine className="h-5 w-5 text-amber-600 dark:text-amber-400" />
        </div>
      </div>

      {/* Search, Filter & Sensitive Data Masking */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search saved forms by title..."
            className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {SOURCE_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setLoading(true);
                setSourceFilter(tab.id);
              }}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                sourceFilter === tab.id
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              }`}
            >
              {tab.label}
            </button>
          ))}

          <button
            type="button"
            onClick={() => setMaskSensitive((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
              maskSensitive
                ? "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
            }`}
          >
            {maskSensitive ? (
              <EyeOff className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
            ) : (
              <Eye className="h-3.5 w-3.5 text-slate-500" />
            )}
            <span>{maskSensitive ? "Sensitive Data Masked" : "Mask Sensitive Data"}</span>
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            />
          ))}
        </div>
      ) : forms.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
            <History className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
            No saved forms yet
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-600 dark:text-slate-400">
            Fill a template, scan a paper form, or build a custom form by voice
            to save submissions here.
          </p>
          <Link
            href="/fill"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <Sparkles className="h-4 w-4" />
            <span>Open Smart Form</span>
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {forms.map((form) => {
            const filledCount = (form.fields || []).filter((f) =>
              String(form.values?.[f.id] || "").trim()
            ).length;
            const isConfirming = confirmDeleteId === form._id;
            const isDeleting = deletingId === form._id;

            return (
              <div
                key={form._id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-indigo-700 ring-1 ring-indigo-200 dark:bg-indigo-950/70 dark:text-indigo-300 dark:ring-indigo-800">
                      <FileText className="h-3 w-3" />
                      {form.sourceType || "template"}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                        form.status === "completed"
                          ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800"
                          : "bg-amber-50 text-amber-800 ring-1 ring-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-800"
                      }`}
                    >
                      {form.status || "completed"}
                    </span>
                  </div>

                  {isUrdu && form.titleUrdu ? (
                    <>
                      <h3
                        dir="rtl"
                        lang="ur"
                        className="urdu-text mt-3 text-right text-lg font-bold text-slate-900 dark:text-white"
                      >
                        {form.titleUrdu}
                      </h3>
                      <p className="text-xs font-medium text-indigo-700 dark:text-indigo-400">
                        {form.title}
                      </p>
                    </>
                  ) : (
                    <>
                      <h3 className="mt-3 text-lg font-bold text-slate-900 dark:text-white">
                        {form.title}
                      </h3>
                      {form.titleUrdu && (
                        <p
                          dir="rtl"
                          lang="ur"
                          className="urdu-text text-right text-xs font-medium text-indigo-800 dark:text-indigo-300"
                        >
                          {form.titleUrdu}
                        </p>
                      )}
                    </>
                  )}

                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    {filledCount} / {form.fields?.length || 0} fields filled •{" "}
                    {new Intl.DateTimeFormat("en-PK", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    }).format(new Date(form.createdAt))}
                  </p>

                  <div className="mt-3 space-y-1 rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-950/70">
                    {(form.fields || []).slice(0, 3).map((field) => {
                      const rawValue = String(form.values?.[field.id] || "");
                      const displayedValue = rawValue
                        ? maskSensitive
                          ? maskSensitiveValue(field.id, field.type, rawValue)
                          : rawValue
                        : "—";

                      return (
                        <div
                          key={field.id}
                          className="flex items-center justify-between gap-2"
                        >
                          <span
                            dir={isUrdu && field.labelUrdu ? "rtl" : undefined}
                            className="truncate text-slate-500 dark:text-slate-400"
                          >
                            {isUrdu && field.labelUrdu
                              ? field.labelUrdu
                              : field.label}
                          </span>
                          <span className="truncate font-semibold text-slate-800 dark:text-slate-100">
                            {displayedValue}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditModal(form)}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExportJson(form)}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>JSON</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadFormPdf({
                          title: form.title,
                          subtitle: form.titleUrdu,
                          fields: form.fields || [],
                          values: form.values || {},
                          status: form.status || "completed",
                          submittedAt: form.createdAt,
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/70 dark:text-indigo-300 dark:hover:bg-indigo-900/60"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>PDF</span>
                    </button>
                    <a
                      href={buildWhatsAppShareUrl({
                        title: form.title,
                        fields: form.fields || [],
                        values: form.values || {},
                      })}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300 dark:hover:bg-emerald-900/60"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span>WhatsApp</span>
                    </a>
                    <Link
                      href={`/forms/${form._id}/print`}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      <span>Print</span>
                    </Link>
                  </div>

                  {isConfirming ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleDelete(form._id)}
                        disabled={isDeleting}
                        className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                      >
                        {isDeleting && (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        )}
                        <span>Confirm</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs text-slate-600"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(form._id)}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-500 hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Edit Form Modal */}
      {editingForm && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/60 p-4 backdrop-blur-xs"
        >
          <div className="my-6 w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Edit {isUrdu && editingForm.titleUrdu ? editingForm.titleUrdu : editingForm.title}
              </h2>
              <button
                type="button"
                onClick={() => setEditingForm(null)}
                aria-label="Close edit modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="mt-4 space-y-3.5 max-h-[70vh] overflow-y-auto pr-1">
              {(editingForm.fields || []).map((field) => (
                <div key={field.id}>
                  <label
                    dir={isUrdu && field.labelUrdu ? "rtl" : undefined}
                    className={`mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200 ${
                      isUrdu && field.labelUrdu ? "urdu-text text-right" : ""
                    }`}
                  >
                    {isUrdu && field.labelUrdu ? field.labelUrdu : field.label}
                  </label>
                  {field.type === "textarea" ? (
                    <textarea
                      rows={2}
                      value={editValues[field.id] || ""}
                      onChange={(e) =>
                        setEditValues((prev) => ({
                          ...prev,
                          [field.id]: e.target.value,
                        }))
                      }
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                  ) : field.type === "select" ? (
                    <select
                      value={editValues[field.id] || ""}
                      onChange={(e) =>
                        setEditValues((prev) => ({
                          ...prev,
                          [field.id]: e.target.value,
                        }))
                      }
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    >
                      <option value="">Select...</option>
                      {(field.options || []).map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  ) : field.type === "checkbox" ? (
                    <label className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100">
                      <input
                        type="checkbox"
                        checked={
                          String(editValues[field.id] || "").toLowerCase() ===
                            "yes" || editValues[field.id] === true
                        }
                        onChange={(e) =>
                          setEditValues((prev) => ({
                            ...prev,
                            [field.id]: e.target.checked ? "Yes" : "No",
                          }))
                        }
                        className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                      />
                      <span>
                        {String(editValues[field.id] || "").toLowerCase() ===
                        "yes"
                          ? "Yes"
                          : "No"}
                      </span>
                    </label>
                  ) : (
                    <input
                      type={field.type || "text"}
                      value={editValues[field.id] || ""}
                      onChange={(e) =>
                        setEditValues((prev) => ({
                          ...prev,
                          [field.id]: e.target.value,
                        }))
                      }
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                  )}
                </div>
              ))}

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Submission Status
                </label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  <option value="completed">Completed</option>
                  <option value="draft">Draft</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingForm(null)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {savingEdit ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  <span>Save Changes</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
