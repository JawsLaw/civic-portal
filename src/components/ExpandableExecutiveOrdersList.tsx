"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, ExternalLink, ScrollText } from "lucide-react";
import type { ExecutiveOrderRecord } from "@/lib/types";
import { formatShortDate } from "@/lib/format";

interface ExpandableExecutiveOrdersListProps {
  orders: ExecutiveOrderRecord[];
  initialCount?: number;
}

export function ExpandableExecutiveOrdersList({
  orders,
  initialCount = 6,
}: ExpandableExecutiveOrdersListProps) {
  const [expanded, setExpanded] = useState(false);

  if (orders.length === 0) return null;

  const visible = expanded ? orders : orders.slice(0, initialCount);
  const remaining = Math.max(0, orders.length - initialCount);

  return (
    <div className="space-y-3">
      <ul className="space-y-2.5">
        {visible.map((eo) => (
          <li
            key={eo.id}
            className="rounded-lg border border-slate-200 dark:border-neutral-700/80 bg-slate-50/60 dark:bg-[#141416]/70 p-4 space-y-2"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-md border border-[#b6d8da] dark:border-amber-500/35 bg-[#edf6f6] dark:bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-[#0f5257] dark:text-[#e7e4dc] dark:hover:text-amber-300">
                  <ScrollText className="h-3 w-3" aria-hidden="true" />
                  <span>
                    {eo.executive_order_number
                      ? `Executive Order ${eo.executive_order_number}`
                      : eo.document_type}
                  </span>
                </span>
                <span className="text-xs text-slate-500 dark:text-neutral-400">
                  {eo.signing_date
                    ? `Signed ${formatShortDate(eo.signing_date)}`
                    : `Published ${formatShortDate(eo.publication_date)}`}
                </span>
              </div>
              <a
                href={eo.source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#0f5257] dark:text-[#e7e4dc] dark:hover:text-amber-300 hover:underline underline-offset-2 shrink-0"
              >
                <span>Federal Register</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
                <span className="sr-only"> (opens in new tab)</span>
              </a>
            </div>
            <p className="text-sm font-semibold text-slate-900 dark:text-neutral-100 leading-snug">
              {eo.title}
            </p>
            {eo.abstract && (
              <p className="text-xs text-slate-600 dark:text-neutral-300 leading-relaxed">
                {eo.abstract}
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
              <span>Show fewer executive orders</span>
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Show {remaining} more executive orders</span>
            </>
          )}
        </button>
      )}
    </div>
  );
}
