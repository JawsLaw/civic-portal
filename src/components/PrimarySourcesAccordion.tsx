"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, ExternalLink, ShieldCheck } from "lucide-react";
import type { DojRecordMentionSummary, PublicRecordLink } from "@/lib/types";
import { DojMentionsDisclosure } from "./DojMentionsDisclosure";

interface PrimarySourcesAccordionProps {
  officialName: string;
  links: PublicRecordLink[];
  dojMentions: DojRecordMentionSummary | null;
  hasOnSiteStockFilings?: boolean;
}

export function PrimarySourcesAccordion({
  officialName,
  links,
  dojMentions,
  hasOnSiteStockFilings = false,
}: PrimarySourcesAccordionProps) {
  const [open, setOpen] = useState(false);

  if (links.length === 0 && (!dojMentions || dojMentions.document_count === 0)) {
    return null;
  }

  const officialCount = links.filter((l) => l.sourceType === "official").length;
  const independentCount = links.filter((l) => l.sourceType === "independent").length;

  const stockLinks = links.filter(
    (l) => l.category === "Financial & Stock Disclosures"
  );
  const otherLinks = links.filter(
    (l) => l.category !== "Financial & Stock Disclosures"
  );

  return (
    <section
      id="disclosures"
      className="scroll-mt-24 bg-white dark:bg-[#141412] border border-[#ddd6c8] dark:border-[#2b2924] rounded-lg overflow-hidden"
    >
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="w-full px-6 py-5 sm:px-8 flex items-center justify-between gap-4 text-left hover:bg-slate-50/80 dark:hover:bg-[#111114] transition-colors"
      >
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <ShieldCheck
              className="h-5 w-5 text-[#0f5257] dark:text-amber-400 shrink-0"
              aria-hidden="true"
            />
            <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-neutral-100">
              Verify on Official Primary Sources &amp; External Trackers
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-neutral-400">
            {officialCount > 0 && `${officialCount} official government portal${officialCount === 1 ? "" : "s"}`}
            {officialCount > 0 && independentCount > 0 && " · "}
            {independentCount > 0 && `${independentCount} independent public-record tracker${independentCount === 1 ? "" : "s"}`}
            {dojMentions && dojMentions.document_count > 0 && " · DOJ public archive index"}
            {" — click to inspect external filings"}
          </p>
        </div>

        <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-[#141416] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-neutral-200 shrink-0">
          <span>{open ? "Hide" : "Show"}</span>
          {open ? (
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </span>
      </button>

      {open && (
        <div className="px-6 pb-6 sm:px-8 sm:pb-8 pt-2 border-t border-slate-200 dark:border-neutral-800 space-y-5">
          <p className="text-xs text-slate-600 dark:text-neutral-400 leading-relaxed">
            Direct links to primary government disclosure portals (marked{" "}
            <strong className="font-semibold text-slate-800 dark:text-neutral-200">
              Official
            </strong>
            ) and established third-party public-record trackers (marked{" "}
            <strong className="font-semibold text-slate-800 dark:text-neutral-200">
              Independent
            </strong>
            ). External sites are independently operated and not endorsed by this
            portal.
          </p>

          {stockLinks.length > 0 && (
            <div className="rounded-lg border border-[#b6d8da] dark:border-amber-500/25 bg-[#edf6f6]/50 dark:bg-amber-500/[0.05] p-4 sm:p-5 space-y-3">
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-neutral-100">
                  {hasOnSiteStockFilings
                    ? "Additional Financial & Stock Disclosure Portals"
                    : "Financial & Stock Trade Disclosures (STOCK Act PTRs)"}
                </h3>
                <p className="text-xs text-slate-600 dark:text-neutral-300 leading-relaxed">
                  Search official chamber financial disclosure portals or
                  independent public stock-trade indexes directly:
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {stockLinks.map((item) => (
                  <a
                    key={`${item.name}-${item.url}`}
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg border border-slate-200 dark:border-neutral-700/80 bg-white dark:bg-[#111114] p-3.5 hover:border-[#0f5257] dark:hover:border-amber-500/50 transition-colors flex flex-col justify-between gap-2"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                            item.sourceType === "official"
                              ? "border-[#b6d8da] bg-[#edf6f6] text-[#0f5257] dark:border-amber-500/35 dark:bg-amber-500/10 dark:text-amber-300"
                              : "border-slate-200 bg-slate-100 text-slate-700 dark:border-neutral-700 dark:bg-neutral-800/80 dark:text-neutral-300"
                          }`}
                        >
                          {item.sourceType === "official"
                            ? "Official PTR Portal"
                            : "Public Tracker"}
                        </span>
                        <ExternalLink
                          className="h-3.5 w-3.5 text-slate-400 dark:text-neutral-500 shrink-0"
                          aria-hidden="true"
                        />
                      </div>
                      <p className="text-xs font-semibold text-slate-900 dark:text-neutral-100">
                        {item.name}
                      </p>
                      <p className="text-[11px] text-slate-600 dark:text-neutral-400 leading-relaxed">
                        {item.description}
                      </p>
                    </div>
                  </a>
                ))}
              </div>
            </div>
          )}

          {otherLinks.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {otherLinks.map((item) => (
                <a
                  key={`${item.name}-${item.url}`}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg border border-slate-200 dark:border-neutral-700/80 bg-white dark:bg-[#141416]/60 p-4 hover:border-[#0f5257] dark:hover:border-amber-500/50 hover:bg-slate-50/70 dark:hover:bg-[#1c1c1f] transition-colors flex flex-col justify-between gap-2"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                            item.sourceType === "official"
                              ? "border-[#b6d8da] bg-[#edf6f6] text-[#0f5257] dark:border-amber-500/35 dark:bg-amber-500/10 dark:text-amber-300"
                              : "border-slate-200 bg-slate-100 text-slate-700 dark:border-neutral-700 dark:bg-neutral-800/80 dark:text-neutral-300"
                          }`}
                        >
                          {item.sourceType === "official"
                            ? "Official"
                            : "Independent"}
                        </span>
                        <span className="text-[11px] font-medium text-slate-500 dark:text-neutral-400">
                          {item.category}
                        </span>
                      </div>
                      <ExternalLink
                        className="h-3.5 w-3.5 text-slate-400 dark:text-neutral-500 shrink-0"
                        aria-hidden="true"
                      />
                    </div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-neutral-100">
                      {item.name}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-neutral-300 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </a>
              ))}
            </div>
          )}

          {dojMentions && dojMentions.document_count > 0 && (
            <DojMentionsDisclosure
              officialName={officialName}
              mentions={dojMentions}
            />
          )}
        </div>
      )}
    </section>
  );
}
