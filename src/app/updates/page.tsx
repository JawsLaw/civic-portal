import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  ListChecks,
  ShieldCheck,
} from "lucide-react";
import { COMPLETED_UPDATES, DEFERRED_UPDATES } from "@/lib/feedback-changelog";

export const metadata: Metadata = {
  title: "Feedback & Updates — Civic Lookup Portal",
  description:
    "Public log of completed and deferred Alpha tester suggestions, maintained without tracking who submitted feedback.",
};

const CATEGORY_BADGE_CLASSES: Record<
  "Feature" | "Data Fix" | "UX / Mobile",
  string
> = {
  Feature:
    "border-[#b6d8da] dark:border-amber-500/35 bg-[#edf6f6] dark:bg-amber-500/10 text-[#0f5257] dark:text-amber-300",
  "Data Fix":
    "border-blue-200 dark:border-blue-500/30 bg-blue-50 dark:bg-blue-500/10 text-blue-800 dark:text-blue-300",
  "UX / Mobile":
    "border-violet-200 dark:border-violet-500/30 bg-violet-50 dark:bg-violet-500/10 text-violet-800 dark:text-violet-300",
};

export default function UpdatesPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      <div className="space-y-4">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to lookup</span>
        </Link>

        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 dark:border-emerald-500/25 bg-emerald-50/80 dark:bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-800 dark:text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Anonymous Feedback Log · No Submitter Info Stored</span>
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-[#1a1916] dark:text-[#f5f3ee] flex items-center gap-2.5">
            <ListChecks
              className="h-6 w-6 text-[#0f5257] dark:text-amber-400 shrink-0"
              aria-hidden="true"
            />
            <span>Feedback &amp; Updates</span>
          </h1>
          <p className="text-sm text-slate-600 dark:text-neutral-400 leading-relaxed max-w-2xl">
            Because this portal collects zero user accounts, emails, or IP
            addresses, we can&apos;t reply to individual feedback messages. This
            page tracks completed and deferred Alpha suggestions so testers can
            see what shipped and what we built in place of larger requests.
          </p>
        </div>
      </div>

      {/* Completed Suggestions */}
      <section
        aria-labelledby="completed-heading"
        className="bg-white dark:bg-[#141412] border border-[#ddd6c8] dark:border-[#2b2924] rounded-lg p-5 sm:p-7 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-neutral-800 pb-3">
          <h2
            id="completed-heading"
            className="text-lg font-semibold text-slate-900 dark:text-neutral-100 flex items-center gap-2"
          >
            <CheckCircle2
              className="h-5 w-5 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
            <span>Completed</span>
          </h2>
          <span className="text-xs font-medium text-slate-500 dark:text-neutral-400">
            {COMPLETED_UPDATES.length} shipped
          </span>
        </div>

        <ul className="divide-y divide-slate-100 dark:divide-neutral-800/80">
          {COMPLETED_UPDATES.map((item) => (
            <li key={item.id} className="py-4 first:pt-1 last:pb-1 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-neutral-100">
                    {item.title}
                  </h3>
                  <span
                    className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${CATEGORY_BADGE_CLASSES[item.category]}`}
                  >
                    {item.category}
                  </span>
                </div>
                <time className="text-xs font-medium tabular-nums text-slate-500 dark:text-neutral-400 shrink-0">
                  {item.date}
                </time>
              </div>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-neutral-300 leading-relaxed">
                {item.summary}
              </p>
            </li>
          ))}
        </ul>
      </section>

      {/* Deferred Suggestions */}
      <section
        aria-labelledby="deferred-heading"
        className="bg-white dark:bg-[#141412] border border-[#ddd6c8] dark:border-[#2b2924] rounded-lg p-5 sm:p-7 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-neutral-800 pb-3">
          <h2
            id="deferred-heading"
            className="text-lg font-semibold text-slate-900 dark:text-neutral-100 flex items-center gap-2"
          >
            <Clock
              className="h-5 w-5 text-amber-600 dark:text-amber-400"
              aria-hidden="true"
            />
            <span>Deferred</span>
          </h2>
          <span className="text-xs font-medium text-slate-500 dark:text-neutral-400">
            {DEFERRED_UPDATES.length} deferred for Beta
          </span>
        </div>

        <ul className="space-y-3">
          {DEFERRED_UPDATES.map((item) => (
            <li
              key={item.id}
              className="rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50/60 dark:bg-[#111114] p-4 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-neutral-100">
                  {item.title}
                </h3>
                <time className="text-xs font-medium tabular-nums text-slate-500 dark:text-neutral-400 shrink-0">
                  {item.date}
                </time>
              </div>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-neutral-400 leading-relaxed">
                {item.summary}
              </p>
              <div className="rounded-md border border-[#b6d8da] dark:border-amber-500/25 bg-[#edf6f6]/75 dark:bg-amber-500/[0.08] px-3 py-2 text-xs text-slate-800 dark:text-neutral-200 leading-relaxed">
                <strong className="font-semibold text-[#0f5257] dark:text-amber-300">
                  In place of the full request:
                </strong>{" "}
                {item.inPlace}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <p className="text-xs text-slate-500 dark:text-neutral-400 text-center">
        Spotted a bug or have a suggestion? Use the yellow{" "}
        <strong className="font-semibold text-slate-700 dark:text-neutral-300">
          Feedback
        </strong>{" "}
        button in the bottom-right corner—submissions remain completely
        anonymous.
      </p>
    </div>
  );
}
