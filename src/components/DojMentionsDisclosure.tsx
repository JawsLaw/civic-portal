"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileWarning,
} from "lucide-react";
import { formatNumber, formatSyncTimestamp } from "@/lib/format";
import type { DojRecordMentionSummary } from "@/lib/types";

interface DojMentionsDisclosureProps {
  officialName: string;
  mentions: DojRecordMentionSummary;
}

export function DojMentionsDisclosure({
  officialName,
  mentions,
}: DojMentionsDisclosureProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="rounded-lg border border-amber-300/80 dark:border-amber-500/30 bg-amber-50/40 dark:bg-amber-500/[0.05] overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="w-full px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 text-left hover:bg-amber-50/80 dark:hover:bg-amber-500/[0.08] transition-colors"
      >
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded border border-amber-300 dark:border-amber-500/40 bg-amber-100/90 dark:bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900 dark:text-amber-200">
              <FileWarning className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>Potentially NSFW · Sensitive Records</span>
            </span>
            <span className="text-xs font-semibold text-slate-900 dark:text-neutral-100">
              DOJ EFTA (Epstein Files) Public Document Index
            </span>
          </div>
          <p className="text-xs text-slate-600 dark:text-neutral-400">
            Indexed mentions found in released U.S. Department of Justice files.
            Collapsed by default—expand to review context disclaimer and links.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 dark:border-neutral-700 bg-white dark:bg-[#141416] px-2.5 py-1 text-xs font-semibold text-slate-800 dark:text-neutral-200 shrink-0">
          <span>{open ? "Hide" : "Review disclaimer & mentions"}</span>
          {open ? (
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </span>
      </button>

      {open && (
        <div className="border-t border-amber-200/80 dark:border-amber-500/20 px-4 py-4 space-y-4 bg-white/80 dark:bg-[#0d0d10]">
          {/* Explicit Context & Content Disclaimer */}
          <div
            role="note"
            className="rounded-lg border border-amber-200 dark:border-amber-500/30 bg-amber-50/70 dark:bg-amber-500/[0.08] p-3.5 flex items-start gap-2.5 text-xs text-slate-800 dark:text-neutral-200 leading-relaxed"
          >
            <AlertTriangle
              className="h-4 w-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <p className="font-semibold text-amber-950 dark:text-amber-200">
                Important Context &amp; Sensitive Content Notice
              </p>
              <p className="text-slate-700 dark:text-neutral-300">
                The U.S. Department of Justice Epstein Files Transparency Act
                (EFTA) release contains graphic or sensitive investigative
                material.{" "}
                <strong className="font-semibold text-slate-900 dark:text-neutral-100">
                  A name appearing in released files does not imply wrongdoing
                  or personal association.
                </strong>{" "}
                Public officials frequently appear via forwarded news clippings,
                congressional oversight correspondence, transparency
                legislation, public event lists, or official duties.
              </p>
            </div>
          </div>

          {/* Factual Indexed Counts */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 dark:border-neutral-700 bg-slate-100 dark:bg-[#17171b] px-3 py-1 font-medium text-slate-800 dark:text-neutral-200">
              <span className="text-slate-500 dark:text-neutral-400">
                Indexed DOJ Documents:
              </span>
              <strong className="font-semibold tabular-nums text-slate-950 dark:text-white">
                {formatNumber(mentions.document_count)}
              </strong>
            </span>
            {mentions.email_count > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 dark:border-neutral-700 bg-slate-100 dark:bg-[#17171b] px-3 py-1 font-medium text-slate-800 dark:text-neutral-200">
                <span className="text-slate-500 dark:text-neutral-400">
                  Indexed Emails:
                </span>
                <strong className="font-semibold tabular-nums text-slate-950 dark:text-white">
                  {formatNumber(mentions.email_count)}
                </strong>
              </span>
            )}
            {mentions.flight_count > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 dark:border-neutral-700 bg-slate-100 dark:bg-[#17171b] px-3 py-1 font-medium text-slate-800 dark:text-neutral-200">
                <span className="text-slate-500 dark:text-neutral-400">
                  Flight Log Entries:
                </span>
                <strong className="font-semibold tabular-nums text-slate-950 dark:text-white">
                  {formatNumber(mentions.flight_count)}
                </strong>
              </span>
            )}
          </div>

          {/* Neutral Third-Party Context Note */}
          {mentions.context_note && (
            <div className="rounded-md border border-slate-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-[#121215] px-3.5 py-2.5 text-xs text-slate-700 dark:text-neutral-300 leading-relaxed">
              <span className="font-semibold text-slate-900 dark:text-neutral-100">
                Index summary for {officialName}:
              </span>{" "}
              {mentions.context_note}
            </div>
          )}

          {/* Direct Links: Official DOJ + Independent Index */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap gap-2">
              <a
                href={mentions.doj_library_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#b6d8da] dark:border-amber-500/35 bg-[#edf6f6] dark:bg-amber-500/10 hover:bg-[#dff0f0] dark:hover:bg-amber-500/20 px-3 py-1.5 text-xs font-semibold text-[#0f5257] dark:text-amber-300 transition-colors"
              >
                <span className="rounded bg-[#0f5257]/15 dark:bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#0f5257] dark:text-amber-200">
                  Official
                </span>
                <span>DOJ Epstein Library (justice.gov)</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>

              <a
                href={mentions.index_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-neutral-700 bg-slate-50 dark:bg-[#141416] hover:bg-slate-100 dark:hover:bg-[#1c1c20] px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-neutral-200 transition-colors"
              >
                <span>View Indexed Mentions (Epstein Exposed)</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>

              <a
                href="https://epstein.theleahfiles.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-neutral-700 bg-slate-50 dark:bg-[#141416] hover:bg-slate-100 dark:hover:bg-[#1c1c20] px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-neutral-200 transition-colors"
              >
                <span>The Leah Files — Network Map</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>

            <span className="text-[11px] text-slate-500 dark:text-neutral-500">
              Index synced: {formatSyncTimestamp(mentions.last_synced_at)}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
