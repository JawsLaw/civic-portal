"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, ExternalLink } from "lucide-react";
import { formatShortDate } from "@/lib/format";
import type { GovernorBillActionRecord } from "@/lib/types";

interface ExpandableGovernorActionsListProps {
  actions: GovernorBillActionRecord[];
  initialCount?: number;
}

const ACTION_BADGE_STYLES: Record<
  GovernorBillActionRecord["action_type"],
  { label: string; className: string }
> = {
  signed: {
    label: "Signed",
    className:
      "border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-800 dark:text-emerald-300",
  },
  became_law: {
    label: "Enacted",
    className:
      "border-[#b6d8da] dark:border-amber-500/35 bg-[#edf6f6] dark:bg-amber-500/10 text-[#0f5257] dark:text-[#e7e4dc] dark:hover:text-amber-300",
  },
  vetoed: {
    label: "Vetoed",
    className:
      "border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-rose-800 dark:text-rose-300",
  },
  line_item_veto: {
    label: "Line-Item Veto",
    className:
      "border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300",
  },
};

export function ExpandableGovernorActionsList({
  actions,
  initialCount = 5,
}: ExpandableGovernorActionsListProps) {
  const [expanded, setExpanded] = useState(false);
  const [filter, setFilter] = useState<"all" | "signed" | "vetoed">("all");

  const vetoCount = actions.filter(
    (a) => a.action_type === "vetoed" || a.action_type === "line_item_veto"
  ).length;
  const signedCount = actions.length - vetoCount;

  const filtered =
    filter === "all"
      ? actions
      : filter === "vetoed"
        ? actions.filter(
            (a) =>
              a.action_type === "vetoed" || a.action_type === "line_item_veto"
          )
        : actions.filter(
            (a) => a.action_type === "signed" || a.action_type === "became_law"
          );

  const hasMore = filtered.length > initialCount;
  const visible = expanded ? filtered : filtered.slice(0, initialCount);
  const hiddenCount = filtered.length - initialCount;

  return (
    <div className="space-y-3">
      {/* Quick Filter Pills (only when both signed & vetoed exist) */}
      {vetoCount > 0 && signedCount > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: "all", label: `All (${actions.length})` },
              { id: "signed", label: `Signed / Enacted (${signedCount})` },
              { id: "vetoed", label: `Vetoed (${vetoCount})` },
            ] as const
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setFilter(tab.id);
                  setExpanded(false);
                }}
                className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                  active
                    ? "border-[#0f5257] dark:border-amber-500/50 bg-[#edf6f6] dark:bg-amber-500/15 text-[#0f5257] dark:text-amber-200"
                    : "border-slate-200 dark:border-neutral-700 bg-white dark:bg-[#111114] text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-neutral-100"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Sticky Top Collapse Bar when expanded */}
      {hasMore && expanded && (
        <div className="sticky top-[68px] z-20 -mx-1 px-1 py-1.5 bg-white/95 dark:bg-[#0b0b0c]/95 backdrop-blur-sm border-b border-slate-200 dark:border-neutral-800 flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-600 dark:text-neutral-400">
            Showing all {filtered.length} recorded executive bill actions
          </span>
          <button
            type="button"
            onClick={() => setExpanded(false)}
            className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-neutral-700 bg-slate-50 dark:bg-[#141416] hover:bg-slate-100 dark:hover:bg-[#1c1c20] px-2.5 py-1 text-xs font-semibold text-slate-800 dark:text-neutral-200 transition-colors"
          >
            <span>Collapse to top {initialCount}</span>
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      <ul className="space-y-2.5">
        {visible.map((act) => {
          const badge = ACTION_BADGE_STYLES[act.action_type];
          return (
            <li
              key={act.id}
              className="rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50/50 dark:bg-[#111114] p-4 space-y-2"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-slate-900 dark:text-neutral-100">
                      {act.bill_number}
                    </span>
                    <span
                      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${badge.className}`}
                    >
                      {badge.label}
                    </span>
                    {act.session && (
                      <span className="text-[11px] text-slate-500 dark:text-neutral-500">
                        Session {act.session}
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-medium text-slate-900 dark:text-neutral-100 leading-snug">
                    {act.title}
                  </p>
                  {act.action_description && (
                    <p className="text-xs text-slate-600 dark:text-neutral-400">
                      Action: {act.action_description}
                    </p>
                  )}
                </div>

                <div className="flex flex-row sm:flex-col items-center sm:items-end gap-2 shrink-0">
                  <time className="text-xs font-medium tabular-nums text-slate-500 dark:text-neutral-400">
                    {formatShortDate(act.action_date)}
                  </time>
                  {act.source_url && (
                    <a
                      href={act.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#0f5257] dark:text-[#e7e4dc] dark:hover:text-amber-300 hover:underline"
                    >
                      <span>Bill record</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      {hasMore && (
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-[#141416] hover:bg-slate-100 dark:hover:bg-[#1c1c20] py-2 text-xs font-semibold text-slate-700 dark:text-neutral-200 transition-colors"
        >
          {expanded ? (
            <>
              <span>Show fewer bill actions</span>
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            </>
          ) : (
            <>
              <span>Show {hiddenCount} more signed/vetoed bills</span>
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            </>
          )}
        </button>
      )}
    </div>
  );
}
