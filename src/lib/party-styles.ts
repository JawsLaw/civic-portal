import type { VotePosition } from "./types";

export interface PartyStyleTokens {
  /** Subtle, immediately identifiable pill styling for party badges */
  badge: string;
  /** Small status dot next to party label */
  dot: string;
  /** Thin 2px top accent hairline on cards and detail headers */
  topBorder: string;
  /** Ultra-subtle top ambient sheen inside cards in dark mode */
  cardGlow: string;
  /** Progress bar fill for Past Election Performance vote share */
  barFill: string;
  /** Subtle hover border accent */
  hoverBorder: string;
}

const DEMOCRATIC_TOKENS: PartyStyleTokens = {
  badge:
    "border-blue-300 bg-blue-100/85 text-blue-900 dark:border-blue-400/40 dark:bg-blue-500/20 dark:text-blue-200",
  dot: "bg-blue-600 dark:bg-blue-400",
  topBorder:
    "bg-gradient-to-r from-blue-500/80 via-blue-400/40 to-transparent dark:from-blue-400/70 dark:via-blue-500/25 dark:to-transparent",
  cardGlow:
    "dark:bg-[radial-gradient(ellipse_at_top_left,rgba(59,130,246,0.09),transparent_55%)]",
  barFill: "bg-blue-600 dark:bg-blue-400",
  hoverBorder: "hover:border-blue-300 dark:hover:border-blue-400/50",
};

const REPUBLICAN_TOKENS: PartyStyleTokens = {
  badge:
    "border-red-300 bg-red-100/85 text-red-900 dark:border-red-400/40 dark:bg-red-500/20 dark:text-red-200",
  dot: "bg-red-600 dark:bg-red-400",
  topBorder:
    "bg-gradient-to-r from-red-500/80 via-red-400/40 to-transparent dark:from-red-400/70 dark:via-red-500/25 dark:to-transparent",
  cardGlow:
    "dark:bg-[radial-gradient(ellipse_at_top_left,rgba(239,68,68,0.09),transparent_55%)]",
  barFill: "bg-red-600 dark:bg-red-400",
  hoverBorder: "hover:border-red-300 dark:hover:border-red-400/50",
};

const GREEN_TOKENS: PartyStyleTokens = {
  badge:
    "border-emerald-300 bg-emerald-100/85 text-emerald-900 dark:border-emerald-400/40 dark:bg-emerald-500/20 dark:text-emerald-200",
  dot: "bg-emerald-600 dark:bg-emerald-400",
  topBorder:
    "bg-gradient-to-r from-emerald-500/80 via-emerald-400/40 to-transparent dark:from-emerald-400/70 dark:via-emerald-500/25 dark:to-transparent",
  cardGlow:
    "dark:bg-[radial-gradient(ellipse_at_top_left,rgba(16,185,129,0.09),transparent_55%)]",
  barFill: "bg-emerald-600 dark:bg-emerald-400",
  hoverBorder: "hover:border-emerald-300 dark:hover:border-emerald-400/50",
};

const LIBERTARIAN_TOKENS: PartyStyleTokens = {
  badge:
    "border-amber-300 bg-amber-100/85 text-amber-900 dark:border-amber-400/40 dark:bg-amber-500/20 dark:text-amber-200",
  dot: "bg-amber-600 dark:bg-amber-400",
  topBorder:
    "bg-gradient-to-r from-amber-500/80 via-amber-400/40 to-transparent dark:from-amber-400/70 dark:via-amber-500/25 dark:to-transparent",
  cardGlow:
    "dark:bg-[radial-gradient(ellipse_at_top_left,rgba(245,158,11,0.09),transparent_55%)]",
  barFill: "bg-amber-500 dark:bg-amber-400",
  hoverBorder: "hover:border-amber-300 dark:hover:border-amber-400/50",
};

const INDEPENDENT_TOKENS: PartyStyleTokens = {
  badge:
    "border-purple-300 bg-purple-100/85 text-purple-900 dark:border-purple-400/40 dark:bg-purple-500/20 dark:text-purple-200",
  dot: "bg-purple-600 dark:bg-purple-400",
  topBorder:
    "bg-gradient-to-r from-purple-500/80 via-purple-400/40 to-transparent dark:from-purple-400/70 dark:via-purple-500/25 dark:to-transparent",
  cardGlow:
    "dark:bg-[radial-gradient(ellipse_at_top_left,rgba(168,85,247,0.10),transparent_55%)]",
  barFill: "bg-purple-600 dark:bg-purple-400",
  hoverBorder: "hover:border-purple-300 dark:hover:border-purple-400/50",
};

