/**
 * Determines exact historical federal incumbency from `unitedstates/congress-legislators`
 * (`legislators-current.json` + `legislators-historical.json`) and provides clean name/party formatting.
 */

interface LegislatorTerm {
  type: "sen" | "rep";
  start: string;
  end: string;
  state: string;
  district?: number;
}

interface LegislatorEntry {
  name: {
    first?: string;
    last?: string;
    official_full?: string;
  };
  terms: LegislatorTerm[];
}

export interface FederalIncumbentIndex {
  /**
   * Returns the list of officeholder names holding the given seat on `electionDate` (YYYY-MM-DD).
   * For `us_house`, pass `district` (0 for at-large). For `us_senate`, omit `district`.
   */
  getSeatHoldersOnDate(
    stateAbbr: string,
    type: "sen" | "rep",
    electionDate: string,
    district?: number
  ): string[];
}

export function normalizeNameTokens(name: string): string[] {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\b(jr|sr|ii|iii|iv)\b\.?/g, "")
    .replace(/[^a-z\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2);
}

export function matchesPersonName(
  candidateName: string,
  targetFullName: string,
  allowLastNameOnly = false
): boolean {
  const candTokens = normalizeNameTokens(candidateName);
  const offTokens = normalizeNameTokens(targetFullName);
  if (candTokens.length === 0 || offTokens.length === 0) return false;
  const offLast = offTokens[offTokens.length - 1];
  const offFirst = offTokens[0];
  if (!candTokens.includes(offLast)) return false;
  if (candTokens.length === 1 && allowLastNameOnly) return true;
  if (
    candTokens.some(
      (t) =>
        t === offFirst ||
        (t.length >= 3 && offFirst.startsWith(t.slice(0, 3))) ||
        (offFirst.length >= 3 && t.startsWith(offFirst.slice(0, 3)))
    )
  ) {
    return true;
  }
  return allowLastNameOnly;
}

export function formatCandidateName(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, " ");
  if (!cleaned) return "";
  // Handle "LAST, FIRST" format
  const reordered = cleaned.includes(",")
    ? cleaned
        .split(",")
        .map((p) => p.trim())
        .filter(Boolean)
        .reverse()
        .join(" ")
    : cleaned;

  return reordered
    .toLowerCase()
    .split(" ")
    .map((word) => {
      if (!word) return "";
      if (/^(ii|iii|iv|vi)$/.test(word)) return word.toUpperCase();
      if (/^(jr|sr)\.?$/.test(word)) return word[0].toUpperCase() + word.slice(1).replace(/\.?$/, ".");
      if (word.startsWith("mc") && word.length > 3) {
        return "Mc" + word[2].toUpperCase() + word.slice(3);
      }
      if (word.includes("'")) {
        return word
          .split("'")
          .map((p) => (p ? p[0].toUpperCase() + p.slice(1) : ""))
          .join("'");
      }
      if (word.includes("-")) {
        return word
          .split("-")
          .map((p) => (p ? p[0].toUpperCase() + p.slice(1) : ""))
          .join("-");
      }
      return word[0].toUpperCase() + word.slice(1);
    })
    .join(" ");
}

export function normalizePartyLabel(raw: string | undefined): string | null {
  if (!raw) return null;
  const u = raw.trim().toUpperCase();
  if (!u || u === "NA" || u === "NONE") return null;
  if (u === "DEMOCRAT" || u === "DEMOCRATIC" || u === "DEM" || u === "D" || u === "DEMOCRATIC-FARMER-LABOR") {
    return "Democratic";
  }
  if (u === "REPUBLICAN" || u === "REP" || u === "R" || u === "GOP") {
    return "Republican";
  }
  if (u.includes("LIBERTARIAN")) return "Libertarian";
  if (u.includes("GREEN")) return "Green";
  if (u.includes("INDEPENDENT")) return "Independent";
  if (u.includes("NONPARTISAN") || u === "NP") return "Nonpartisan";
  if (u.includes("WORKING FAMILIES")) return "Working Families";
  if (u.includes("CONSERVATIVE")) return "Conservative";
  if (u.includes("CONSTITUTION")) return "Constitution";
  if (u === "OTHER") return "Other";
  return formatCandidateName(raw);
}

export async function loadFederalIncumbentIndex(): Promise<FederalIncumbentIndex> {
  const urls = [
    "https://unitedstates.github.io/congress-legislators/legislators-current.json",
    "https://unitedstates.github.io/congress-legislators/legislators-historical.json",
  ];

  const termsBySeat = new Map<
    string,
    Array<{ name: string; start: string; end: string }>
  >();

  await Promise.all(
    urls.map(async (url) => {
      try {
        const res = await fetch(url, {
          headers: { "User-Agent": "civic-portal-prealpha-ingest/0.1" },
        });
        if (!res.ok) return;
        const list = (await res.json()) as LegislatorEntry[];
        for (const leg of list) {
          const fullName =
            leg.name.official_full?.trim() ||
            `${leg.name.first ?? ""} ${leg.name.last ?? ""}`.trim();
          if (!fullName) continue;
          for (const t of leg.terms) {
            // Only need terms overlapping 2017+ for recent election incumbency
            if (!t.end || t.end < "2017-01-01") continue;
            const st = t.state.toUpperCase();
            const seatKey =
              t.type === "sen"
                ? `${st}|sen`
                : `${st}|rep|${t.district ?? 0}`;
            const arr = termsBySeat.get(seatKey) ?? [];
            arr.push({ name: fullName, start: t.start, end: t.end });
            termsBySeat.set(seatKey, arr);
          }
        }
      } catch {
        // Non-fatal fallback
      }
    })
  );

  return {
    getSeatHoldersOnDate(stateAbbr, type, electionDate, district) {
      const st = stateAbbr.toUpperCase();
      const seatKey =
        type === "sen" ? `${st}|sen` : `${st}|rep|${district ?? 0}`;
      const rows = termsBySeat.get(seatKey) ?? [];
      const holders = new Set<string>();
      for (const r of rows) {
        if (r.start < electionDate && r.end >= electionDate) {
          holders.add(r.name);
        }
      }
      return Array.from(holders);
    },
  };
}
