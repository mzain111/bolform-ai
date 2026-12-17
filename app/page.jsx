import Link from "next/link";
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  FileSpreadsheet,
  Languages,
  Mic,
  Printer,
  SlidersHorizontal,
  Volume2,
} from "lucide-react";
import LandingDemoPreview from "@/components/LandingDemoPreview";
import Navbar from "@/components/Navbar";

const FORM_SOURCES = [
  {
    title: "Pre-Built Smart Templates",
    description:
      "Start immediately with Hospital Patient Intake, Job Application, University Admission, or Customer KYC forms.",
    icon: FileSpreadsheet,
  },
  {
    title: "Scan Blank Paper Form",
    description:
      "Snap or upload a photo of any physical paper form — Gemini Vision converts it into an interactive digital form automatically.",
    icon: Camera,
  },
  {
    title: "Custom Form Builder",
    description:
      "Add or remove fields on the fly with English & Urdu labels, select options, and required-field validation.",
    icon: SlidersHorizontal,
  },
];

const VOICE_FEATURES = [
  {
    title: "Dual Voice Input Modes",
    description:
      "Record mixed English + Urdu audio directly via MediaRecorder for Gemini, or use live SpeechRecognition dictation & text fallback.",
    icon: Mic,
  },
  {
    title: "Missing-Field Assistant",
    description:
      "Keeps already-filled answers safe, highlights unfilled required fields, and lets you tap the mic again to finish only what's missing.",
    icon: Languages,
  },
  {
    title: "Read-Aloud & PDF Print",
    description:
      "Hear missing-field prompts or filled summaries aloud in English or Urdu, export JSON, or print a clean PDF form sheet.",
    icon: Volume2,
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950">
      <Navbar />

      <main className="flex-1">
        {/* Hero */}
        <section className="border-b border-slate-200/80 bg-gradient-to-b from-white via-indigo-50/35 to-slate-50 dark:border-slate-800 dark:from-slate-950 dark:via-indigo-950/20 dark:to-slate-950">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:py-20">
            <div className="lg:col-span-6">
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1.5 text-xs font-semibold text-indigo-800 dark:border-indigo-900/60 dark:bg-indigo-950/60 dark:text-indigo-300">
                <Mic className="h-3.5 w-3.5" />
                <span>English, Urdu (اردو) &amp; Roman Urdu Voice AI</span>
              </div>

              <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-5xl">
                Speak once. Fill any form in{" "}
                <span className="text-indigo-600 dark:text-indigo-400">English &amp; Urdu</span>.
              </h1>

              <p className="mt-5 text-lg leading-relaxed text-slate-600 dark:text-slate-300">
                BolForm AI turns natural speech or a photo of a blank paper form
                into completed, validated digital submissions — complete with
                missing-field voice prompts and one-click PDF printing.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Link
                  href="/fill"
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700"
                >
                  <span>Start Voice Form Fill</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/register"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <span>Create Free Account</span>
                </Link>
              </div>

              <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Mixed Urdu + English audio
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Paper form OCR builder
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Printer className="h-4 w-4 text-indigo-600" />
                  Print &amp; JSON export
                </span>
              </div>
            </div>

            <div id="demo" className="lg:col-span-6">
              <LandingDemoPreview />
            </div>
          </div>
        </section>

        {/* 3 Form Sources */}
        <section id="sources" className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-widest text-indigo-700 dark:text-indigo-400">
              Three Ways to Start
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
              Use templates, scan a paper sheet, or build custom fields
            </h2>
          </div>

          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {FORM_SOURCES.map(({ title, description, icon: Icon }) => (
              <div
                key={title}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Bilingual Voice Workflow */}
        <section
          id="workflow"
          className="border-y border-slate-200 bg-white py-14 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid gap-8 md:grid-cols-3">
              {VOICE_FEATURES.map(({ title, description, icon: Icon }) => (
                <div key={title} className="flex flex-col">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-900 text-white dark:bg-indigo-600">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
                    {title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white py-6 dark:border-slate-800 dark:bg-slate-950">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-3 px-4 text-xs text-slate-500 dark:text-slate-400 sm:flex-row sm:items-center sm:px-6">
          <p>
            <strong className="text-slate-700 dark:text-slate-200">BolForm AI</strong> — Voice-Powered
            Smart Form Filler
          </p>
          <p>
            Created by <strong className="text-slate-700 dark:text-slate-200">Zain</strong> •{" "}
            <a
              href="https://github.com/mzain111/bolform-ai"
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-indigo-700 hover:underline dark:text-indigo-400"
            >
              https://github.com/mzain111/bolform-ai
            </a>
          </p>
        </div>
      </footer>
    </div>
  );
}
