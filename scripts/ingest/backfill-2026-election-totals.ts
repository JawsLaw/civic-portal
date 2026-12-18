import { Client } from "pg";
import { getDirectDatabaseUrl, loadLocalEnvFiles } from "./load-env";
import { matchesPersonName } from "./incumbency";

const WIKI_USER_AGENT =
  "CivicLookupPortal/0.1 (https://civic-portal-eta.vercel.app; nonpartisan civic lookup)";

function stripWiki(raw: string): string {
  return raw
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, "")
    .replace(/<ref[^>]*\/>/gi, "")
    .replace(/\[\[(?:[^|\]]+\|)?([^\]]+)\]\]/g, "$1")
    .replace(/'''?/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\{\{[^}]+\}\}/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

interface ParsedCandResult {
  name: string;
  votes: number | null;
  pct: number | null;
}

function parseDistrictInfoboxes(wikitext: string): Map<number, ParsedCandResult[]> {
  const out = new Map<number, ParsedCandResult[]>();
  const sections = wikitext.split(/\n==\s*District\s+(\d+)\s*==/i);
  for (let i = 1; i + 1 < sections.length; i += 2) {
    const distNum = Number.parseInt(sections[i], 10);
    const body = sections[i + 1] ?? "";
    const infoboxMatch = body.match(/\{\{Infobox election[\s\S]*?\n\}\}/i);
    if (!infoboxMatch) continue;
    const box = infoboxMatch[0];

    const cands: ParsedCandResult[] = [];
    for (let k = 1; k <= 4; k++) {
      const nameRaw =
        box.match(new RegExp(`^\\|\\s*(?:candidate|nominee)${k}\\s*=\\s*(.+)$`, "im"))?.[1] ??
        "";
      const name = stripWiki(nameRaw);
      if (!name || name.length < 3) continue;

      // Support standard popular_voteK / percentageK AND Louisiana 2-round 2dataK runoff lines
      const votesRaw =
        box.match(new RegExp(`^\\|\\s*popular_vote${k}\\s*=\\s*(.+)$`, "im"))?.[1] ?? "";
      const pctRaw =
        box.match(new RegExp(`^\\|\\s*percentage${k}\\s*=\\s*(.+)$`, "im"))?.[1] ?? "";
      const runoffRaw =
        box.match(new RegExp(`^\\|\\s*2data${k}\\s*=\\s*(.+)$`, "im"))?.[1] ?? "";

      let votes: number | null = null;
      let pct: number | null = null;

      if (votesRaw) {
        const vm = stripWiki(votesRaw).replace(/,/g, "").match(/\b(\d{3,7})\b/);
        if (vm) votes = Number.parseInt(vm[1], 10);
      }
      if (pctRaw) {
        const pm = stripWiki(pctRaw).match(/(\d{1,3}(?:\.\d{1,2})?)%/);
        if (pm) pct = Number.parseFloat(pm[1]);
      }
      if (runoffRaw && (votes == null || pct == null)) {
        const cleaned = stripWiki(runoffRaw);
        const vm = cleaned.replace(/,/g, "").match(/\b(\d{3,7})\b/);
        const pm = cleaned.match(/(\d{1,3}(?:\.\d{1,2})?)%/);
        if (vm && votes == null) votes = Number.parseInt(vm[1], 10);
        if (pm && pct == null) pct = Number.parseFloat(pm[1]);
      }

      if (votes != null || pct != null) {
        cands.push({ name, votes, pct });
      }
    }

    if (cands.length > 0) {
      out.set(distNum, cands);
    }
  }
  return out;
}

async function fetchWikiText(titles: string[]): Promise<Record<string, string>> {
  const url = `https://en.wikipedia.org/w/api.php?action=query&prop=revisions&rvprop=content&rvslots=main&redirects=1&format=json&titles=${encodeURIComponent(
    titles.join("|")
  )}`;
  const res = await fetch(url, { headers: { "User-Agent": WIKI_USER_AGENT } });
  if (!res.ok) throw new Error(`Wikipedia HTTP ${res.status}`);
  const json = (await res.json()) as {
    query?: {
      pages?: Record<
        string,
        { title: string; revisions?: Array<{ slots?: { main?: { "*": string } } }> }
      >;
    };
  };
  const out: Record<string, string> = {};
  for (const p of Object.values(json.query?.pages ?? {})) {
    const txt = p.revisions?.[0]?.slots?.main?.["*"];
    if (txt) out[p.title] = txt;
  }
  return out;
}

async function main() {
  loadLocalEnvFiles();
  const databaseUrl = getDirectDatabaseUrl();
  if (!databaseUrl) {
    console.error("DATABASE_URL is not set.");
    process.exit(1);
  }
  const client = new Client({ connectionString: databaseUrl });
  await client.connect();

  try {
    const pages = await fetchWikiText([
      "2026_United_States_House_of_Representatives_elections_in_California_(districts_1–26)",
      "2026_United_States_House_of_Representatives_elections_in_California_(districts_27–52)",
      "2026_United_States_House_of_Representatives_elections_in_New_York",
      "2026_United_States_House_of_Representatives_elections_in_Louisiana",
    ]);

    const parsedByState = new Map<string, Map<number, ParsedCandResult[]>>();
    for (const [title, txt] of Object.entries(pages)) {
      const stateCode = /California/i.test(title)
        ? "CA"
        : /New York/i.test(title)
          ? "NY"
          : /Louisiana/i.test(title)
            ? "LA"
            : null;
      if (!stateCode) continue;
      const distMap = parsedByState.get(stateCode) ?? new Map<number, ParsedCandResult[]>();
      for (const [dist, cands] of parseDistrictInfoboxes(txt).entries()) {
        distMap.set(dist, cands);
      }
      parsedByState.set(stateCode, distMap);
    }

    let rowsUpdated = 0;
    let racesUpdated = 0;

    for (const [stateCode, distMap] of parsedByState.entries()) {
      for (const [distNum, cands] of distMap.entries()) {
        const jurRes = await client.query<{ id: number }>(
          `SELECT id FROM jurisdictions
           WHERE category = 'us_house'
             AND TRIM(state_code) = $1
             AND (external_ocd_id = $2 OR name ILIKE $3)
           LIMIT 1`,
          [
            stateCode,
            `ocd-division/country:us/state:${stateCode.toLowerCase()}/cd:${distNum}`,
            `%Congressional District ${distNum}`,
          ]
        );
        if (!jurRes.rows[0]) continue;
        const jurId = Number(jurRes.rows[0].id);

        const existingRows = await client.query<{
          id: number;
          candidate_name: string | null;
        }>(
          `SELECT id, candidate_name
           FROM elections
           WHERE jurisdiction_id = $1
             AND status = 'completed'
             AND election_date >= '2026-11-01'::date`,
          [jurId]
        );
        if (existingRows.rows.length === 0) continue;

        let matchedInRace = 0;
        for (const row of existingRows.rows) {
          if (!row.candidate_name) continue;
          const hit = cands.find((c) => matchesPersonName(row.candidate_name!, c.name));
          if (!hit) continue;
          await client.query(
            `UPDATE elections
             SET vote_count = COALESCE($1, vote_count),
                 vote_share_pct = COALESCE($2, vote_share_pct)
             WHERE id = $3`,
            [hit.votes, hit.pct, Number(row.id)]
          );
          rowsUpdated++;
          matchedInRace++;
        }
        if (matchedInRace > 0) racesUpdated++;
      }
    }

    // Clean uncontested 2026 AG races (AR Tim Griffin, SD Lance Russell) + unopposed FL-10 Maxwell Frost
    await client.query(`
      UPDATE elections e
      SET candidate_name = TRIM(REGEXP_REPLACE(e.candidate_name, '\\s+Uncontested$', '', 'i')),
          vote_share_pct = 100.00
      FROM jurisdictions j
      WHERE e.jurisdiction_id = j.id
        AND e.status = 'completed'
        AND e.election_date = '2026-11-03'::date
        AND j.category = 'attorney_general'
        AND TRIM(j.state_code) IN ('AR', 'SD')
        AND e.vote_share_pct IS NULL
    `);

    await client.query(`
      UPDATE elections e
      SET vote_share_pct = 100.00
      FROM jurisdictions j
      WHERE e.jurisdiction_id = j.id
        AND e.status = 'completed'
        AND e.election_date = '2026-11-03'::date
        AND j.category = 'us_house'
        AND TRIM(j.state_code) = 'FL'
        AND e.candidate_name ILIKE '%Maxwell Frost%'
        AND e.vote_share_pct IS NULL
    `);

    // Remove 4 accidental Wikipedia "See also" non-candidate rows from WY 2026 U.S. Senate
    const cleanedWy = await client.query(`
      DELETE FROM elections e
      USING jurisdictions j
      WHERE e.jurisdiction_id = j.id
        AND j.category = 'us_senate'
        AND TRIM(j.state_code) = 'WY'
        AND e.election_date = '2026-11-03'::date
        AND e.vote_share_pct IS NULL
        AND (e.candidate_name ILIKE '2026 United States%' OR e.candidate_name ILIKE 'Opinion polling%')
    `);

    console.log(
      `✓ Backfilled 2026 vote counts & shares: ${rowsUpdated} candidate rows across ${racesUpdated} races; cleaned ${cleanedWy.rowCount ?? 0} junk WY rows.`
    );
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("2026 vote backfill failed:", err);
  process.exit(1);
});
