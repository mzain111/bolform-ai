"use client";

import { useState } from "react";
import { CheckCircle2, Mic, Sparkles } from "lucide-react";

const DEMO_SCENARIOS = [
  {
    id: "mixed",
    badge: "Urdu + English Mix",
    speech:
      "\"Mera naam Zain Ali hai, age 26 years, phone 0300-1234567, aur fever ke sath throat pain hai.\"",
    fields: [
      { label: "Patient Full Name", value: "Zain Ali", filled: true },
      { label: "Age (Years)", value: "26", filled: true },
      { label: "Phone Number", value: "0300-1234567", filled: true },
      {
        label: "Primary Symptoms",
        value: "Fever and throat pain",
        filled: true,
      },
      { label: "Emergency Contact", value: "Missing (Required)", filled: false },
    ],
    feedbackEn: "Filled 4 fields. Missing required field: Emergency Contact.",
    feedbackUr: "4 خانے پُر ہو گئے۔ باقی ضروری خانہ: ہنگامی رابطہ۔",
  },
  {
    id: "english",
    badge: "English Speech",
    speech:
      "\"Applicant Sara Khan, email sara@example.com, applying for Software Engineer with 3 years experience in Lahore.\"",
    fields: [
      { label: "Full Name", value: "Sara Khan", filled: true },
      { label: "Email Address", value: "sara@example.com", filled: true },
      { label: "Position Applied For", value: "Software Engineer", filled: true },
      { label: "Years of Experience", value: "3", filled: true },
      { label: "Current City", value: "Lahore", filled: true },
    ],
    feedbackEn: "All 5 required job application fields filled cleanly!",
    feedbackUr: "ملازمت کی درخواست کے تمام ضروری خانے پُر ہو گئے!",
  },
];

export default function LandingDemoPreview() {
  const [selectedId, setSelectedId] = useState("mixed");
  const active =
    DEMO_SCENARIOS.find((s) => s.id === selectedId) || DEMO_SCENARIOS[0];

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-lg shadow-slate-200/70 dark:border-slate-800 dark:bg-slate-900 dark:shadow-none">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-400">
              Interactive Voice Preview
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Click a speech sample below</p>
          </div>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1 text-xs font-semibold dark:border-slate-700 dark:bg-slate-950">
          {DEMO_SCENARIOS.map((scenario) => (
            <button
              key={scenario.id}
              type="button"
              onClick={() => setSelectedId(scenario.id)}
              className={`rounded-md px-2.5 py-1 transition-colors ${
                selectedId === scenario.id
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
              }`}
            >
              {scenario.badge}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 rounded-xl border border-indigo-100 bg-indigo-50/60 p-3.5 dark:border-indigo-900/50 dark:bg-indigo-950/40">
        <div className="flex items-center gap-2 text-xs font-semibold text-indigo-800 dark:text-indigo-300">
          <Mic className="h-3.5 w-3.5" />
          <span>Spoken Input ({active.badge})</span>
        </div>
        <p className="mt-1.5 text-sm font-medium italic text-slate-800 dark:text-slate-200">
          {active.speech}
        </p>
      </div>

      <div className="mt-4 space-y-2">
        {active.fields.map((field) => (
          <div
            key={field.label}
            className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs ${
              field.filled
                ? "border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/60"
                : "border-amber-300 bg-amber-50/70 dark:border-amber-800 dark:bg-amber-950/30"
            }`}
          >
            <span className="font-medium text-slate-600 dark:text-slate-400">{field.label}</span>
            <span
              className={`inline-flex items-center gap-1 font-semibold ${
                field.filled
                  ? "text-slate-900 dark:text-slate-100"
                  : "text-amber-800 dark:text-amber-300"
              }`}
            >
              {field.filled && (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              )}
              {field.value}
            </span>
          </div>
        ))}
      </div>

      <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950">
        <p className="font-medium text-slate-800 dark:text-slate-200">{active.feedbackEn}</p>
        <p
          dir="rtl"
          lang="ur"
          className="urdu-text mt-1 text-right text-sm text-indigo-900 dark:text-indigo-300"
        >
          {active.feedbackUr}
        </p>
      </div>
    </div>
  );
}
