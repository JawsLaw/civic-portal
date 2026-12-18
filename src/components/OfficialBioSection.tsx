"use client";

import { useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";
import {
  BookOpen,
  Briefcase,
  ExternalLink,
  GraduationCap,
  X,
} from "lucide-react";
import type { OfficialBioSummary } from "@/lib/types";

interface OfficialBioSectionProps {
  bio: OfficialBioSummary;
  officialName?: string;
  roleTitle?: string;
}

const MINOR_TITLE_WORDS = new Set([
  "a",
  "an",
  "and",
  "as",
  "at",
  "by",
  "for",
  "from",
  "in",
  "of",
  "on",
  "or",
  "the",
  "to",
  "with",
]);

function formatRoleTitleCase(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";

  return trimmed
    .split(/\s+/)
    .map((word, idx) => {
      // Preserve words that already contain uppercase letters (e.g., "U.S.", "President-elect", "CEO", "McDonald")
      if (/[A-Z]/.test(word)) {
        return word;
      }
      const lower = word.toLowerCase();
      if (idx > 0 && MINOR_TITLE_WORDS.has(lower)) {
        return lower;
      }
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(" ");
}

export function OfficialBioSection({
  bio,
  officialName,
  roleTitle,
}: OfficialBioSectionProps) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const titleId = useId();

  const hasBio = Boolean(bio.bio_summary);
  const hasEdu = bio.education.length > 0;
  const hasPrior = bio.prior_offices.length > 0;

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  if (!hasBio && !hasEdu && !hasPrior) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-[#141416] hover:bg-slate-50 dark:hover:bg-[#1c1c21] hover:border-teal-400 dark:hover:border-teal-500/50 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-neutral-100 transition-colors shadow-sm cursor-pointer"
      >
        <BookOpen
          className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400"
          aria-hidden="true"
        />
        <span>Bio</span>
      </button>

      {mounted &&
        open &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
            {/* Backdrop */}
            <div
              aria-hidden="true"
              onClick={() => setOpen(false)}
              className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
            />

            {/* Sheet / Dialog Panel */}
            <div className="relative z-10 w-full sm:max-w-xl max-h-[85vh] flex flex-col rounded-t-2xl sm:rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#0b0b0d] shadow-2xl overflow-hidden">
              {/* Top Accent Bar */}
              <div
                aria-hidden="true"
                className="h-[3px] w-full bg-gradient-to-r from-teal-500/80 via-emerald-400/40 to-transparent shrink-0"
              />

              {/* Header */}
              <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-neutral-800 shrink-0">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                    <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Background &amp; Public Service</span>
                  </div>
                  <h2
                    id={titleId}
                    className="text-base sm:text-lg font-semibold text-slate-900 dark:text-neutral-100 truncate"
                  >
                    {officialName ?? "Official Biography"}
                  </h2>
                  {roleTitle && (
                    <p className="text-xs text-slate-500 dark:text-neutral-400 truncate">
                      {roleTitle}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close biography"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-[#141416] text-slate-600 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-[#1e1e23] hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {/* Scrollable Body */}
              <div className="overflow-y-auto px-5 py-4 space-y-4">
                {hasBio && (
                  <p className="text-sm text-slate-700 dark:text-neutral-300 leading-relaxed">
                    {bio.bio_summary}
                  </p>
                )}

                {(hasEdu || hasPrior) && (
                  <div className="grid grid-cols-1 gap-3">
                    {hasEdu && (
                      <div className="rounded-lg border border-slate-200 dark:border-neutral-700/80 bg-slate-50/70 dark:bg-[#141416] p-3.5 space-y-2">
                        <span className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-neutral-400">
                          <GraduationCap
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          <span>Education</span>
                        </span>
                        <ul className="flex flex-wrap gap-1.5">
                          {bio.education.map((school) => (
                            <li
                              key={school}
                              className="rounded-md border border-slate-200 dark:border-neutral-700 bg-white dark:bg-[#0b0b0d] px-2.5 py-1 text-xs font-medium text-slate-800 dark:text-neutral-200"
                            >
                              {formatRoleTitleCase(school)}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {hasPrior && (
                      <div className="rounded-lg border border-slate-200 dark:border-neutral-700/80 bg-slate-50/70 dark:bg-[#141416] p-3.5 space-y-2">
                        <span className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-neutral-400">
                          <Briefcase
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          <span>Public Offices &amp; Roles</span>
                        </span>
                        <ul className="flex flex-wrap gap-1.5">
                          {bio.prior_offices.map((office) => (
                            <li
                              key={office}
                              className="rounded-md border border-slate-200 dark:border-neutral-700 bg-white dark:bg-[#0b0b0d] px-2.5 py-1 text-xs font-medium text-slate-800 dark:text-neutral-200"
                            >
                              {formatRoleTitleCase(office)}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-t border-slate-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-[#111114] shrink-0">
                {bio.bio_source_url ? (
                  <a
                    href={bio.bio_source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-neutral-400 hover:text-teal-700 dark:hover:text-teal-300 transition-colors"
                  >
                    <span>Source: Wikipedia / Wikidata</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    <span className="sr-only"> (opens in new tab)</span>
                  </a>
                ) : (
                  <span className="text-xs text-slate-500 dark:text-neutral-400">
                    Public biographical record
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-[#18181c] hover:bg-slate-100 dark:hover:bg-[#222228] px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-neutral-200 transition-colors cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
