"use client";

import Navbar from "@/components/Navbar";

export default function AppShell({ user, title, subtitle, children }) {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950">
      <Navbar user={user} />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        {(title || subtitle) && (
          <div className="mb-6">
            {title && (
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                {title}
              </h1>
            )}
            {subtitle && (
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{subtitle}</p>
            )}
          </div>
        )}

        {children}
      </main>

      <footer className="border-t border-slate-200 bg-white py-5 print:hidden dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-2 px-4 text-xs text-slate-500 dark:text-slate-400 sm:flex-row sm:items-center sm:px-6">
          <p>
            <strong className="text-slate-700 dark:text-slate-200">BolForm AI</strong> — Voice-Powered
            Smart Form Filler (English, Urdu &amp; Roman Urdu)
          </p>
          <p>
            Built by <strong className="text-slate-700 dark:text-slate-200">Zain</strong> •{" "}
            <a
              href="https://github.com/mzain111/bolform-ai"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-indigo-700 hover:underline dark:text-indigo-400"
            >
              github.com/mzain111/bolform-ai
            </a>
          </p>
        </div>
      </footer>
    </div>
  );
}
