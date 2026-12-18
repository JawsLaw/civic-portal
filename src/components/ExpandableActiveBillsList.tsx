"use client";

import { useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Globe,
  Mail,
  MessageSquare,
  Phone,
} from "lucide-react";
import type { ActiveBillRecord } from "@/lib/types";
import { formatShortDate } from "@/lib/format";

interface ExpandableActiveBillsListProps {
  bills: ActiveBillRecord[];
  officialName: string;
  officePhone: string | null;
  emailOrForm: string | null;
  websiteUrl: string | null;
  initialCount?: number;
}

type StageFilter = "all" | "advancing" | "proposed";

function isAdvancingStage(stage: string): boolean {
  return /passed|calendar|floor|reported|sent to/i.test(stage);
}

function stageBadgeStyle(stage: string): string {
  // Passed both chambers / sent to executive / enacted -> semantic Emerald
  if (/sent to|enacted|became law|signed/i.test(stage)) {
    return "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/35 dark:bg-emerald-500/10 dark:text-emerald-300";
  }
  // Passed one chamber (awaiting the other) -> distinct Sky Blue
  if (/passed/i.test(stage)) {
    return "border-sky-300 bg-sky-50 text-sky-800 dark:border-sky-500/35 dark:bg-sky-500/10 dark:text-sky-300";
  }
  // Advancing toward floor vote (calendar / reported / floor) -> warm Amber
  if (/calendar|floor|reported/i.test(stage)) {
    return "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-500/35 dark:bg-amber-500/10 dark:text-amber-300";
  }
  return "border-[#ddd6c8] bg-[#f3efe7] text-[#4c4942] dark:border-[#2b2924] dark:bg-[#1c1b18] dark:text-[#b8b3a8]";
}

