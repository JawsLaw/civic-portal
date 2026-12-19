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
        className="inline-flex items-center gap-1.5 rounded-md border border-[#b6d8da] dark:border-amber-500/35 bg-[#edf6f6] dark:bg-amber-500/15 hover:bg-[#dff0f0] dark:hover:bg-amber-500/20 px-3.5 py-2 text-xs font-semibold text-[#0f5257] dark:text-amber-300 transition-colors shadow-sm cursor-pointer"
      >
        <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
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
            <div className="relative z-10 w-full sm:max-w-xl max-h-[85vh] flex flex-col rounded-t-2xl sm:rounded-lg border border-[#ddd6c8] dark:border-[#2b2924] bg-white dark:bg-[#141412] shadow-2xl overflow-hidden">
              {/* Top Accent Bar */}
              <div
                aria-hidden="true"
                className="h-[2px] w-full bg-[#0f5257] dark:bg-amber-500/80 shrink-0"
              />

              {/* Header */}
              <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-[#eae4d9] dark:border-[#22201c] shrink-0">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#0f5257] dark:text-amber-400">
                    <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Background &amp; Public Service</span>
                  </div>
                  <h2
                    id={titleId}
                    className="font-serif text-xl font-semibold tracking-tight text-[#1a1916] dark:text-[#f5f3ee] truncate"
                  >
                    {officialName ?? "Official Biography"}
                  </h2>
                  {roleTitle && (
                    <p className="text-xs text-[#6f6a60] dark:text-[#9c968b] truncate">
                      {roleTitle}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close biography"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#ddd6c8] dark:border-[#2b2924] bg-[#faf8f4] dark:bg-[#1c1b18] text-[#4c4942] dark:text-[#b8b3a8] hover:bg-[#f3efe7] dark:hover:bg-[#24221e] hover:text-[#1a1916] dark:hover:text-[#f5f3ee] transition-colors cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {/* Scrollable Body */}
              <div className="overflow-y-auto overscroll-contain px-5 py-4 space-y-4">
                {hasBio && (
                  <p className="text-sm text-[#4c4942] dark:text-[#b8b3a8] leading-relaxed">
                    {bio.bio_summary}
                  </p>
                )}

                {(hasEdu || hasPrior) && (
                  <div className="grid grid-cols-1 gap-3">
                    {hasEdu && (
                      <div className="rounded-md border border-[#eae4d9] dark:border-[#24221d] bg-[#f3efe7]/75 dark:bg-[#1c1b18] p-3.5 space-y-2">
                        <span className="flex items-center gap-1.5 text-xs font-medium text-[#6f6a60] dark:text-[#9c968b]">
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
                              className="rounded border border-[#ddd6c8] dark:border-[#2b2924] bg-white dark:bg-[#141412] px-2.5 py-1 text-xs font-medium text-[#1a1916] dark:text-[#f5f3ee]"
                            >
                              {formatRoleTitleCase(school)}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {hasPrior && (
                      <div className="rounded-md border border-[#eae4d9] dark:border-[#24221d] bg-[#f3efe7]/75 dark:bg-[#1c1b18] p-3.5 space-y-2">
                        <span className="flex items-center gap-1.5 text-xs font-medium text-[#6f6a60] dark:text-[#9c968b]">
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
                              className="rounded border border-[#ddd6c8] dark:border-[#2b2924] bg-white dark:bg-[#141412] px-2.5 py-1 text-xs font-medium text-[#1a1916] dark:text-[#f5f3ee]"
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
              <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-t border-[#eae4d9] dark:border-[#22201c] bg-[#faf8f4] dark:bg-[#1c1b18] shrink-0">
                {bio.bio_source_url ? (
                  <a
                    href={bio.bio_source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#6f6a60] dark:text-[#9c968b] hover:text-[#0f5257] dark:hover:text-amber-300 transition-colors"
                  >
                    <span>Source: Wikipedia / Wikidata</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    <span className="sr-only"> (opens in new tab)</span>
                  </a>
                ) : (
                  <span className="text-xs text-[#6f6a60] dark:text-[#9c968b]">
                    Public biographical record
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-md border border-[#ddd6c8] dark:border-[#2b2924] bg-white dark:bg-[#141412] hover:bg-[#f3efe7] dark:hover:bg-[#24221e] px-3 py-1.5 text-xs font-semibold text-[#1a1916] dark:text-[#f5f3ee] transition-colors cursor-pointer"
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
