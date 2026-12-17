import mongoose from "mongoose";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, Mic } from "lucide-react";
import PrintTriggerButton from "@/components/PrintTriggerButton";
import { getServerSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import FormSubmission from "@/models/FormSubmission";

export const metadata = {
  title: "Printable Form Sheet — BolForm AI",
};

async function PrintableFormContent({ paramsPromise }) {
  const session = await getServerSession();
  if (!session) {
    redirect("/login");
  }

  const { id } = await paramsPromise;
  if (!id || !mongoose.Types.ObjectId.isValid(id)) {
    notFound();
  }

  await connectDB();

  const form = await FormSubmission.findOne({
    _id: id,
    userId: session.userId,
  }).lean();

  if (!form) {
    notFound();
  }

  const submittedAt = new Intl.DateTimeFormat("en-PK", {
    dateStyle: "long",
    timeStyle: "short",
  }).format(new Date(form.createdAt));

  return (
    <div className="min-h-screen bg-slate-100 py-8 px-4 print:bg-white print:p-0">
      <div className="mx-auto mb-6 flex max-w-4xl items-center justify-between gap-3 print:hidden">
        <Link
          href="/history"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Saved Forms</span>
        </Link>
        <PrintTriggerButton />
      </div>

      <article className="mx-auto max-w-4xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10 print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none">
        <header className="flex flex-col gap-4 border-b-2 border-slate-900 pb-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 text-white print:border print:border-indigo-700 print:bg-indigo-700">
              <Mic className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                {form.title}
              </h1>
              {form.titleUrdu && (
                <p dir="rtl" lang="ur" className="text-sm font-medium text-indigo-800">
                  {form.titleUrdu}
                </p>
              )}
            </div>
          </div>

          <dl className="text-xs text-slate-700 sm:text-right">
            <div>
              <dt className="inline font-semibold text-slate-900">Submitted By: </dt>
              <dd className="inline">
                {session.name} ({session.email})
              </dd>
            </div>
            <div className="mt-1">
              <dt className="inline font-semibold text-slate-900">Status: </dt>
              <dd className="inline capitalize font-semibold text-indigo-800">
                {form.status || "completed"}
              </dd>
            </div>
            <div className="mt-1">
              <dt className="inline font-semibold text-slate-900">Date: </dt>
              <dd className="inline">{submittedAt}</dd>
            </div>
          </dl>
        </header>

        <section className="mt-6">
          <table className="w-full border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b-2 border-slate-300 bg-slate-50 text-slate-800">
                <th className="py-2.5 px-3 font-bold">#</th>
                <th className="py-2.5 px-3 font-bold">Field Label</th>
                <th className="py-2.5 px-3 font-bold">Submitted Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {(form.fields || []).map((field, idx) => {
                const rawVal = form.values?.[field.id];
                const displayVal =
                  field.type === "checkbox"
                    ? rawVal === true || String(rawVal).toLowerCase() === "yes"
                      ? "Yes"
                      : rawVal === false || String(rawVal).toLowerCase() === "no"
                        ? "No"
                        : rawVal || "—"
                    : rawVal || "—";

                return (
                  <tr key={field.id} className="align-top">
                    <td className="py-3 px-3 font-mono text-slate-500">
                      {idx + 1}
                    </td>
                    <td className="py-3 px-3">
                      {field.section && (
                        <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                          {field.section}
                        </p>
                      )}
                      <p className="font-semibold text-slate-900">
                        {field.label}
                        {field.required ? " *" : ""}
                      </p>
                      {field.labelUrdu && (
                        <p dir="rtl" lang="ur" className="text-xs text-slate-600">
                          {field.labelUrdu}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-3 font-medium text-slate-900 whitespace-pre-wrap">
                      {displayVal}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>

        <footer className="mt-8 border-t border-slate-200 pt-4 text-xs text-slate-500 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <p>Generated with BolForm AI — Voice-Powered Smart Form Filler</p>
          <p>Created by Zain • https://github.com/mzain111/bolform-ai</p>
        </footer>
      </article>
    </div>
  );
}

export default function FormPrintPage({ params }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500">
          Preparing printable form sheet...
        </div>
      }
    >
      <PrintableFormContent paramsPromise={params} />
    </Suspense>
  );
}
