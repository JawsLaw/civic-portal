"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Search, X } from "lucide-react";
import { getPartyStyle } from "@/lib/party-styles";
import type { OfficialSearchResult } from "@/lib/types";

export function OfficialSearchAutocomplete() {
  const router = useRouter();
  const listboxId = useId();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<OfficialSearchResult[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const trimmed = query.trim();
  const hasDigits = /\d/.test(trimmed);

  // Debounced lightweight fetch with AbortController
  useEffect(() => {
    if (trimmed.length < 2 || hasDigits) {
      setResults([]);
      setLoading(false);
      setActiveIndex(-1);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/officials/search?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal, cache: "no-store" }
        );
        if (!res.ok) {
          setResults([]);
          return;
        }
        const data = (await res.json()) as { results?: OfficialSearchResult[] };
        setResults(Array.isArray(data.results) ? data.results : []);
        setActiveIndex(-1);
      } catch (err) {
        if ((err as Error)?.name !== "AbortError") {
          setResults([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 180);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [trimmed, hasDigits]);

  // Close on click outside
  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  function navigateToOfficial(item: OfficialSearchResult) {
    setOpen(false);
    setQuery("");
    setResults([]);
    setActiveIndex(-1);
    router.push(`/officials/${item.id}`);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      setOpen(true);
      return;
    }
    if (e.key === "Escape") {
      setOpen(false);
      setActiveIndex(-1);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (results.length > 0) {
        setActiveIndex((prev) => (prev + 1) % results.length);
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (results.length > 0) {
        setActiveIndex((prev) => (prev <= 0 ? results.length - 1 : prev - 1));
      }
    } else if (e.key === "Enter") {
      if (results.length > 0) {
        e.preventDefault();
        const chosen = activeIndex >= 0 ? results[activeIndex] : results[0];
        if (chosen) navigateToOfficial(chosen);
      }
    }
  }

  const showDropdown = open && trimmed.length >= 2;

  return (
    <div ref={containerRef} className="relative w-full sm:w-56 md:w-64">
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 dark:text-neutral-500"
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-label="Search officials by name"
          aria-expanded={showDropdown}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-activedescendant={
            activeIndex >= 0 && results[activeIndex]
              ? `${listboxId}-opt-${results[activeIndex].id}`
              : undefined
          }
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder="Search official by name…"
          autoComplete="off"
          spellCheck={false}
          className="w-full rounded-md border border-[#ddd6c8] dark:border-[#2b2924] bg-[#f3efe7]/70 dark:bg-[#1c1b18] pl-8 pr-7 py-1.5 text-base sm:text-xs text-[#1a1916] dark:text-[#f5f3ee] placeholder:text-[#6f6a60] dark:placeholder:text-[#9c968b] focus:bg-white dark:focus:bg-[#141412] focus:border-[#0f5257] dark:focus:border-amber-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0f5257]/30 dark:focus-visible:ring-amber-400/35 transition-colors"
        />
        {loading ? (
          <Loader2
            className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 animate-spin text-[#0f5257] dark:text-amber-400"
            aria-hidden="true"
          />
        ) : query ? (
          <button
            type="button"
            aria-label="Clear official search"
            onClick={() => {
              setQuery("");
              setResults([]);
              setOpen(false);
              inputRef.current?.focus();
            }}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-neutral-200"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {showDropdown && (
        <div
          id={listboxId}
          role="listbox"
          className="absolute right-0 mt-1.5 w-full sm:w-80 max-h-80 overflow-y-auto overscroll-contain rounded-md border border-[#ddd6c8] dark:border-[#2b2924] bg-white dark:bg-[#141412] shadow-xl z-40 divide-y divide-[#eae4d9] dark:divide-[#22201c]"
        >
          {hasDigits ? (
            <p className="px-3.5 py-2.5 text-xs text-slate-500 dark:text-neutral-400">
              Enter an official&apos;s name (e.g., &ldquo;Warren&rdquo; or
              &ldquo;Kemp GA&rdquo;). Use the home page lookup box for ZIP codes
              or addresses.
            </p>
          ) : loading && results.length === 0 ? (
            <p className="px-3.5 py-2.5 text-xs text-slate-500 dark:text-neutral-400">
              Searching public officials…
            </p>
          ) : results.length > 0 ? (
            results.map((item, idx) => {
              const pStyle = getPartyStyle(item.party);
              const isActive = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  id={`${listboxId}-opt-${item.id}`}
                  type="button"
                  role="option"
                  aria-selected={isActive}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    navigateToOfficial(item);
                  }}
                  className={`w-full text-left px-3.5 py-2.5 transition-colors flex items-start justify-between gap-2.5 ${
                    isActive
                      ? "bg-slate-100 dark:bg-[#1a1a20]"
                      : "hover:bg-slate-50 dark:hover:bg-[#15151a]"
                  }`}
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-semibold text-slate-900 dark:text-neutral-100 truncate">
                        {item.full_name}
                      </span>
                      {item.is_incoming && (
                        <span className="rounded border border-amber-300 dark:border-amber-500/35 bg-amber-50 dark:bg-amber-500/15 px-1.5 py-0.2 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                          Incoming
                        </span>
                      )}
                      {item.is_outgoing && (
                        <span className="rounded border border-slate-300 dark:border-neutral-600 bg-slate-100 dark:bg-neutral-800 px-1.5 py-0.2 text-[10px] font-medium text-slate-600 dark:text-neutral-300">
                          Outgoing
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-neutral-400 truncate">
                      {item.role_title} · {item.state_code}
                    </p>
                  </div>

                  {item.party && (
                    <span
                      className={`shrink-0 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${pStyle.badge}`}
                    >
                      <span
                        aria-hidden="true"
                        className={`h-1.5 w-1.5 rounded-full ${pStyle.dot}`}
                      />
                      <span>{item.party}</span>
                    </span>
                  )}
                </button>
              );
            })
          ) : (
            <p className="px-3.5 py-2.5 text-xs text-slate-500 dark:text-neutral-400">
              No matching public officials found for &ldquo;{trimmed}&rdquo;.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
