"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, ExternalLink, FileText, Users } from "lucide-react";
import type { CommitteeAssignment, SponsoredBillRecord } from "@/lib/types";
import { formatShortDate } from "@/lib/format";

interface ExpandableSponsoredBillsListProps {
  committees: CommitteeAssignment[];
  sponsoredBills: SponsoredBillRecord[];
  initialCount?: number;
}

export function ExpandableSponsoredBillsList({
  committees,
  sponsoredBills,
  initialCount = 5,
}: ExpandableSponsoredBillsListProps) {
  const [expanded, setExpanded] = useState(false);

  if (committees.length === 0 && sponsoredBills.length === 0) return null;

  const visibleBills = expanded
    ? sponsoredBills
    : sponsoredBills.slice(0, initialCount);
  const remaining = Math.max(0, sponsoredBills.length - initialCount);

  return (
    <section
      id="committees-legislation"
      className="scroll-mt-24 bg-white dark:bg-[#0b0b0c] border border-slate-200 dark:border-neutral-800 rounded-xl p-6 sm:p-8 space-y-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-neutral-800 pb-3">
        <div className="flex items-center gap-2">
          <Users
            className="h-5 w-5 text-slate-600 dark:text-neutral-400"
            aria-hidden="true"
          />
          <h2 className="text-lg font-semibold text-slate-900 dark:text-neutral-100">
            Committee Assignments &amp; Sponsored Legislation
          </h2>
        </div>
        <span className="text-xs text-slate-500 dark:text-neutral-400">
          On-site legislative summary
        </span>
      </div>

      {committees.length > 0 && (
        <div className="space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
            Current Committees ({committees.length})
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {committees.map((c) => {
              const isLeader = Boolean(c.role && /chair|ranking/i.test(c.role));
              return (
                <div
                  key={`${c.chamber ?? ""}-${c.name}`}
                  className="rounded-lg border border-slate-200 dark:border-neutral-700/80 bg-slate-50/70 dark:bg-[#141416] p-3.5 flex items-start justify-between gap-2.5"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {c.role && (
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                            isLeader
                              ? "border-[#b6d8da] dark:border-amber-500/35 bg-[#edf6f6] dark:bg-amber-500/10 text-[#0f5257] dark:text-[#e7e4dc] dark:hover:text-amber-300"
                              : "border-slate-200 dark:border-neutral-700 bg-white dark:bg-[#0b0b0d] text-slate-600 dark:text-neutral-300"
                          }`}
                        >
                          {c.role}
                        </span>
                      )}
                      {c.chamber && (
                        <span className="text-[11px] text-slate-500 dark:text-neutral-400">
                          {c.chamber}
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-semibold text-slate-900 dark:text-neutral-100 leading-snug">
                      {c.name}
                    </p>
                  </div>
                  {c.url && (
                    <a
                      href={c.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Official website for ${c.name} (opens in new tab)`}
                      className="text-slate-400 hover:text-[#0f5257] dark:text-neutral-500 dark:hover:text-amber-300 shrink-0 mt-0.5 transition-colors"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {sponsoredBills.length > 0 && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Recently Sponsored Bills ({sponsoredBills.length})</span>
            </h3>
          </div>

          <ul className="space-y-2.5">
            {visibleBills.map((bill) => (
              <li
                key={bill.id}
                className="rounded-lg border border-slate-200 dark:border-neutral-700/80 bg-slate-50/50 dark:bg-[#141416]/60 p-3.5 space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded border border-slate-300 dark:border-neutral-600 bg-white dark:bg-[#0b0b0d] px-2 py-0.5 text-[11px] font-semibold text-slate-800 dark:text-neutral-200">
                      {bill.bill_number}
                    </span>
                    {bill.policy_area && (
                      <span className="rounded-full border border-slate-200 dark:border-neutral-700 bg-slate-100 dark:bg-neutral-800/70 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:text-neutral-300">
                        {bill.policy_area}
                      </span>
                    )}
                    {(bill.latest_action_date || bill.introduced_date) && (
                      <span className="text-[11px] text-slate-500 dark:text-neutral-400">
                        {formatShortDate(bill.latest_action_date ?? bill.introduced_date)}
                      </span>
                    )}
                  </div>
                  {bill.source_url && (
                    <a
                      href={bill.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#0f5257] dark:text-[#e7e4dc] dark:hover:text-amber-300 hover:underline underline-offset-2 shrink-0"
                    >
                      <span>Bill Text</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      <span className="sr-only"> (opens in new tab)</span>
                    </a>
                  )}
                </div>
                <p className="text-xs sm:text-sm font-medium text-slate-900 dark:text-neutral-100 leading-snug">
                  {bill.title}
                </p>
                {bill.latest_action && (
                  <p className="text-xs text-slate-600 dark:text-neutral-400 leading-relaxed">
                    Latest action: {bill.latest_action}
                  </p>
                )}
              </li>
            ))}
          </ul>

          {remaining > 0 && (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-neutral-700 bg-white dark:bg-[#141416] hover:bg-slate-50 dark:hover:bg-[#1c1c1f] px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-neutral-200 transition-colors"
            >
              {expanded ? (
                <>
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Show fewer sponsored bills</span>
                </>
              ) : (
                <>
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Show {remaining} more sponsored bills</span>
                </>
              )}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
