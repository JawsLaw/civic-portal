import type { Client } from "pg";

/**
 * CourtListener court IDs for SCOTUS + all 50 U.S. State Supreme Courts.
 * Docs: https://www.courtlistener.com/api/rest/v4/courts/
 */
const COURTLISTENER_COURT_BY_STATE: Record<string, string> = {
  US: "scotus",
  AL: "ala", AK: "alaska", AZ: "ariz", AR: "ark", CA: "cal",
  CO: "colo", CT: "conn", DE: "del", FL: "fla", GA: "ga",
  HI: "haw", ID: "idaho", IL: "ill", IN: "ind", IA: "iowa",
  KS: "kan", KY: "ky", LA: "la", ME: "me", MD: "md",
  MA: "mass", MI: "mich", MN: "minn", MS: "miss", MO: "mo",
  MT: "mont", NE: "neb", NV: "nev", NH: "nh", NJ: "nj",
  NM: "nm", NY: "ny", NC: "nc", ND: "nd", OH: "ohio",
  OK: "okla", OR: "or", PA: "pa", RI: "ri", SC: "sc",
  SD: "sd", TN: "tenn", TX: "tex", UT: "utah", VT: "vt",
  VA: "va", WA: "wash", WV: "wva", WI: "wis", WY: "wyo",
};

interface CourtListenerSearchResult {
  cluster_id?: number;
  caseName?: string;
  caseNameFull?: string;
  dateFiled?: string;
  judge?: string;
  syllabus?: string;
  citation?: string[];
  absolute_url?: string;
  opinions?: Array<{ snippet?: string }>;
}

function normalizeSurname(fullName: string): string {
  const cleaned = fullName
    .replace(/,?\s+(?:Jr\.?|Sr\.?|II|III|IV|V)$/i, "")
    .trim();
  const parts = cleaned.split(/\s+/);
  return (parts[parts.length - 1] ?? cleaned).toLowerCase();
}

function normalizeFirstName(fullName: string): string {
  return (fullName.trim().split(/\s+/)[0] ?? "").toLowerCase().replace(/\.$/, "");
}

function cleanSnippet(raw?: string | null): string | null {
  if (!raw) return null;
  const cleaned = raw
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (
    !cleaned ||
    cleaned.length < 20 ||
    /^\(Slip Opinion\)|^PRELIMINARY PRINT/i.test(cleaned)
  ) {
    return null;
  }
  return cleaned.length > 260 ? `${cleaned.slice(0, 257)}...` : cleaned;
}

