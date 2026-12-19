"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  GitCompareArrows,
  Landmark,
  ListChecks,
  Pin,
  ShieldCheck,
} from "lucide-react";
import { OfficialSearchAutocomplete } from "./OfficialSearchAutocomplete";
import { ThemeToggle } from "./ThemeToggle";

const HEADER_PIN_STORAGE_KEY = "civic-portal-header-pinned";

interface SiteHeaderProps {
  prealphaLoggingEnabled?: boolean;
}

export function SiteHeader({ prealphaLoggingEnabled = false }: SiteHeaderProps) {
  const headerRef = useRef<HTMLElement | null>(null);
  const [pinned, setPinned] = useState(false);
  const [hiddenOnMobile, setHiddenOnMobile] = useState(false);

  // Hydrate optional local-only pin preference (never sent to server)
  useEffect(() => {
    try {
      if (window.localStorage.getItem(HEADER_PIN_STORAGE_KEY) === "1") {
        setPinned(true);
      }
    } catch {
      // Ignore storage access restrictions
    }
  }, []);

  useEffect(() => {
    if (pinned) {
      setHiddenOnMobile(false);
      return;
    }

    let lastY = window.scrollY;
    let ticking = false;

    const handleScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        ticking = false;
        const currentY = window.scrollY;

        // Keep desktop header always visible
        if (window.innerWidth >= 768) {
          setHiddenOnMobile(false);
          lastY = currentY;
          return;
        }

        // Never collapse while typing in header search or while a header menu is open
        const active = document.activeElement;
        const isTypingInHeader =
          active instanceof HTMLElement &&
          headerRef.current?.contains(active) &&
          (active instanceof HTMLInputElement ||
            active instanceof HTMLTextAreaElement ||
            active.isContentEditable);
        const hasOpenMenuInHeader = Boolean(
          headerRef.current?.querySelector('[aria-expanded="true"]')
        );
        if (isTypingInHeader || hasOpenMenuInHeader) {
          setHiddenOnMobile(false);
          lastY = currentY;
          return;
        }

        if (currentY < 64) {
          setHiddenOnMobile(false);
          lastY = currentY;
          return;
        }

        const delta = currentY - lastY;
        if (delta > 10 && currentY > 88) {
          setHiddenOnMobile(true);
          lastY = currentY;
        } else if (delta < -8) {
          setHiddenOnMobile(false);
          lastY = currentY;
        }
      });
    };

    const handleResize = () => {
      if (window.innerWidth >= 768) {
        setHiddenOnMobile(false);
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleResize, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleResize);
    };
  }, [pinned]);

  const togglePin = (e: React.MouseEvent<HTMLButtonElement>) => {
    const btn = e.currentTarget;
    setPinned((prev) => {
      const next = !prev;
      if (next) {
        setHiddenOnMobile(false);
      } else {
        btn.blur();
      }
      try {
        window.localStorage.setItem(HEADER_PIN_STORAGE_KEY, next ? "1" : "0");
      } catch {
        // Ignore storage access restrictions
      }
      return next;
    });
  };

  return (
    <header
      ref={headerRef}
      className={`sticky top-0 z-30 bg-white/95 dark:bg-[#141412]/95 backdrop-blur-md border-b border-[#ddd6c8] dark:border-[#2b2924] transition-transform duration-200 ease-out will-change-transform md:translate-y-0 ${
        hiddenOnMobile && !pinned ? "-translate-y-full" : "translate-y-0"
      }`}
    >
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="flex items-center gap-2.5 text-[#1a1916] dark:text-[#f5f3ee] hover:opacity-90 transition-opacity group shrink-0"
        >
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-teal-600 to-emerald-600 dark:from-teal-500/20 dark:to-emerald-500/10 dark:border dark:border-teal-500/35 text-white dark:text-teal-300 shadow-sm">
            <Landmark className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <span className="block font-serif text-[18px] font-semibold tracking-tight leading-tight">
              Civic Lookup Portal
            </span>
            <span className="block text-[11px] text-[#6f6a60] dark:text-[#9c968b]">
              Nonpartisan Public Official Records ·{" "}
              {prealphaLoggingEnabled ? "Alpha Release" : "Local Mode"}
            </span>
          </div>
        </Link>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
          <OfficialSearchAutocomplete />
          <Link
            href="/votes"
            className="inline-flex items-center gap-1.5 rounded-md border border-[#b6d8da] dark:border-amber-500/35 bg-[#edf6f6] dark:bg-amber-500/15 hover:bg-[#dff0f0] dark:hover:bg-amber-500/20 px-3 py-1.5 text-xs font-semibold text-[#0f5257] dark:text-amber-300 transition-colors shrink-0"
          >
            <GitCompareArrows
              className="h-3.5 w-3.5"
              aria-hidden="true"
            />
            <span>Votes &amp; Checks</span>
          </Link>
          <Link
            href="/updates"
            className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-[#4c4942] dark:text-[#b8b3a8] hover:text-[#1a1916] dark:hover:text-[#f5f3ee] hover:bg-[#f3efe7] dark:hover:bg-[#1c1b18] transition-colors shrink-0"
          >
            <span
              className="h-1.5 w-1.5 rounded-full bg-amber-500 dark:bg-amber-400 shrink-0"
              aria-hidden="true"
            />
            <ListChecks
              className="h-3.5 w-3.5 opacity-75"
              aria-hidden="true"
            />
            <span>Updates</span>
          </Link>
          <Link
            href="/privacy"
            className="hidden lg:inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-[#4c4942] dark:text-[#b8b3a8] hover:text-[#1a1916] dark:hover:text-[#f5f3ee] hover:bg-[#f3efe7] dark:hover:bg-[#1c1b18] transition-colors shrink-0"
          >
            <ShieldCheck
              className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400"
              aria-hidden="true"
            />
            <span>Privacy</span>
          </Link>
          <button
            type="button"
            onClick={togglePin}
            aria-pressed={pinned}
            aria-label={
              pinned
                ? "Unpin header so it auto-hides while scrolling"
                : "Pin header to stay visible while scrolling"
            }
            title={
              pinned
                ? "Header pinned (tap to auto-hide on scroll)"
                : "Auto-hides on scroll (tap to pin)"
            }
            className={`md:hidden inline-flex h-8 w-8 items-center justify-center rounded-md border transition-colors shrink-0 ${
              pinned
                ? "border-[#b6d8da] dark:border-amber-500/40 bg-[#edf6f6] dark:bg-amber-500/15 text-[#0f5257] dark:text-amber-300"
                : "border-transparent text-[#6f6a60] dark:text-[#9c968b] hover:text-[#1a1916] dark:hover:text-[#f5f3ee] hover:bg-[#f3efe7] dark:hover:bg-[#1c1b18]"
            }`}
          >
            <Pin
              className={`h-3.5 w-3.5 transition-transform duration-150 ${
                pinned ? "rotate-0" : "rotate-45"
              }`}
              aria-hidden="true"
            />
          </button>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
