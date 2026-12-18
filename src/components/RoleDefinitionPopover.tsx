"use client";

import { useEffect, useId, useRef, useState } from "react";
import { HelpCircle, X } from "lucide-react";
import { getRoleDefinition } from "@/lib/role-glossary";

interface RoleDefinitionPopoverProps {
  category: string;
  roleTitle: string;
  stateCode?: string | null;
  governanceNote?: string | null;
  suffixText?: string | null;
  size?: "card" | "profile";
}

export function RoleDefinitionPopover({
  category,
  roleTitle,
  stateCode,
  governanceNote,
  suffixText,
  size = "card",
}: RoleDefinitionPopoverProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const dialogId = useId();
  const definition = getRoleDefinition(
    category,
    roleTitle,
    stateCode,
    governanceNote
  );

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
    };
    const handlePointerDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handlePointerDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handlePointerDown);
    };
  }, [open]);

  const textClass =
    size === "profile"
      ? "text-base font-medium leading-snug text-[#4c4942] dark:text-[#b8b3a8]"
      : "text-xs sm:text-[13px] font-medium leading-snug text-[#4c4942] dark:text-[#b8b3a8]";

  if (!definition) {
    return (
      <p className={`${textClass} break-words`}>
        {suffixText ? `${roleTitle} · ${suffixText}` : roleTitle}
      </p>
    );
  }

  return (
    <div ref={containerRef} className="min-w-0">
      <div className={`${textClass} flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 break-words`}>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={dialogId}
          aria-label={`${roleTitle} — click to see what this office does`}
          onClick={() => setOpen((prev) => !prev)}
          className="inline-flex items-center gap-1.5 text-left border-b border-dashed border-[#9c968b]/80 dark:border-[#8a857b]/80 hover:border-[#0f5257] dark:hover:border-amber-400 hover:text-[#0f5257] dark:hover:text-amber-300 transition-colors cursor-pointer break-words"
        >
          <span>{roleTitle}</span>
          <HelpCircle
            className={`${
              size === "profile" ? "h-4 w-4" : "h-3.5 w-3.5"
            } shrink-0 text-[#6f6a60] dark:text-[#9c968b]`}
            aria-hidden="true"
          />
        </button>
        {suffixText && (
          <span className="text-[#6f6a60] dark:text-[#9c968b]">
            · {suffixText}
          </span>
        )}
      </div>

      {open && (
        <div
          id={dialogId}
          role="region"
          aria-label={`About ${definition.heading}`}
          className="mt-2.5 rounded-md border border-[#b6d8da] dark:border-amber-500/35 bg-[#faf8f4] dark:bg-[#1c1b18] p-3.5 shadow-md space-y-2 text-xs text-[#4c4942] dark:text-[#b8b3a8] max-w-xl"
        >
          <div className="flex items-start justify-between gap-2">
            <p className="font-semibold text-[#1a1916] dark:text-[#f5f3ee] leading-snug">
              {definition.heading} — What this office does
            </p>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close role definition"
              className="inline-flex items-center justify-center rounded p-0.5 text-[#6f6a60] dark:text-[#9c968b] hover:text-[#1a1916] dark:hover:text-[#f5f3ee] hover:bg-[#f3efe7] dark:hover:bg-[#2b2924] transition-colors cursor-pointer shrink-0"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          <p className="leading-relaxed text-[#4c4942] dark:text-[#b8b3a8]">
            {definition.summary}
          </p>
          <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-neutral-200">
            {definition.responsibilities.map((item) => (
              <li key={item} className="leading-relaxed">
                {item}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
