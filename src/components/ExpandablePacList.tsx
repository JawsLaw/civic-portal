"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, ExternalLink } from "lucide-react";
import { formatCurrency } from "@/lib/format";
import type { PacContributionItem } from "@/lib/types";

interface ExpandablePacListProps {
  pacs: PacContributionItem[];
  initialCount?: number;
}

export function ExpandablePacList({
  pacs,
  initialCount = 5,
}: ExpandablePacListProps) {
  const [expanded, setExpanded] = useState(false);

  const visible = expanded ? pacs : pacs.slice(0, initialCount);
  const hiddenCount = Math.max(0, pacs.length - initialCount);

  return (
    <div className="space-y-2.5">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-slate-200 dark:border-neutral-700 text-slate-500 dark:text-neutral-400">
              <th className="py-1.5 pr-3 font-medium">Committee / PAC</th>
              <th className="py-1.5 px-2 font-medium">FEC ID</th>
              <th className="py-1.5 pl-2 font-medium text-right">
                2024–2026 Total
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/70 dark:divide-neutral-800">
            {visible.map((pac) => (
              <tr key={pac.committee_id}>
                <td className="py-2 pr-3 font-medium text-slate-900 dark:text-neutral-100">
                  <a
                    href={pac.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 hover:text-[#0f5257] dark:hover:text-amber-300 hover:underline"
                  >
                    <span>{pac.committee_name}</span>
                    <ExternalLink
                      className="h-3 w-3 shrink-0 text-slate-400 dark:text-neutral-500"
                      aria-hidden="true"
                    />
                  </a>
                </td>
                <td className="py-2 px-2 font-mono text-[11px] text-slate-500 dark:text-neutral-400 whitespace-nowrap">
                  {pac.committee_id}
                </td>
                <td className="py-2 pl-2 text-right font-semibold tabular-nums text-slate-900 dark:text-neutral-100 whitespace-nowrap">
                  {formatCurrency(pac.total_amount)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {hiddenCount > 0 && (
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-neutral-700/80 bg-white dark:bg-[#101013] hover:bg-slate-100/80 dark:hover:bg-[#1a1a1f] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-neutral-300 transition-colors"
        >
          {expanded ? (
            <>
              <span>Show top {initialCount} only</span>
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            </>
          ) : (
            <>
              <span>
                Show {hiddenCount} more committee{hiddenCount === 1 ? "" : "s"}
              </span>
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            </>
          )}
        </button>
      )}
    </div>
  );
}