const PROGRESSIVE_WFP_TOKENS: PartyStyleTokens = {
  badge:
    "border-indigo-300 bg-indigo-100/85 text-indigo-900 dark:border-indigo-400/40 dark:bg-indigo-500/20 dark:text-indigo-200",
  dot: "bg-indigo-600 dark:bg-indigo-400",
  topBorder:
    "bg-gradient-to-r from-indigo-500/80 via-indigo-400/40 to-transparent dark:from-indigo-400/70 dark:via-indigo-500/25 dark:to-transparent",
  cardGlow:
    "dark:bg-[radial-gradient(ellipse_at_top_left,rgba(99,102,241,0.09),transparent_55%)]",
  barFill: "bg-indigo-600 dark:bg-indigo-400",
  hoverBorder: "hover:border-indigo-300 dark:hover:border-indigo-400/50",
};

const CONSTITUTION_TOKENS: PartyStyleTokens = {
  badge:
    "border-orange-300 bg-orange-100/85 text-orange-900 dark:border-orange-400/40 dark:bg-orange-500/20 dark:text-orange-200",
  dot: "bg-orange-600 dark:bg-orange-400",
  topBorder:
    "bg-gradient-to-r from-orange-500/80 via-orange-400/40 to-transparent dark:from-orange-400/70 dark:via-orange-500/25 dark:to-transparent",
  cardGlow:
    "dark:bg-[radial-gradient(ellipse_at_top_left,rgba(249,115,22,0.09),transparent_55%)]",
  barFill: "bg-orange-600 dark:bg-orange-400",
  hoverBorder: "hover:border-orange-300 dark:hover:border-orange-400/50",
};

const NONPARTISAN_TOKENS: PartyStyleTokens = {
  badge:
    "border-stone-300 bg-stone-100/90 text-stone-800 dark:border-stone-500/35 dark:bg-stone-500/15 dark:text-stone-200",
  dot: "bg-stone-500 dark:bg-stone-400",
  topBorder:
    "bg-gradient-to-r from-stone-400/70 via-stone-300/35 to-transparent dark:from-stone-400/50 dark:via-stone-500/20 dark:to-transparent",
  cardGlow:
    "dark:bg-[radial-gradient(ellipse_at_top_left,rgba(168,162,158,0.06),transparent_55%)]",
  barFill: "bg-stone-500 dark:bg-stone-400",
  hoverBorder: "hover:border-stone-400 dark:hover:border-stone-500/50",
};

export function getPartyStyle(party: string | null | undefined): PartyStyleTokens {
  const p = (party ?? "").trim().toLowerCase();
  if (p.includes("democrat") || p === "dem" || p === "d" || p === "dfl") {
    return DEMOCRATIC_TOKENS;
  }
  if (p.includes("republican") || p === "rep" || p === "gop" || p === "r") {
    return REPUBLICAN_TOKENS;
  }
  if (p.includes("green") || p === "g") {
    return GREEN_TOKENS;
  }
  if (p.includes("libertarian") || p === "lib" || p === "l") {
    return LIBERTARIAN_TOKENS;
  }
  if (
    p.includes("independent") ||
    p.includes("unaffiliated") ||
    p.includes("no party") ||
    p === "ind" ||
    p === "i"
  ) {
    return INDEPENDENT_TOKENS;
  }
  if (
    p.includes("working families") ||
    p.includes("progressive") ||
    p.includes("forward") ||
    p.includes("peace and freedom")
  ) {
    return PROGRESSIVE_WFP_TOKENS;
  }
  if (
    p.includes("constitution") ||
    p.includes("conservative") ||
    p.includes("reform")
  ) {
    return CONSTITUTION_TOKENS;
  }
  return NONPARTISAN_TOKENS;
}

export function getVotePositionBadgeStyle(position: VotePosition): string {
  switch (position) {
    case "yea":
      return "border-emerald-300 bg-emerald-100/80 text-emerald-900 dark:border-emerald-400/40 dark:bg-emerald-500/20 dark:text-emerald-200";
    case "nay":
      return "border-rose-300 bg-rose-100/80 text-rose-900 dark:border-rose-400/40 dark:bg-rose-500/20 dark:text-rose-200";
    case "present":
    case "abstain":
      return "border-amber-300 bg-amber-100/80 text-amber-900 dark:border-amber-400/40 dark:bg-amber-500/20 dark:text-amber-200";
    default:
      return "border-slate-300 bg-slate-100 text-slate-700 dark:border-neutral-700 dark:bg-neutral-800/80 dark:text-neutral-300";
  }
}
