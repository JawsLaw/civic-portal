import type { ElectionStatus, ElectionType, VotePosition } from "./types";

export function formatShortDate(dateStr: string | null): string {
  if (!dateStr) return "Not listed";
  const parts = dateStr.split("-");
  if (parts.length !== 3) return dateStr;
  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  const dt = new Date(Date.UTC(year, month, day));
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(dt);
}

export function formatTermWindow(
  termStart: string | null,
  termEnd: string | null
): string {
  if (!termStart && !termEnd) return "Term dates not listed";
  if (!termStart && termEnd) return formatMonthYear(termEnd);
  const start = formatMonthYear(termStart!);
  const end = termEnd ? formatMonthYear(termEnd) : "Present";
  return `${start} – ${end}`;
}

function formatMonthYear(dateStr: string): string {
  const parts = dateStr.split("-");
  if (parts.length !== 3) return dateStr;
  const dt = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(dt);
}

export function formatSyncTimestamp(isoString: string | null): string {
  if (!isoString) return "Unavailable";
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) return isoString;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
    timeZoneName: "short",
  }).format(dt);
}

export function formatElectionType(type: ElectionType): string {
  const map: Record<ElectionType, string> = {
    general: "General Election",
    primary: "Primary Election",
    runoff: "Runoff Election",
    special: "Special Election",
  };
  return map[type] ?? type;
}

export function formatElectionStatus(status: ElectionStatus): string {
  const map: Record<ElectionStatus, string> = {
    scheduled: "Scheduled",
    projected: "Projected",
    completed: "Completed",
  };
  return map[status] ?? status;
}

export function formatVotePosition(position: VotePosition): string {
  const map: Record<VotePosition, string> = {
    yea: "Yea",
    nay: "Nay",
    abstain: "Abstain",
    not_voting: "Not Voting",
    present: "Present",
  };
  return map[position] ?? position;
}

export function formatNumber(value: number | null): string {
  if (value == null) return "—";
  return new Intl.NumberFormat("en-US").format(value);
}

export function formatCurrency(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
}

export const SSA_FULL_RETIREMENT_AGE = 67;

export function computeAgeYears(
  birthDate: string | null | undefined,
  asOfDate: Date = new Date()
): number | null {
  if (!birthDate) return null;
  const parts = birthDate.split("-");
  if (parts.length !== 3) return null;
  const bYear = Number(parts[0]);
  const bMonth = Number(parts[1]);
  const bDay = Number(parts[2]);
  if (
    !Number.isInteger(bYear) ||
    !Number.isInteger(bMonth) ||
    !Number.isInteger(bDay) ||
    bYear < 1900 ||
    bMonth < 1 ||
    bMonth > 12 ||
    bDay < 1 ||
    bDay > 31
  ) {
    return null;
  }

  const nowYear = asOfDate.getUTCFullYear();
  const nowMonth = asOfDate.getUTCMonth() + 1;
  const nowDay = asOfDate.getUTCDate();

  let age = nowYear - bYear;
  if (nowMonth < bMonth || (nowMonth === bMonth && nowDay < bDay)) {
    age -= 1;
  }
  return age >= 18 && age <= 120 ? age : null;
}

export function formatRetirementSubtext(age: number | null | undefined): string | null {
  if (age == null || age < SSA_FULL_RETIREMENT_AGE) return null;
  if (age === SSA_FULL_RETIREMENT_AGE) {
    return `At SSA Full Retirement Age (${SSA_FULL_RETIREMENT_AGE})`;
  }
  const yearsPast = age - SSA_FULL_RETIREMENT_AGE;
  return `${yearsPast} ${yearsPast === 1 ? "year" : "years"} past SSA Full Retirement Age (${SSA_FULL_RETIREMENT_AGE})`;
}

export function buildJurisdictionParam(ids: number[]): string {
  return Array.from(new Set(ids.filter((n) => Number.isInteger(n) && n > 0)))
    .sort((a, b) => a - b)
    .join(",");
}

export function parseJurisdictionParam(param: string | null | undefined): number[] {
  if (!param) return [];
  return Array.from(
    new Set(
      param
        .split(",")
        .map((s) => Number.parseInt(s.trim(), 10))
        .filter((n) => Number.isInteger(n) && n > 0 && n < 1_000_000)
    )
  ).sort((a, b) => a - b);
}

/**
 * Normalizes a bill number or URL slug into a compact alphanumeric key
 * (e.g. "H.R. 3123" / "hr-3123" -> "hr3123") for cross-chamber matching.
 */
export function normalizeBillKey(value: string): string {
  return value.replace(/[^a-zA-Z0-9]+/g, "").toLowerCase();
}

/**
 * Converts a bill number (e.g. "H.R. 3123", "S.J.Res. 221") into a clean URL slug
 * (e.g. "hr-3123", "sjres-221").
 */
export function billNumberToSlug(billNumber: string): string {
  return billNumber
    .replace(/\./g, "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function parseOfficialIdsParam(
  param: string | null | undefined,
  maxCount = 6
): number[] {
  if (!param) return [];
  const seen = new Set<number>();
  const ordered: number[] = [];
  for (const part of param.split(",")) {
    const n = Number.parseInt(part.trim(), 10);
    if (Number.isInteger(n) && n > 0 && n < 1_000_000 && !seen.has(n)) {
      seen.add(n);
      ordered.push(n);
      if (ordered.length >= maxCount) break;
    }
  }
  return ordered;
}

export function buildOfficialIdsParam(ids: number[], maxCount = 6): string {
  const seen = new Set<number>();
  const ordered: number[] = [];
  for (const id of ids) {
    if (Number.isInteger(id) && id > 0 && !seen.has(id)) {
      seen.add(id);
      ordered.push(id);
      if (ordered.length >= maxCount) break;
    }
  }
  return ordered.join(",");
}
