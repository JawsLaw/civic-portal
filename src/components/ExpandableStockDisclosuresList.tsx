"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, ExternalLink, FileSpreadsheet } from "lucide-react";
import type { StockDisclosureRecord } from "@/lib/types";
import { formatShortDate } from "@/lib/format";

interface ExpandableStockDisclosuresListProps {
  disclosures: StockDisclosureRecord[];
  chamberLabel: "House" | "Senate";
  initialCount?: number;
}

export function ExpandableStockDisclosuresList({
  disclosures,
  chamberLabel,
  initialCount = 6,
}: ExpandableStockDisclosuresListProps) {
  const [expanded, setExpanded] = useState(false);

  if (disclosures.length === 0) return null;

  const visible = expanded ? disclosures : disclosures.slice(0, initialCount);
  const remaining = Math.max(0, disclosures.length - initialCount);

  return (
    <section
      id="stock-disclosures"
      className="scroll-mt-24 bg-white dark:bg-[#0b0b0c] border border-slate-200 dark:border-neutral-800 rounded-xl p-6 sm:p-8 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-neutral-800 pb-3">
        <div className="flex items-center gap-2">
          <FileSpreadsheet
            className="h-5 w-5 text-slate-600 dark:text-neutral-400"
            aria-hidden="true"
          />
          <h2 className="text-lg font-semibold text-slate-900 dark:text-neutral-100">
            STOCK Act Financial &amp; Stock Disclosures ({disclosures.length})
          </h2>
        </div>
        <span className="text-xs text-slate-500 dark:text-neutral-400">
          Source: Official U.S. {chamberLabel} Clerk PTR Filings (2025–2026)
        </span>
      </div>

      <p className="text-xs text-slate-600 dark:text-neutral-400 leading-relaxed">
        Periodic Transaction Reports (PTRs) filed under the STOCK Act disclosing
        reported securities transactions over $1,000. Each filing opens the
        primary official government PDF disclosure directly.
      </p>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-slate-200 dark:border-neutral-700 text-slate-500 dark:text-neutral-400">
              <th className="py-2 pr-3 font-medium">Filed Date</th>
              <th className="py-2 pr-3 font-medium">Filing / Asset</th>
              <th className="py-2 pr-3 font-medium">Type</th>
              <th className="py-2 font-medium text-right">Official Filing</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/70 dark:divide-neutral-800 text-slate-800 dark:text-neutral-200">
            {visible.map((item) => (
              <tr key={item.id}>
                <td className="py-2.5 pr-3 whitespace-nowrap font-medium text-slate-700 dark:text-neutral-300">
                  {formatShortDate(item.transaction_date ?? item.filing_date)}
                </td>
                <td className="py-2.5 pr-3">
                  <span className="font-medium text-slate-900 dark:text-neutral-100">
                    {item.ticker ? `${item.ticker} — ` : ""}
                    {item.asset_description}
                  </span>
                  {item.amount_range && (
                    <span className="ml-2 text-slate-500 dark:text-neutral-400">
                      ({item.amount_range})
                    </span>
                  )}
                </td>
                <td className="py-2.5 pr-3 whitespace-nowrap">
                  <span className="inline-flex items-center rounded-full border border-slate-200 dark:border-neutral-700 bg-slate-100 dark:bg-neutral-800/80 px-2 py-0.5 text-[10px] font-semibold text-slate-700 dark:text-neutral-300">
                    {item.transaction_type ?? "PTR Filing"}
                  </span>
                </td>
                <td className="py-2.5 text-right whitespace-nowrap">
                  <a
                    href={item.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-[#0f5257] dark:text-[#e7e4dc] dark:hover:text-amber-300 hover:underline underline-offset-2"
                  >
                    <span>Official PDF</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    <span className="sr-only"> (opens in new tab)</span>
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {remaining > 0 && (
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-neutral-700 bg-white dark:bg-[#141416] hover:bg-slate-50 dark:hover:bg-[#1c1c1f] px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-neutral-200 transition-colors"
        >
          {expanded ? (
            <>
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Show fewer PTR filings</span>
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Show {remaining} more STOCK Act filings</span>
            </>
          )}
        </button>
      )}
    </section>
  );
}
