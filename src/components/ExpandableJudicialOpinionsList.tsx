"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, ExternalLink, Scale } from "lucide-react";
import type { JudicialOpinionRecord } from "@/lib/types";
import { formatShortDate } from "@/lib/format";

interface ExpandableJudicialOpinionsListProps {
  opinions: JudicialOpinionRecord[];
  initialCount?: number;
}

function opinionTypeLabel(type: JudicialOpinionRecord["opinion_type"]): string {
  switch (type) {
    case "concurrence":
      return "Concurrence";
    case "dissent":
      return "Dissent";
    case "per_curiam":
      return "Per Curiam";
    default:
      return "Majority / Authored";
  }
}

function opinionBadgeStyle(type: JudicialOpinionRecord["opinion_type"]): string {
  switch (type) {
    case "dissent":
      return "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-500/35 dark:bg-amber-500/10 dark:text-amber-300";
    case "concurrence":
      return "border-sky-300 bg-sky-50 text-sky-800 dark:border-sky-500/35 dark:bg-sky-500/10 dark:text-sky-300";
    default:
      return "border-[#b6d8da] bg-[#edf6f6] text-[#0f5257] dark:border-amber-500/35 dark:bg-amber-500/10 dark:text-amber-300";
  }
}

export function ExpandableJudicialOpinionsList({
  opinions,
  initialCount = 5,
}: ExpandableJudicialOpinionsListProps) {
  const [expanded, setExpanded] = useState(false);

  const visible = expanded ? opinions : opinions.slice(0, initialCount);
  const hasMore = opinions.length > initialCount;

  return (
    <div className="space-y-3">
      {expanded && hasMore && (
        <div className="sticky top-16 z-10 flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-neutral-700 bg-white/95 dark:bg-[#111114]/95 backdrop-blur px-3 py-2 text-xs shadow-sm">
          <span className="text-slate-600 dark:text-neutral-300">
            Showing all {opinions.length} recent published opinions
          </span>
          <button
            type="button"
            onClick={() => setExpanded(false)}
            className="inline-flex items-center gap-1 font-semibold text-[#0f5257] dark:text-[#e7e4dc] dark:hover:text-amber-300 hover:underline cursor-pointer"
          >
            <span>Show top {initialCount}</span>
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      <ul className="divide-y divide-slate-200/80 dark:divide-neutral-800 rounded-lg border border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#0b0b0d]">
        {visible.map((op) => (
          <li key={op.id} className="p-4 space-y-1.5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${opinionBadgeStyle(op.opinion_type)}`}
                  >
                    <Scale className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>{opinionTypeLabel(op.opinion_type)}</span>
                  </span>
                  {op.citation && (
                    <span className="font-mono text-[11px] text-slate-500 dark:text-neutral-400">
                      {op.citation}
                    </span>
                  )}
                  <span className="text-[11px] text-slate-500 dark:text-neutral-400">
                    Filed {formatShortDate(op.date_filed)}
                  </span>
                </div>
                <p className="text-sm font-semibold text-slate-900 dark:text-neutral-100 leading-snug">
                  {op.case_name}
                </p>
                {op.summary && (
                  <p className="text-xs text-slate-600 dark:text-neutral-400 leading-relaxed line-clamp-2">
                    {op.summary}
                  </p>
                )}
              </div>

              {op.source_url && (
                <a
                  href={op.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-[#141416] hover:border-[#0f5257] dark:hover:border-amber-500/50 px-2.5 py-1 text-xs font-medium text-slate-800 dark:text-neutral-200 transition-colors"
                >
                  <span>Read Opinion</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              )}
            </div>
          </li>
        ))}
      </ul>

      {hasMore && (
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-[#141416] hover:bg-slate-100 dark:hover:bg-[#1c1c21] px-3.5 py-1.5 text-xs font-semibold text-[#0f5257] dark:text-[#e7e4dc] dark:hover:text-amber-300 transition-colors cursor-pointer"
        >
          {expanded ? (
            <>
              <span>Show fewer opinions</span>
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            </>
          ) : (
            <>
              <span>
                Show all {opinions.length} recent opinions (+
                {opinions.length - initialCount} more)
              </span>
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            </>
          )}
        </button>
      )}
    </div>
  );
}