export async function ingestJudicialOpinions(
  client: Client,
  apiToken: string,
  stateFilter?: Set<string>
): Promise<{ statesSynced: number; justicesMatched: number; opinionsUpserted: number }> {
  const justiceRows = await client.query<{
    id: number;
    full_name: string;
    state_code: string;
    term_start: unknown;
  }>(
    `SELECT o.id, o.full_name, TRIM(j.state_code) AS state_code, o.term_start
     FROM officials o
     JOIN jurisdictions j ON j.id = o.jurisdiction_id
     WHERE j.category IN ('state_supreme_court', 'us_supreme_court')
     ORDER BY TRIM(j.state_code), o.id`
  );

  const byState = new Map<
    string,
    Array<{ id: number; fullName: string; surname: string; firstName: string; termStart: string | null }>
  >();
  for (const r of justiceRows.rows) {
    if (stateFilter && !stateFilter.has(r.state_code)) continue;
    const list = byState.get(r.state_code) ?? [];
    const ts =
      r.term_start instanceof Date
        ? r.term_start.toISOString().slice(0, 10)
        : r.term_start
          ? String(r.term_start).slice(0, 10)
          : null;
    list.push({
      id: Number(r.id),
      fullName: r.full_name,
      surname: normalizeSurname(r.full_name),
      firstName: normalizeFirstName(r.full_name),
      termStart: ts,
    });
    byState.set(r.state_code, list);
  }

  let statesSynced = 0;
  const matchedJustices = new Set<number>();
  let opinionsUpserted = 0;
  let consecutiveRateLimits = 0;

  // Sort US (SCOTUS) first, then states alphabetically
  const orderedEntries = Array.from(byState.entries()).sort(([a], [b]) => {
    if (a === "US") return -1;
    if (b === "US") return 1;
    return a.localeCompare(b);
  });

  for (const [stateCode, justices] of orderedEntries) {
    const courtId = COURTLISTENER_COURT_BY_STATE[stateCode];
    if (!courtId) continue;

    // Query authenticated CourtListener v4 Search index (1 page per state, 2 for SCOTUS — ~52 requests total)
    const results: CourtListenerSearchResult[] = [];
    const maxPages = stateCode === "US" ? 2 : 1;
    let nextUrl: string | null =
      `https://www.courtlistener.com/api/rest/v4/search/?type=o&court=${encodeURIComponent(
        courtId
      )}&order_by=dateFiled+desc&filed_after=2022-01-01`;

    for (let page = 0; page < maxPages && nextUrl; page++) {
      let res: Response | null = null;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          res = await fetch(nextUrl, {
            headers: {
              Authorization: `Token ${apiToken}`,
              "User-Agent": "CivicLookupPortal/0.1 (nonpartisan civic lookup)",
              Accept: "application/json",
            },
            signal: AbortSignal.timeout(20000),
          });
        } catch (err) {
          console.warn(
            `CourtListener ${stateCode} (${courtId}) timeout/error:`,
            (err as Error).message
          );
          res = null;
          break;
        }
        if (res.status === 429 && attempt < 1) {
          const retryAfter = Number(res.headers.get("retry-after")) || 10;
          const waitMs = Math.min(20000, Math.max(4000, retryAfter * 1000));
          await new Promise((r) => setTimeout(r, waitMs));
          continue;
        }
        break;
      }
      if (!res || !res.ok) {
        if (res) {
          console.warn(`CourtListener ${stateCode} (${courtId}) HTTP ${res.status}`);
          if (res.status === 429) {
            consecutiveRateLimits++;
          }
        }
        break;
      }
      consecutiveRateLimits = 0;
      const data = (await res.json()) as {
        next?: string | null;
        results?: CourtListenerSearchResult[];
      };
      results.push(...(data.results ?? []));
      nextUrl = data.next ?? null;
      await new Promise((r) => setTimeout(r, 400));
    }

    if (consecutiveRateLimits >= 3) {
      console.warn("CourtListener rate limit reached; stopping early so partial progress is preserved cleanly.");
      break;
    }

    if (results.length === 0) continue;
    statesSynced++;

    // Detect duplicate surnames on the same bench (so we disambiguate with first name)
    const surnameCounts = new Map<string, number>();
    for (const j of justices) {
      surnameCounts.set(j.surname, (surnameCounts.get(j.surname) ?? 0) + 1);
    }

    const rowsToInsert: Array<
      [number, string, string, string | null, string, string | null, string]
    > = [];
    const seenKeys = new Set<string>();

    for (const item of results) {
      const caseName = (item.caseName ?? item.caseNameFull ?? "").trim();
      const dateFiled = item.dateFiled?.slice(0, 10) ?? "";
      const judgesRaw = (item.judge ?? "").trim();
      if (!caseName || !/^\d{4}-\d{2}-\d{2}$/.test(dateFiled) || !judgesRaw) {
        continue;
      }

      const judgesLower = judgesRaw.toLowerCase();
      const citation =
        Array.isArray(item.citation) && item.citation.length > 0
          ? String(item.citation[0]).trim() || null
          : null;
      const summary =
        cleanSnippet(item.syllabus) ??
        cleanSnippet(item.opinions?.[0]?.snippet);
      const sourceUrl = item.absolute_url
        ? item.absolute_url.startsWith("http")
          ? item.absolute_url
          : `https://www.courtlistener.com${item.absolute_url}`
        : item.cluster_id
          ? `https://www.courtlistener.com/opinion/${item.cluster_id}/`
          : "https://www.courtlistener.com/";

      for (const j of justices) {
        if (j.termStart && dateFiled < j.termStart) continue;
        if (j.surname.length < 3) continue;

        const surnameRegex = new RegExp(
          `\\b${j.surname.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`,
          "i"
        );
        if (!surnameRegex.test(judgesLower)) continue;

        if ((surnameCounts.get(j.surname) ?? 0) > 1 && j.firstName.length >= 2) {
          if (!judgesLower.includes(j.firstName)) continue;
        }

        const dedupeKey = `${j.id}|${caseName}|${dateFiled}`;
        if (seenKeys.has(dedupeKey)) continue;
        seenKeys.add(dedupeKey);

        const opinionType = /per\s+curiam/i.test(judgesRaw)
          ? "per_curiam"
          : /dissent/i.test(judgesRaw)
            ? "dissent"
            : /concur/i.test(judgesRaw)
              ? "concurrence"
              : "authored";

        rowsToInsert.push([
          j.id,
          caseName,
          dateFiled,
          citation,
          opinionType,
          summary,
          sourceUrl,
        ]);
        matchedJustices.add(j.id);
      }
    }

    if (rowsToInsert.length > 0) {
      const vals: string[] = [];
      const params: unknown[] = [];
      rowsToInsert.forEach((r, idx) => {
        const b = idx * 7;
        vals.push(
          `($${b + 1}, $${b + 2}, $${b + 3}, $${b + 4}, $${b + 5}, $${b + 6}, $${b + 7}, NOW())`
        );
        params.push(...r);
      });
      await client.query(
        `INSERT INTO judicial_opinions (
           official_id, case_name, date_filed, citation, opinion_type,
           summary, source_url, last_synced_at
         ) VALUES ${vals.join(", ")}
         ON CONFLICT (official_id, case_name, date_filed)
         DO UPDATE SET
           citation = COALESCE(EXCLUDED.citation, judicial_opinions.citation),
           opinion_type = EXCLUDED.opinion_type,
           summary = COALESCE(EXCLUDED.summary, judicial_opinions.summary),
           source_url = COALESCE(EXCLUDED.source_url, judicial_opinions.source_url),
           last_synced_at = NOW()`,
        params
      );
      opinionsUpserted += rowsToInsert.length;
    }
    console.log(
      `  [${stateCode}] ${courtId}: ${results.length} results -> ${rowsToInsert.length} opinions`
    );
  }

  console.log(
    `✓ Synced Judicial Opinions: ${statesSynced} courts, ${matchedJustices.size} justices matched, ${opinionsUpserted} opinions upserted.`
  );
  return {
    statesSynced,
    justicesMatched: matchedJustices.size,
    opinionsUpserted,
  };
}

