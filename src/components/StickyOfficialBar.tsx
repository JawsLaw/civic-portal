"use client";

import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";

interface StickyOfficialBarProps {
  fullName: string;
  roleTitle: string;
  attributionTag: string;
  dotClassName: string;
  heroId?: string;
}

/**
 * Slim fixed identity bar shown only after the official hero scrolls off-screen,
 * keeping the official's name, party, and state visible in full-viewport screenshots.
 */
export function StickyOfficialBar({
  fullName,
  roleTitle,
  attributionTag,
  dotClassName,
  heroId = "official-hero",
}: StickyOfficialBarProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const target = document.getElementById(heroId);
    if (!target || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        // Show only when hero is scrolled out above the viewport
        setVisible(!entry.isIntersecting && entry.boundingClientRect.bottom < 0);
      },
      { threshold: 0 }
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [heroId]);

  if (!visible) return null;

  return (
    <div
      role="region"
      aria-label={`Currently viewing ${fullName}`}
      className="fixed top-0 inset-x-0 z-40 border-b border-[#ddd6c8] dark:border-[#2b2924] bg-[#faf8f4]/95 dark:bg-[#141412]/95 backdrop-blur-md shadow-sm"
    >
      <div className="max-w-5xl mx-auto px-4 sm:px-6 h-11 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <span
            aria-hidden="true"
            className={`h-2 w-2 rounded-full shrink-0 ${dotClassName}`}
          />
          <span className="font-serif text-sm sm:text-base font-semibold tracking-tight text-[#1a1916] dark:text-[#f5f3ee] truncate">
            {fullName}
          </span>
          <span className="hidden sm:inline text-xs text-[#6f6a60] dark:text-[#9c968b] truncate">
            · {roleTitle}
          </span>
          <span className="inline-flex items-center rounded border border-[#ddd6c8] dark:border-[#2b2924] bg-white dark:bg-[#1c1b18] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#4c4942] dark:text-[#b8b3a8] shrink-0">
            {attributionTag}
          </span>
        </div>
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          className="inline-flex items-center gap-1 rounded-md border border-[#ddd6c8] dark:border-[#2b2924] bg-white dark:bg-[#1c1b18] hover:bg-[#f3efe7] dark:hover:bg-[#24221e] px-2.5 py-1 text-[11px] font-medium text-[#1a1916] dark:text-[#e7e4dc] transition-colors shrink-0 cursor-pointer"
        >
          <ArrowUp className="h-3 w-3" aria-hidden="true" />
          <span>Top</span>
        </button>
      </div>
    </div>
  );
}