export function ExpandableActiveBillsList({
  bills,
  officialName,
  officePhone,
  emailOrForm,
  websiteUrl,
  initialCount = 5,
}: ExpandableActiveBillsListProps) {
  const [filter, setFilter] = useState<StageFilter>("all");
  const [expanded, setExpanded] = useState(false);
  const [openContactBillId, setOpenContactBillId] = useState<number | null>(null);
  const [copiedBillId, setCopiedBillId] = useState<number | null>(null);

  const advancingCount = bills.filter((b) => isAdvancingStage(b.stage)).length;
  const proposedCount = bills.length - advancingCount;
  const showFilters = advancingCount > 0 && proposedCount > 0;

  const filtered =
    filter === "advancing"
      ? bills.filter((b) => isAdvancingStage(b.stage))
      : filter === "proposed"
        ? bills.filter((b) => !isAdvancingStage(b.stage))
        : bills;

  const visible = expanded ? filtered : filtered.slice(0, initialCount);
  const hasMore = filtered.length > initialCount;

  const hasSeparateForm =
    Boolean(emailOrForm) &&
    emailOrForm!.replace(/\/+$/, "").toLowerCase() !==
      (websiteUrl ?? "").replace(/\/+$/, "").toLowerCase();

  const handleCopyReference = async (bill: ActiveBillRecord) => {
    const refText = `Re: ${bill.bill_number} — ${bill.title}`;
    try {
      await navigator.clipboard.writeText(refText);
      setCopiedBillId(bill.id);
      setTimeout(() => {
        setCopiedBillId((curr) => (curr === bill.id ? null : curr));
      }, 2200);
    } catch {
      // Clipboard blocked in non-HTTPS contexts; ignore silently
    }
  };

  return (
    <div className="space-y-3">
      {showFilters && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {(
            [
              { id: "all", label: `All (${bills.length})` },
              { id: "advancing", label: `Advancing / Floor (${advancingCount})` },
              { id: "proposed", label: `In Committee / Proposed (${proposedCount})` },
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
                className={`rounded-full border px-3 py-1 font-medium transition-colors cursor-pointer ${
                  active
                    ? "border-[#b6d8da] dark:border-amber-500/40 bg-[#edf6f6] dark:bg-amber-500/15 text-[#0f5257] dark:text-amber-200 font-semibold"
                    : "border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#0b0b0d] text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-neutral-200"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      )}

      {expanded && hasMore && (
        <div className="sticky top-16 z-10 flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-neutral-700 bg-white/95 dark:bg-[#111114]/95 backdrop-blur px-3 py-2 text-xs shadow-sm">
          <span className="text-slate-600 dark:text-neutral-300">
            Showing all {filtered.length} active bills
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
        {visible.map((bill) => {
          const isContactOpen = openContactBillId === bill.id;
          const isCopied = copiedBillId === bill.id;

          return (
            <li key={bill.id} className="p-4 space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2.5">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-slate-900 dark:text-neutral-100">
                      {bill.bill_number}
                    </span>
                    <span
                      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${stageBadgeStyle(bill.stage)}`}
                    >
                      {bill.stage}
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-neutral-400">
                      Updated {formatShortDate(bill.latest_action_date)}
                    </span>
                  </div>

                  <p className="text-sm font-semibold text-slate-900 dark:text-neutral-100 leading-snug">
                    {bill.title}
                  </p>

                  {(bill.latest_action || bill.sponsor_name) && (
                    <p className="text-xs text-slate-600 dark:text-neutral-400 leading-relaxed">
                      {bill.latest_action && (
                        <span>Latest action: {bill.latest_action}</span>
                      )}
                      {bill.latest_action && bill.sponsor_name && " · "}
                      {bill.sponsor_name && (
                        <span>Sponsor: {bill.sponsor_name}</span>
                      )}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {bill.source_url && (
                    <a
                      href={bill.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-[#141416] hover:border-[#0f5257] dark:hover:border-amber-500/50 px-2.5 py-1.5 text-xs font-medium text-slate-800 dark:text-neutral-200 transition-colors"
                    >
                      <span>Bill Text</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      setOpenContactBillId((curr) =>
                        curr === bill.id ? null : bill.id
                      )
                    }
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      isContactOpen
                        ? "border-[#0f5257] dark:border-amber-500/50 bg-[#edf6f6] dark:bg-amber-500/15 text-[#0f5257] dark:text-amber-200"
                        : "border-[#ddd6c8] dark:border-[#2b2924] bg-white dark:bg-[#1c1b18] hover:bg-[#f3efe7] dark:hover:bg-[#24221e] hover:border-[#0f5257] dark:hover:border-amber-500/40 text-[#1a1916] dark:text-[#e7e4dc]"
                    }`}
                  >
                    <MessageSquare className="h-3 w-3" aria-hidden="true" />
                    <span>Contact About Bill</span>
                  </button>
                </div>
              </div>

              {isContactOpen && (
                <div className="rounded-lg border border-[#b6d8da] dark:border-amber-500/25 bg-[#edf6f6]/50 dark:bg-amber-500/[0.06] p-3.5 space-y-2.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-medium text-slate-800 dark:text-neutral-200">
                      Reach {officialName}&apos;s office directly about{" "}
                      <span className="font-mono font-semibold">
                        {bill.bill_number}
                      </span>{" "}
                      <span className="text-slate-500 dark:text-neutral-400 font-normal">
                        (opens official office channel — nothing is sent or stored by this portal)
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopyReference(bill)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 dark:border-neutral-700 bg-white dark:bg-[#141416] hover:bg-slate-50 dark:hover:bg-[#1c1c21] px-2.5 py-1.5 font-medium text-slate-800 dark:text-neutral-200 transition-colors cursor-pointer"
                    >
                      {isCopied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                          <span>Copied Bill Reference</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5 text-slate-500 dark:text-neutral-400" aria-hidden="true" />
                          <span>Copy Bill Reference</span>
                        </>
                      )}
                    </button>

                    {officePhone && (
                      <a
                        href={`tel:${officePhone.replace(/[^\d+]/g, "")}`}
                        className="inline-flex items-center gap-1.5 rounded-md border border-[#b6d8da] dark:border-amber-500/35 bg-white dark:bg-[#141412] hover:bg-[#edf6f6] dark:hover:bg-amber-500/15 px-2.5 py-1.5 font-semibold text-[#0f5257] dark:text-[#e7e4dc] dark:hover:text-amber-300 transition-colors"
                      >
                        <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Call {officePhone}</span>
                      </a>
                    )}

                    {hasSeparateForm && emailOrForm ? (
                      emailOrForm.startsWith("http") ? (
                        <a
                          href={emailOrForm}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-md bg-[#0f5257] hover:bg-[#0b3f43] dark:bg-amber-500 dark:hover:bg-amber-400 px-3 py-1.5 font-semibold text-white dark:text-[#0c0c0b] transition-colors"
                        >
                          <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Open Official Contact Form</span>
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      ) : (
                        <a
                          href={`mailto:${emailOrForm}?subject=${encodeURIComponent(
                            `Constituent Comment: ${bill.bill_number}`
                          )}`}
                          className="inline-flex items-center gap-1.5 rounded-md bg-[#0f5257] hover:bg-[#0b3f43] dark:bg-amber-500 dark:hover:bg-amber-400 px-3 py-1.5 font-semibold text-white dark:text-[#0c0c0b] transition-colors"
                        >
                          <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Email Office ({emailOrForm})</span>
                        </a>
                      )
                    ) : websiteUrl ? (
                      <a
                        href={websiteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-md bg-[#0f5257] hover:bg-[#0b3f43] dark:bg-amber-500 dark:hover:bg-amber-400 px-3 py-1.5 font-semibold text-white dark:text-[#0c0c0b] transition-colors"
                      >
                        <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Visit Official Office Site</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    ) : null}
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {hasMore && (
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-[#141416] hover:bg-slate-100 dark:hover:bg-[#1c1c21] px-3.5 py-1.5 text-xs font-semibold text-[#0f5257] dark:text-[#e7e4dc] dark:hover:text-amber-300 transition-colors cursor-pointer"
        >
          {expanded ? (
            <>
              <span>Show fewer active bills</span>
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            </>
          ) : (
            <>
              <span>
                Show all {filtered.length} active bills (+
                {filtered.length - initialCount} more)
              </span>
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            </>
          )}
        </button>
      )}
    </div>
  );
}
