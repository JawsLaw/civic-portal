import type { Client } from "pg";

/**
 * CourtListener court IDs for all 50 U.S. State Supreme Courts.
 * Docs: https://www.courtlistener.com/api/rest/v4/courts/
 */
const COURTLISTENER_COURT_BY_STATE: Record<string, string> = {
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

interface CourtListenerCluster {
  id: number;
  case_name?: string;
  case_name_short?: string;
  date_filed?: string;
  judges?: string;
  syllabus?: string;
  headnotes?: string;
  absolute_url?: string;
  citations?: Array<{ volume?: number; reporter?: string; page?: string }>;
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

function formatCitation(
  citations?: Array<{ volume?: number; reporter?: string; page?: string }>
): string | null {
  if (!citations || citations.length === 0) return null;
  const c = citations[0];
  if (c.volume && c.reporter && c.page) {
    return `${c.volume} ${c.reporter} ${c.page}`;
  }
  return null;
}

function cleanSnippet(raw?: string | null): string | null {
  if (!raw) return null;
  const cleaned = raw
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned || cleaned.length < 12) return null;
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
     WHERE j.category = 'state_supreme_court'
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

  for (const [stateCode, justices] of byState.entries()) {
    const courtId = COURTLISTENER_COURT_BY_STATE[stateCode];
    if (!courtId) continue;

    // Fetch up to 2 pages (~40-60 recent published clusters) for this State Supreme Court
    const clusters: CourtListenerCluster[] = [];
    let nextUrl: string | null =
      `https://www.courtlistener.com/api/rest/v4/clusters/?docket__court=${encodeURIComponent(
        courtId
      )}&order_by=-date_filed&date_filed__gte=2020-01-01`;

    for (let page = 0; page < 3 && nextUrl; page++) {
      const res = await fetch(nextUrl, {
        headers: {
          Authorization: `Token ${apiToken}`,
          "User-Agent": "CivicLookupPortal/0.1 (nonpartisan civic lookup)",
          Accept: "application/json",
        },
      });
      if (!res.ok) {
        console.warn(`CourtListener ${stateCode} (${courtId}) HTTP ${res.status}`);
        break;
      }
      const data = (await res.json()) as {
        next?: string | null;
        results?: CourtListenerCluster[];
      };
      clusters.push(...(data.results ?? []));
      nextUrl = data.next ?? null;
      await new Promise((r) => setTimeout(r, 150));
    }

    if (clusters.length === 0) continue;
    statesSynced++;

    // Detect duplicate surnames on the same bench (so we disambiguate with first name)
    const surnameCounts = new Map<string, number>();
    for (const j of justices) {
      surnameCounts.set(j.surname, (surnameCounts.get(j.surname) ?? 0) + 1);
    }

    for (const cl of clusters) {
      const caseName = (cl.case_name ?? cl.case_name_short ?? "").trim();
      const dateFiled = cl.date_filed?.slice(0, 10) ?? "";
      const judgesRaw = (cl.judges ?? "").trim();
      if (!caseName || !/^\d{4}-\d{2}-\d{2}$/.test(dateFiled) || !judgesRaw) {
        continue;
      }

      const judgesLower = judgesRaw.toLowerCase();
      const citation = formatCitation(cl.citations);
      const summary = cleanSnippet(cl.syllabus) ?? cleanSnippet(cl.headnotes);
      const sourceUrl = cl.absolute_url
        ? cl.absolute_url.startsWith("http")
          ? cl.absolute_url
          : `https://www.courtlistener.com${cl.absolute_url}`
        : `https://www.courtlistener.com/opinion/${cl.id}/`;

      for (const j of justices) {
        if (j.termStart && dateFiled < j.termStart) continue;
        if (j.surname.length < 3) continue;

        const surnameRegex = new RegExp(`\\b${j.surname.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
        if (!surnameRegex.test(judgesLower)) continue;

        if ((surnameCounts.get(j.surname) ?? 0) > 1 && j.firstName.length >= 2) {
          if (!judgesLower.includes(j.firstName)) continue;
        }

        const opinionType = /per\s+curiam/i.test(judgesRaw)
          ? "per_curiam"
          : /dissent/i.test(judgesRaw)
            ? "dissent"
            : /concur/i.test(judgesRaw)
              ? "concurrence"
              : "authored";

        await client.query(
          `INSERT INTO judicial_opinions (
             official_id, case_name, date_filed, citation, opinion_type,
             summary, source_url, last_synced_at
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
           ON CONFLICT (official_id, case_name, date_filed)
           DO UPDATE SET
             citation = COALESCE(EXCLUDED.citation, judicial_opinions.citation),
             opinion_type = EXCLUDED.opinion_type,
             summary = COALESCE(EXCLUDED.summary, judicial_opinions.summary),
             source_url = COALESCE(EXCLUDED.source_url, judicial_opinions.source_url),
             last_synced_at = NOW()`,
          [j.id, caseName, dateFiled, citation, opinionType, summary, sourceUrl]
        );

        matchedJustices.add(j.id);
        opinionsUpserted++;
      }
    }
  }

  console.log(
    `✓ Synced Judicial Opinions: ${statesSynced} state courts, ${matchedJustices.size} justices matched, ${opinionsUpserted} opinions upserted.`
  );
  return {
    statesSynced,
    justicesMatched: matchedJustices.size,
    opinionsUpserted,
  };
}
