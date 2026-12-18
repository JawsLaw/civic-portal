"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  ExternalLink,
} from "lucide-react";
import {
  billNumberToSlug,
  formatShortDate,
  formatVotePosition,
} from "@/lib/format";
import { getVotePositionBadgeStyle } from "@/lib/party-styles";
import type { RollCallVoteRecord } from "@/lib/types";

interface ExpandableVoteListProps {
  votes: RollCallVoteRecord[];
  fromParam: string;
  initialCount?: number;
}

export function ExpandableVoteList({
  votes,
  fromParam,
  initialCount = 5,
}: ExpandableVoteListProps) {
  const [expanded, setExpanded] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const visible = expanded ? votes : votes.slice(0, initialCount);
  const hiddenCount = Math.max(0, votes.length - initialCount);

  function handleCollapse() {
    setExpanded(false);
    // Keep the user anchored to the top of the voting section if they had scrolled down
    requestAnimationFrame(() => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.top < 80) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  }

  return (
    <div ref={containerRef} className="space-y-4 scroll-mt-24">
      {/* Sticky quick-collapse bar while expanded so users never have to scroll to the bottom */}
      {expanded && hiddenCount > 0 && (
        <div className="sticky top-[68px] z-20 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-neutral-700 bg-white/95 dark:bg-[#0e0e11]/95 backdrop-blur-md px-3.5 py-2 shadow-sm">
          <span className="text-xs text-slate-600 dark:text-neutral-300">
            Showing all{" "}
            <strong className="font-semibold text-slate-900 dark:text-neutral-100">
              {votes.length}
            </strong>{" "}
            recorded votes
          </span>
          <button
            type="button"
            onClick={handleCollapse}
            aria-expanded={true}
            className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-neutral-600 bg-slate-50 dark:bg-[#1a1a1f] hover:bg-slate-100 dark:hover:bg-[#24242a] px-2.5 py-1 text-xs font-semibold text-slate-800 dark:text-neutral-100 transition-colors"
          >
            <span>Collapse to top {initialCount}</span>
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {visible.map((vote) => {
        const billHref = `/bills/${encodeURIComponent(
          billNumberToSlug(vote.bill_number)
        )}${fromParam ? `?from=${encodeURIComponent(fromParam)}` : ""}`;

        return (
          <article
            key={vote.vote_id}
            className="rounded-lg border border-slate-200 dark:border-neutral-700/80 bg-white dark:bg-[#141416]/60 p-4 space-y-2.5"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-neutral-400">
                  <Link
                    href={billHref}
                    className="font-mono font-semibold text-slate-800 dark:text-neutral-200 hover:text-[#0f5257] dark:hover:text-amber-300 hover:underline"
                  >
                    {vote.bill_number}
                  </Link>
                  <span>·</span>
                  <span>{vote.chamber}</span>
                  <span>·</span>
                  <span>{formatShortDate(vote.vote_date)}</span>
                </div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-neutral-100">
                  <Link
                    href={billHref}
                    className="hover:text-[#0f5257] dark:hover:text-amber-300 hover:underline"
                  >
                    {vote.title}
                  </Link>
                </h3>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span
                  className={`inline-flex items-center rounded-md border px-2.5 py-1 text-xs font-semibold ${getVotePositionBadgeStyle(vote.position)}`}
                >
                  {formatVotePosition(vote.position)}
                </span>
              </div>
            </div>

            {vote.summary && (
              <p className="text-xs text-slate-600 dark:text-neutral-300 leading-relaxed">
                {vote.summary}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-neutral-800 text-xs text-slate-600 dark:text-neutral-400">
              <span>
                Chamber Result:{" "}
                <strong className="font-medium text-slate-800 dark:text-neutral-200">
                  {vote.result ?? "Recorded"}
                </strong>
              </span>
              <div className="flex flex-wrap items-center gap-4">
                <Link
                  href={billHref}
                  className="inline-flex items-center gap-1 font-semibold text-[#0f5257] dark:text-[#e7e4dc] dark:hover:text-amber-300 hover:underline"
                >
                  <span>Full roll-call breakdown</span>
                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </Link>
                {vote.source_url && (
                  <a
                    href={vote.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-slate-800 dark:text-neutral-200 hover:underline"
                  >
                    <span>Official Legislative Record</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>
          </article>
        );
      })}

      {hiddenCount > 0 && (
        <button
          type="button"
          onClick={() => (expanded ? handleCollapse() : setExpanded(true))}
          aria-expanded={expanded}
          className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-neutral-700/80 bg-slate-50 dark:bg-[#141416] hover:bg-slate-100 dark:hover:bg-[#1c1c20] px-4 py-2 text-xs font-semibold text-slate-700 dark:text-neutral-200 transition-colors"
        >
          {expanded ? (
            <>
              <span>Show top {initialCount} recent votes</span>
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            </>
          ) : (
            <>
              <span>
                Show {hiddenCount} more recorded vote
                {hiddenCount === 1 ? "" : "s"} ({votes.length} total)
              </span>
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            </>
          )}
        </button>
      )}
    </div>
  );
}
