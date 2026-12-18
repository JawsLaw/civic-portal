"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Monitor, Moon, Sun } from "lucide-react";

type ThemePreference = "light" | "dark" | "system";

const STORAGE_KEY = "civic_portal_theme";

function applyThemePreference(pref: ThemePreference) {
  const root = document.documentElement;
  const prefersDark =
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(prefers-color-scheme: dark)").matches;

  if (pref === "dark") {
    root.setAttribute("data-theme", "dark");
    root.classList.add("dark");
  } else if (pref === "light") {
    root.setAttribute("data-theme", "light");
    root.classList.remove("dark");
  } else {
    root.removeAttribute("data-theme");
    root.classList.toggle("dark", prefersDark);
  }
}

const THEME_OPTIONS: Array<{
  value: ThemePreference;
  label: string;
  icon: typeof Sun;
}> = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

export function ThemeToggle() {
  const [preference, setPreference] = useState<ThemePreference>("system");
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let initial: ThemePreference = "system";
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored === "light" || stored === "dark" || stored === "system") {
        initial = stored;
      }
    } catch {
      // Ignore storage restrictions
    }
    setPreference(initial);
    applyThemePreference(initial);
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const handleSystemChange = () => {
      if (preference === "system") {
        applyThemePreference("system");
      }
    };
    media.addEventListener("change", handleSystemChange);
    return () => media.removeEventListener("change", handleSystemChange);
  }, [mounted, preference]);

  // Close popover on click-outside or Escape
  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  const handleSelect = (next: ThemePreference) => {
    setPreference(next);
    applyThemePreference(next);
    setOpen(false);
    try {
      if (next === "system") {
        window.localStorage.removeItem(STORAGE_KEY);
      } else {
        window.localStorage.setItem(STORAGE_KEY, next);
      }
    } catch {
      // Ignore storage restrictions
    }
  };

  const activePref: ThemePreference = mounted ? preference : "system";
  const ActiveIcon =
    activePref === "light" ? Sun : activePref === "dark" ? Moon : Monitor;
  const activeLabel =
    activePref === "light"
      ? "Light"
      : activePref === "dark"
        ? "Dark"
        : "System";

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Appearance theme: ${activeLabel}. Click to change (stored locally in browser only).`}
        title={`Theme: ${activeLabel} (saved locally in browser only)`}
        className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#ddd6c8] dark:border-[#2b2924] bg-[#f3efe7]/70 dark:bg-[#1c1b18] text-[#4c4942] dark:text-[#f5f3ee] hover:border-[#b8b0a0] dark:hover:border-[#3e3b34] hover:bg-[#f3efe7] dark:hover:bg-[#24221e] transition-colors"
      >
        <ActiveIcon className="h-4 w-4" aria-hidden="true" />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Appearance theme"
          className="absolute right-0 mt-1.5 w-36 rounded-md border border-[#ddd6c8] dark:border-[#2b2924] bg-white dark:bg-[#141412] p-1 shadow-xl z-40"
        >
          {THEME_OPTIONS.map(({ value, label, icon: Icon }) => {
            const selected = activePref === value;
            return (
              <button
                key={value}
                type="button"
                role="menuitemradio"
                aria-checked={selected}
                onClick={() => handleSelect(value)}
                className={`w-full flex items-center justify-between gap-2 rounded px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  selected
                    ? "bg-[#f3efe7] dark:bg-[#1c1b18] text-[#1a1916] dark:text-[#f5f3ee]"
                    : "text-[#4c4942] dark:text-[#b8b3a8] hover:bg-[#faf8f4] dark:hover:bg-[#1c1b18]/70"
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{label}</span>
                </span>
                {selected && (
                  <Check
                    className="h-3.5 w-3.5 text-[#0f5257] dark:text-amber-400"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