/**
 * Targeted per-justice CourtListener pass for sitting justices who currently have 0 opinions
 * in `judicial_opinions` (e.g. justices who didn't author one of the 20 newest cases on their court).
 */
export async function ingestPerJusticeOpinions(
  client: Client,
  apiToken: string,
  stateFilter?: Set<string>,
  maxJustices = 120
): Promise<{ justicesQueried: number; justicesMatched: number; opinionsUpserted: number }> {
  const missingRows = await client.query<{
    id: number;
    full_name: string;
    state_code: string;
    term_start: unknown;
  }>(
    `SELECT o.id, o.full_name, TRIM(j.state_code) AS state_code, o.term_start
     FROM officials o
     JOIN jurisdictions j ON j.id = o.jurisdiction_id
     WHERE j.category IN ('state_supreme_court', 'us_supreme_court')
       AND NOT EXISTS (
         SELECT 1 FROM judicial_opinions jo WHERE jo.official_id = o.id
       )
     ORDER BY CASE WHEN TRIM(j.state_code) = 'IL' THEN 0 ELSE 1 END, TRIM(j.state_code), o.id`
  );

  const targets = missingRows.rows
    .filter((r) => !stateFilter || stateFilter.has(r.state_code))
    .slice(0, maxJustices);

  let justicesQueried = 0;
  let justicesMatched = 0;
  let opinionsUpserted = 0;
  let consecutiveErrors = 0;

  for (const r of targets) {
    const courtId = COURTLISTENER_COURT_BY_STATE[r.state_code];
    if (!courtId) continue;

    const surname = normalizeSurname(r.full_name);
    if (surname.length < 3) continue;
    const termStart =
      r.term_start instanceof Date
        ? r.term_start.toISOString().slice(0, 10)
        : r.term_start
          ? String(r.term_start).slice(0, 10)
          : null;

    const url = `https://www.courtlistener.com/api/rest/v4/search/?type=o&court=${encodeURIComponent(
      courtId
    )}&judge=${encodeURIComponent(surname)}&order_by=dateFiled+desc&filed_after=2018-01-01`;

    justicesQueried++;
    let res: Response | null = null;
    try {
      res = await fetch(url, {
        headers: {
          Authorization: `Token ${apiToken}`,
          "User-Agent": "CivicLookupPortal/0.1 (nonpartisan civic lookup)",
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(18000),
      });
    } catch {
      consecutiveErrors++;
      if (consecutiveErrors >= 6) {
        console.warn("CourtListener per-justice pass stopped early due to repeated timeouts.");
        break;
      }
      continue;
    }

    if (res.status === 429) {
      consecutiveErrors++;
      if (consecutiveErrors >= 3) {
        console.warn("CourtListener rate limit reached; stopping per-justice pass cleanly.");
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 6000));
      continue;
    }
    if (!res.ok) {
      consecutiveErrors++;
      continue;
    }
    consecutiveErrors = 0;

    const data = (await res.json()) as { results?: CourtListenerSearchResult[] };
    const surnameRegex = new RegExp(
      `\\b${surname.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`,
      "i"
    );

    const rowsToInsert: Array<
      [number, string, string, string | null, string, string | null, string]
    > = [];
    const seenKeys = new Set<string>();

    for (const item of data.results ?? []) {
      const caseName = (item.caseName ?? item.caseNameFull ?? "").trim();
      const dateFiled = item.dateFiled?.slice(0, 10) ?? "";
      const judgesRaw = (item.judge ?? "").trim();
      if (!caseName || !/^\d{4}-\d{2}-\d{2}$/.test(dateFiled) || !judgesRaw) continue;
      if (termStart && dateFiled < termStart) continue;
      if (!surnameRegex.test(judgesRaw)) continue;

      const dedupeKey = `${r.id}|${caseName}|${dateFiled}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);

      const citation =
        Array.isArray(item.citation) && item.citation.length > 0
          ? String(item.citation[0]).trim() || null
          : null;
      const summary =
        cleanSnippet(item.syllabus) ?? cleanSnippet(item.opinions?.[0]?.snippet);
      const sourceUrl = item.absolute_url
        ? item.absolute_url.startsWith("http")
          ? item.absolute_url
          : `https://www.courtlistener.com${item.absolute_url}`
        : item.cluster_id
          ? `https://www.courtlistener.com/opinion/${item.cluster_id}/`
          : "https://www.courtlistener.com/";
      const opinionType = /per\s+curiam/i.test(judgesRaw)
        ? "per_curiam"
        : /dissent/i.test(judgesRaw)
          ? "dissent"
          : /concur/i.test(judgesRaw)
            ? "concurrence"
            : "authored";

      rowsToInsert.push([
        Number(r.id),
        caseName,
        dateFiled,
        citation,
        opinionType,
        summary,
        sourceUrl,
      ]);
      if (rowsToInsert.length >= 10) break;
    }

    if (rowsToInsert.length > 0) {
      const vals: string[] = [];
      const params: unknown[] = [];
      rowsToInsert.forEach((row, idx) => {
        const b = idx * 7;
        vals.push(
          `($${b + 1}, $${b + 2}, $${b + 3}, $${b + 4}, $${b + 5}, $${b + 6}, $${b + 7}, NOW())`
        );
        params.push(...row);
      });
      await client.query(
        `INSERT INTO judicial_opinions (
           official_id, case_name, date_filed, citation, opinion_type,
           summary, source_url, last_synced_at
         ) VALUES ${vals.join(", ")}
         ON CONFLICT (official_id, case_name, date_filed)
         DO UPDATE SET
           citation = COALESCE(EXCLUDED.citation, judicial_opinions.citation),
           opinion_type = EXCLUDED.opinion_type,
           summary = COALESCE(EXCLUDED.summary, judicial_opinions.summary),
           source_url = COALESCE(EXCLUDED.source_url, judicial_opinions.source_url),
           last_synced_at = NOW()`,
        params
      );
      justicesMatched++;
      opinionsUpserted += rowsToInsert.length;
      console.log(`  [${r.state_code}] ${r.full_name}: +${rowsToInsert.length} opinions`);
    }

    await new Promise((resolve) => setTimeout(resolve, 1500));
  }

  console.log(
    `✓ Per-justice CourtListener sync: ${justicesQueried} queried, ${justicesMatched} newly matched, ${opinionsUpserted} opinions added.`
  );
  return { justicesQueried, justicesMatched, opinionsUpserted };
}
