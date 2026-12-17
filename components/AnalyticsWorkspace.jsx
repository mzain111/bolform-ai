"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Clock,
  FileCheck2,
  FileText,
  Languages,
  Loader2,
  Printer,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserX,
} from "lucide-react";
import { usePreferences } from "@/components/PreferencesProvider";

function formatDuration(seconds) {
  if (typeof seconds !== "number" || Number.isNaN(seconds) || seconds <= 0) {
    return "—";
  }
  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60);
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${secs}s`;
}

export default function AnalyticsWorkspace() {
  const router = useRouter();
  const { uiLang } = usePreferences();
  const isUrdu = uiLang === "ur";

  const [forms, setForms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");

  const [confirmScope, setConfirmScope] = useState(null); // "history" | "account" | null
  const [deletingScope, setDeletingScope] = useState(null);

  useEffect(() => {
    const controller = new AbortController();

    async function loadAnalytics() {
      try {
        const response = await fetch("/api/forms", {
          signal: controller.signal,
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          setError(data.error || "Unable to load analytics data.");
          setLoading(false);
          return;
        }
        setForms(Array.isArray(data.forms) ? data.forms : []);
        setError("");
        setLoading(false);
      } catch (err) {
        if (err?.name === "AbortError") return;
        setError("Network error while loading analytics.");
        setLoading(false);
      }
    }

    loadAnalytics();
    return () => controller.abort();
  }, []);

  async function handlePrivacyDelete(scope) {
    setDeletingScope(scope);
    setError("");
    setStatusMessage("");

    try {
      const response = await fetch("/api/privacy", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scope }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error || "Failed to execute privacy deletion.");
        return;
      }

      if (scope === "account") {
        router.push("/login");
        router.refresh();
        return;
      }

      setForms([]);
      setConfirmScope(null);
      setStatusMessage(
        `Deleted ${data.deletedFormsCount ?? 0} saved form submission(s) from your history.`
      );
    } catch {
      setError("Network error while deleting data.");
    } finally {
      setDeletingScope(null);
    }
  }

  const totalForms = forms.length;
  const completedForms = forms.filter((f) => f.status === "completed").length;
  const completionRate =
    totalForms > 0 ? Math.round((completedForms / totalForms) * 100) : 0;

  const scannedCount = forms.filter((f) => f.sourceType === "scanned").length;
  const templateCount = forms.filter(
    (f) => !f.sourceType || f.sourceType === "template"
  ).length;
  const customCount = forms.filter((f) => f.sourceType === "custom").length;
  const aiAssistedCount = forms.filter(
    (f) =>
      f.sourceType === "scanned" ||
      typeof f.aiMetadata?.averageConfidence === "number"
  ).length;

  const durationEntries = forms
    .map((f) => f.completionTimeSeconds)
    .filter((n) => typeof n === "number" && n >= 0);
  const avgCompletionSeconds =
    durationEntries.length > 0
      ? Math.round(
          durationEntries.reduce((sum, n) => sum + n, 0) / durationEntries.length
        )
      : null;

  const confidenceEntries = forms
    .map((f) => f.aiMetadata?.averageConfidence)
    .filter((n) => typeof n === "number");
  const avgAiConfidence =
    confidenceEntries.length > 0
      ? Math.round(
          confidenceEntries.reduce((sum, n) => sum + n, 0) /
            confidenceEntries.length
        )
      : null;

  const languageCounts = {
    en: 0,
    ur: 0,
    "roman-ur": 0,
    mixed: 0,
  };
  for (const form of forms) {
    const primary = form.aiMetadata?.detectedLanguage?.primary;
    if (primary && primary in languageCounts) {
      languageCounts[primary] += 1;
    }
  }
  const totalLanguageSamples = Object.values(languageCounts).reduce(
    (a, b) => a + b,
    0
  );

  const sourceBreakdown = [
    {
      id: "template",
      label: isUrdu ? "تیار شدہ ٹیمپلیٹس" : "Templates",
      count: templateCount,
      color: "bg-indigo-600",
      stroke: "#4f46e5",
    },
    {
      id: "scanned",
      label: isUrdu ? "اسکین شدہ او سی آر" : "Scanned OCR",
      count: scannedCount,
      color: "bg-emerald-500",
      stroke: "#10b981",
    },
    {
      id: "custom",
      label: isUrdu ? "کسٹم فارمز" : "Custom",
      count: customCount,
      color: "bg-amber-500",
      stroke: "#f59e0b",
    },
  ];

  // SVG Donut ring geometry (radius = 38, circumference ~= 238.76)
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  let runningOffset = 0;

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div
              key={idx}
              className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            />
          ))}
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
          <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
          <span>{error}</span>
        </div>
      )}

      {statusMessage && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* 5 Executive KPI Cards */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span className={isUrdu ? "urdu-text" : ""}>
              {isUrdu ? "مکمل شدہ فارمز" : "Completed Forms"}
            </span>
            <FileCheck2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
            {completedForms}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {totalForms} total saved
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span className={isUrdu ? "urdu-text" : ""}>
              {isUrdu ? "دستاویزات پراسیس" : "Documents Processed"}
            </span>
            <ScanLine className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
            {aiAssistedCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {scannedCount} paper OCR scans
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span className={isUrdu ? "urdu-text" : ""}>
              {isUrdu ? "تکمیل کی شرح" : "Completion Rate"}
            </span>
            <BarChart3 className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
            {completionRate}%
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {totalForms - completedForms} draft(s)
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span className={isUrdu ? "urdu-text" : ""}>
              {isUrdu ? "اوسط وقت" : "Avg. Completion Time"}
            </span>
            <Clock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
            {formatDuration(avgCompletionSeconds)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {durationEntries.length} timed submission(s)
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span className={isUrdu ? "urdu-text" : ""}>
              {isUrdu ? "اے آئی اعتماد" : "AI Extraction Score"}
            </span>
            <Sparkles className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
            {avgAiConfidence !== null ? `${avgAiConfidence}%` : "—"}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {confidenceEntries.length} AI-scored form(s)
          </p>
        </div>
      </section>

      {/* Visual Breakdowns */}
      <section className="grid gap-6 lg:grid-cols-2">
        {/* Form Source Distribution */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            {isUrdu ? "فارم ذرائع کی تقسیم" : "Form Source Distribution"}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Templates vs. paper OCR scans vs. custom builder
          </p>

          <div className="mt-5 flex flex-col items-center gap-6 sm:flex-row">
            <svg
              viewBox="0 0 100 100"
              className="h-32 w-32 shrink-0 -rotate-90"
              aria-label="Form source distribution chart"
            >
              <circle
                cx="50"
                cy="50"
                r={radius}
                fill="none"
                strokeWidth="12"
                className="stroke-slate-100 dark:stroke-slate-800"
              />
              {totalForms > 0 &&
                sourceBreakdown.map((item) => {
                  const pct = item.count / totalForms;
                  const segLength = pct * circumference;
                  const dashOffset = -runningOffset;
                  runningOffset += segLength;
                  if (item.count === 0) return null;
                  return (
                    <circle
                      key={item.id}
                      cx="50"
                      cy="50"
                      r={radius}
                      fill="none"
                      stroke={item.stroke}
                      strokeWidth="12"
                      strokeDasharray={`${segLength} ${circumference}`}
                      strokeDashoffset={dashOffset}
                    />
                  );
                })}
            </svg>

            <div className="w-full flex-1 space-y-3">
              {sourceBreakdown.map((item) => {
                const pct =
                  totalForms > 0
                    ? Math.round((item.count / totalForms) * 100)
                    : 0;
                return (
                  <div key={item.id}>
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                      <span>{item.label}</span>
                      <span>
                        {item.count} ({pct}%)
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className={`h-full rounded-full ${item.color}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Detected Languages Breakdown */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2">
            <Languages className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {isUrdu ? "شناخت شدہ زبانیں" : "Detected Speech & Input Languages"}
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Distribution across English, Urdu, Roman Urdu, and Mixed inputs
          </p>

          <div className="mt-5 space-y-3.5">
            {[
              {
                key: "mixed",
                label: "Mixed Urdu + English",
                bar: "bg-indigo-600",
              },
              { key: "roman-ur", label: "Roman Urdu", bar: "bg-emerald-500" },
              { key: "ur", label: "Urdu (اردو)", bar: "bg-violet-500" },
              { key: "en", label: "English", bar: "bg-sky-500" },
            ].map((lang) => {
              const count = languageCounts[lang.key] || 0;
              const pct =
                totalLanguageSamples > 0
                  ? Math.round((count / totalLanguageSamples) * 100)
                  : 0;
              return (
                <div key={lang.key}>
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                    <span>{lang.label}</span>
                    <span>
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-all ${lang.bar}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
            {totalLanguageSamples === 0 && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No AI language telemetry recorded yet. Fill a form using voice or text AI to populate language metrics.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Recent Submissions Performance Table */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {isUrdu ? "حالیہ فارمز کی کارکردگی" : "Recent Submissions Performance"}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Latest saved submissions with duration and AI confidence
            </p>
          </div>
          <Link
            href="/history"
            className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
          >
            View All History
          </Link>
        </div>

        {forms.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
            No saved forms yet.{" "}
            <Link
              href="/fill"
              className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
            >
              Fill your first form
            </Link>
            .
          </div>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2.5 pr-4 font-semibold">Form Title</th>
                  <th className="py-2.5 px-3 font-semibold">Source</th>
                  <th className="py-2.5 px-3 font-semibold">Duration</th>
                  <th className="py-2.5 px-3 font-semibold">AI Confidence</th>
                  <th className="py-2.5 px-3 font-semibold">Status</th>
                  <th className="py-2.5 pl-3 text-right font-semibold">Print</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {forms.slice(0, 8).map((form) => (
                  <tr key={form._id} className="text-slate-700 dark:text-slate-200">
                    <td className="py-3 pr-4 font-semibold">
                      <span className="inline-flex items-center gap-1.5">
                        <FileText className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                        <span>
                          {isUrdu && form.titleUrdu ? form.titleUrdu : form.title}
                        </span>
                      </span>
                    </td>
                    <td className="py-3 px-3 capitalize">
                      {form.sourceType || "template"}
                    </td>
                    <td className="py-3 px-3">
                      {formatDuration(form.completionTimeSeconds)}
                    </td>
                    <td className="py-3 px-3">
                      {typeof form.aiMetadata?.averageConfidence === "number"
                        ? `${form.aiMetadata.averageConfidence}%`
                        : "—"}
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${
                          form.status === "completed"
                            ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                            : "bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                        }`}
                      >
                        {form.status || "completed"}
                      </span>
                    </td>
                    <td className="py-3 pl-3 text-right">
                      <Link
                        href={`/forms/${form._id}/print`}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                      >
                        <Printer className="h-3 w-3" />
                        <span>Print</span>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Privacy & Data Governance Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {isUrdu
                  ? "رازداری اور ڈیٹا کنٹرول"
                  : "Privacy & Data Governance"}
              </h2>
              <p className="mt-1 inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200">
                Transient Image Processing: Uploaded CNIC &amp; form photos are never stored in MongoDB or server disk
              </p>
            </div>
          </div>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Delete All Form History
            </h3>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Permanently remove all saved form submissions from your account while keeping your login active.
            </p>
            {confirmScope === "history" ? (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={deletingScope !== null}
                  onClick={() => handlePrivacyDelete("history")}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                >
                  {deletingScope === "history" && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  <span>Confirm Delete History</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmScope(null)}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={totalForms === 0 || deletingScope !== null}
                onClick={() => setConfirmScope("history")}
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50 dark:border-red-900/60 dark:bg-slate-900 dark:text-red-300 dark:hover:bg-red-950/50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete All Form History</span>
              </button>
            )}
          </div>

          <div className="rounded-xl border border-red-200 bg-red-50/50 p-4 dark:border-red-900/50 dark:bg-red-950/20">
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-red-900 dark:text-red-200">
              <AlertTriangle className="h-4 w-4 text-red-600 dark:text-red-400" />
              <span>Delete Account &amp; All Data</span>
            </h3>
            <p className="mt-1 text-xs text-red-800 dark:text-red-300">
              Irreversibly erase your user account, session cookie, and every saved form submission.
            </p>
            {confirmScope === "account" ? (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={deletingScope !== null}
                  onClick={() => handlePrivacyDelete("account")}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-red-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-60"
                >
                  {deletingScope === "account" && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  <span>Confirm Permanent Deletion</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmScope(null)}
                  className="rounded-xl border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={deletingScope !== null}
                onClick={() => setConfirmScope("account")}
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                <UserX className="h-3.5 w-3.5" />
                <span>Delete Account &amp; All Data</span>
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
