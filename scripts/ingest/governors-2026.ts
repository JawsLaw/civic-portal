import type { Client } from "pg";
import {
  US_STATES,
  ensureJurisdiction,
  ensureUpcomingElection,
  stateOcdPrefix,
  upsertOfficialByNameAndJurisdiction,
} from "./state-fips";
import { matchesPersonName, normalizePartyLabel } from "./incumbency";

/**
 * Ingests all 36 November 3, 2026 U.S. gubernatorial election results,
 * fixes any stale Wikidata sitting governor records, updates outgoing/term-limited
 * governors with exact inauguration term_end dates, removes personal future
 * re-election links from outgoing governors, and inserts incoming Governors-elect.
 */

const GOV_2026_API =
  "https://en.wikipedia.org/w/api.php?action=parse&page=2026_United_States_gubernatorial_elections&prop=wikitext&format=json";

const STATE_BY_NAME = new Map(
  US_STATES.map((s) => [s.name.toLowerCase(), s])
);

const ELECTION_DATE_2026 = "2026-11-03";

// Statutory inauguration dates for the 36 states with Nov 3, 2026 gubernatorial elections
const INAUGURATION_DATE_2026_CYCLE: Record<string, string> = {
  AK: "2026-12-07",
  HI: "2026-12-07",
  MI: "2027-01-01",
  NM: "2027-01-01",
  NY: "2027-01-01",
  AZ: "2027-01-04",
  CA: "2027-01-04",
  ID: "2027-01-04",
  MN: "2027-01-04",
  NV: "2027-01-04",
  WI: "2027-01-04",
  WY: "2027-01-04",
  FL: "2027-01-05",
  CT: "2027-01-06",
  ME: "2027-01-06",
  RI: "2027-01-06",
  MA: "2027-01-07",
  NE: "2027-01-07",
  NH: "2027-01-07",
  VT: "2027-01-07",
  SD: "2027-01-09",
  GA: "2027-01-11",
  IL: "2027-01-11",
  KS: "2027-01-11",
  OH: "2027-01-11",
  OK: "2027-01-11",
  OR: "2027-01-11",
  AR: "2027-01-12",
  CO: "2027-01-12",
  SC: "2027-01-13",
  IA: "2027-01-15",
  TN: "2027-01-16",
  AL: "2027-01-18",
  PA: "2027-01-19",
  TX: "2027-01-19",
  MD: "2027-01-20",
};

const TWO_YEAR_TERM_STATES = new Set(["NH", "VT"]);

function addYearsToIsoDate(iso: string, years: number): string {
  const [y, m, d] = iso.split("-");
  return `${Number(y) + years}-${m}-${d}`;
}

function cleanGovParty(raw: string | null | undefined): string | null {
  const normalized = normalizePartyLabel(raw ?? undefined);
  if (!normalized) return null;
  if (/^dfl$/i.test(normalized) || /democratic/i.test(normalized)) {
    return "Democratic";
  }
  if (/republican/i.test(normalized)) return "Republican";
  return normalized;
}

function stripRefsAndMarkup(raw: string): string {
  return raw
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, "")
    .replace(/<ref[^/]*\/>/gi, "")
    .replace(/\{\{efn\|[\s\S]*?\}\}/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/\[\[[^\]|]+\|([^\]]+)\]\]/g, "$1")
    .replace(/\[\[([^\]]+)\]\]/g, "$1")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/''+/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function parseIncumbentName(cell: string): string | null {
  const sortMatch = cell.match(/\{\{sortname\|([^}]+)\}\}/i);
  if (sortMatch) {
    const parts = sortMatch[1]
      .split("|")
      .map((p) => p.trim())
      .filter((p) => p.length > 0 && !p.includes("="));
    if (parts.length >= 2) return `${parts[0]} ${parts[1]}`.trim();
    if (parts.length === 1) return parts[0];
  }
  const cleaned = stripRefsAndMarkup(
    cell.replace(/^\|\s*/, "").replace(/\{\{[^}]+\}\}/g, "")
  );
  return cleaned || null;
}

function parsePartyFromCell(cell: string): string | null {
  const m = cell.match(
    /party shading\/(?:Text\/)?(Democratic|Republican|Independent|Libertarian|Green)/i
  );
  if (m) return cleanGovParty(m[1]);
  return cleanGovParty(stripRefsAndMarkup(cell.replace(/^\|\s*/, "")));
}

function parseFirstElectedYear(cell: string): number | null {
  const text = stripRefsAndMarkup(cell.replace(/^\|\s*/, ""));
  const m = text.match(/\b(19\d{2}|20[0-2]\d)\b/);
  return m ? Number(m[1]) : null;
}

interface ParsedGovCandidate {
  name: string;
  party: string | null;
  voteSharePct: number | null;
  wonRace: boolean;
}

interface ParsedGov2026Race {
  stateAbbr: string;
  stateName: string;
  previousGovernor: string | null;
  previousParty: string | null;
  firstElectedYear: number | null;
  statusText: string;
  isTermLimited: boolean;
  isRetiring: boolean;
  isIncumbentReelected: boolean;
  candidates: ParsedGovCandidate[];
}

function parseGovCandidates(block: string): ParsedGovCandidate[] {
  const candidates: ParsedGovCandidate[] = [];
  // Normalize inline `{{Plainlist |*...` so the first bullet is ALWAYS on its own line!
  const normalizedBlock = block
    .replace(/\{\{\s*plainlist\s*\|\s*/gi, "\n")
    .replace(/\r?\n\s*\*/g, "\n*");
  const lines = normalizedBlock.split(/\r?\n/);

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line.startsWith("*") && !line.startsWith("|{{Party stripe")) continue;
    if (/\{\{collapsible list/i.test(line)) continue;

    const wonByMark =
      /\{\{(?:aye|y|check|won|green check)\}\}/i.test(line) || /'''/.test(line);

    const pctMatch = line.match(/(\d{1,3}(?:\.\d{1,2})?)\s*%/);
    const isUnopposed = /\bunopposed\b/i.test(line);
    const voteSharePct = pctMatch
      ? Math.min(100, Number.parseFloat(pctMatch[1]))
      : isUnopposed
        ? 100
        : null;

    let partyRaw: string | undefined;
    const parenParty = line.match(
      /\((Democratic|Republican|Independent|Libertarian|Green|Pacific Green|Nonpartisan|Working Families|Conservative|Constitution|Peace and Freedom|American Independent|Forward|No Labels|United Utah|Unity|Approval Voting|American Constitution|DFL|Other)\)/i
    );
    if (parenParty) {
      partyRaw = parenParty[1];
    } else {
      const stripe = line.match(/\{\{Party stripe\|([^}|]+)/i);
      if (stripe) {
        partyRaw = stripe[1].replace(/\s*Party.*$/i, "").trim();
      }
    }
    const party = cleanGovParty(partyRaw);

    let namePart = line
      .replace(/^[*|]+\s*/, "")
      .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, "")
      .replace(/<ref[^/]*\/>/gi, "")
      .replace(/\{\{efn\|[\s\S]*?\}\}/gi, "")
      .replace(/\{\{Party stripe\|[^}]+\}\}/gi, "")
      .replace(/\{\{(?:aye|y|check|won|green check)\}\}/gi, "")
      .replace(/\{\{[^}]+\}\}/gi, "")
      .replace(/\[\[[^\]|]+\|([^\]]+)\]\]/g, "$1")
      .replace(/\[\[([^\]]+)\]\]/g, "$1")
      .replace(/''+/g, "")
      .replace(/\([^)]*\)/g, "")
      .replace(/\d{1,3}(?:\.\d{1,2})?\s*%/g, "")
      .replace(/\bunopposed\b/gi, "")
      .replace(/[}]+/g, "")
      .replace(/\s+/g, " ")
      .trim();

    namePart = namePart.replace(/^[,;:\-–—]+|[,;:\-–—]+$/g, "").trim();
    if (!namePart || namePart.length < 3 || /^others?$/i.test(namePart)) {
      continue;
    }

    candidates.push({
      name: namePart,
      party,
      voteSharePct,
      wonRace: wonByMark,
    });
  }

  // Ensure exactly one clear winner if percentages exist
  if (candidates.length > 0 && !candidates.some((c) => c.wonRace)) {
    const withPct = candidates.filter((c) => c.voteSharePct != null);
    if (withPct.length > 0) {
      withPct.sort((a, b) => (b.voteSharePct ?? 0) - (a.voteSharePct ?? 0));
      withPct[0].wonRace = true;
    }
  }

  return candidates;
}

function parseGubernatorialSummaryTable(wikitext: string): ParsedGov2026Race[] {
  const raceSummaryIdx = wikitext.search(/==\s*Race summary\s*==/i);
  if (raceSummaryIdx === -1) return [];
  const startIdx = wikitext.indexOf("=== States ===", raceSummaryIdx);
  if (startIdx === -1) return [];
  const endIdx = wikitext.indexOf("=== Territories", startIdx);
  const section =
    endIdx === -1 ? wikitext.slice(startIdx) : wikitext.slice(startIdx, endIdx);

  const tableStart = section.indexOf("{|");
  const tableEnd = section.indexOf("\n|}", tableStart);
  if (tableStart === -1 || tableEnd === -1) return [];
  const table = section.slice(tableStart, tableEnd);

  const rawRows = table.split(/\r?\n\|-[^\r\n]*\r?\n/).slice(1);
  const races: ParsedGov2026Race[] = [];

  for (const row of rawRows) {
    const lines = row.split(/\r?\n/);
    const cells: string[] = [];
    let braceDepth = 0;

    for (const line of lines) {
      const startsNewCell =
        braceDepth === 0 && (/^!\s*/.test(line) || /^\|\s*/.test(line));
      if (startsNewCell) {
        cells.push(line);
      } else if (cells.length > 0) {
        cells[cells.length - 1] += "\n" + line;
      }

      const opens = (line.match(/\{\{/g) ?? []).length;
      const closes = (line.match(/\}\}/g) ?? []).length;
      braceDepth = Math.max(0, braceDepth + opens - closes);
    }

    if (cells.length < 6) continue;

    const stateText = stripRefsAndMarkup(cells[0].replace(/^!\s*/, ""));
    const stMeta = STATE_BY_NAME.get(stateText.toLowerCase());
    if (!stMeta) continue;

    const previousGovernor = parseIncumbentName(cells[1]);
    const previousParty = parsePartyFromCell(cells[2]);
    const firstElectedYear = parseFirstElectedYear(cells[3]);
    const statusText = stripRefsAndMarkup(
      cells[4]
        .replace(/^\|\s*/, "")
        .replace(/\{\{party shading\/[^}]+\}\}\s*\|?/gi, "")
        .replace(/\{\{[^}]+\}\}/g, "")
    );

    const candidates = parseGovCandidates(cells[5]);
    if (candidates.length === 0) continue;

    const winner = candidates.find((c) => c.wonRace) ?? candidates[0];
    const isIncumbentReelected =
      /incumbent re-?elected/i.test(statusText) ||
      Boolean(
        previousGovernor &&
          winner &&
          matchesPersonName(previousGovernor, winner.name)
      );

    races.push({
      stateAbbr: stMeta.abbr,
      stateName: stMeta.name,
      previousGovernor,
      previousParty,
      firstElectedYear,
      statusText,
      isTermLimited: /term-?limited/i.test(statusText),
      isRetiring: /retir/i.test(statusText),
      isIncumbentReelected,
      candidates,
    });
  }

  return races;
}

export async function ingestGovernors2026(
  client: Client,
  allowedStates: Set<string> | null = null
): Promise<{
  racesProcessed: number;
  outgoingGovernorsUpdated: number;
  incomingGovernorsUpserted: number;
  electionCandidateRows: number;
}> {
  // Clean verbose Wikidata/DFL party labels on all sitting governors
  await client.query(`
    UPDATE officials o
    SET party = CASE
      WHEN o.party ILIKE '%democrat%' OR LOWER(o.party) = 'dfl' THEN 'Democratic'
      WHEN o.party ILIKE '%republican%' THEN 'Republican'
      WHEN o.party ILIKE '%independent%' THEN 'Independent'
      ELSE o.party
    END
    FROM jurisdictions j
    WHERE o.jurisdiction_id = j.id
      AND j.category = 'governor'
      AND o.party IS NOT NULL
      AND o.party NOT IN ('Democratic', 'Republican', 'Independent', 'Libertarian', 'Green', 'Nonpartisan')
  `);

  console.log("Fetching November 3, 2026 U.S. gubernatorial elections from Wikipedia...");
  const res = await fetch(GOV_2026_API, {
    headers: { "User-Agent": "civic-portal-prealpha-ingest/0.1" },
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch 2026 gubernatorial elections: HTTP ${res.status}`);
  }
  const json = (await res.json()) as {
    parse?: { wikitext?: { "*": string } };
  };
  const wikitext = json.parse?.wikitext?.["*"] ?? "";
  const races = parseGubernatorialSummaryTable(wikitext);

  const todayIso = new Date().toISOString().slice(0, 10);
  let racesProcessed = 0;
  let outgoingGovernorsUpdated = 0;
  let incomingGovernorsUpserted = 0;
  let electionCandidateRows = 0;

  for (const race of races) {
    if (allowedStates && !allowedStates.has(race.stateAbbr)) continue;
    const winner = race.candidates.find((c) => c.wonRace) ?? race.candidates[0];
    if (!winner) continue;

    const jurisdictionId = await ensureJurisdiction(client, {
      level: "state",
      category: "governor",
      stateCode: race.stateAbbr,
      name: `State of ${race.stateName} — Governor`,
      externalOcdId: stateOcdPrefix(race.stateAbbr),
    });

    const inaugDate =
      INAUGURATION_DATE_2026_CYCLE[race.stateAbbr] ?? "2027-01-11";
    const termYears = TWO_YEAR_TERM_STATES.has(race.stateAbbr) ? 2 : 4;
    const nextTermEnd = addYearsToIsoDate(inaugDate, termYears);
    const nextSeatElection = termYears === 2 ? "2028-11-07" : "2030-11-05";
    const approxFirstTermStart = race.firstElectedYear
      ? `${race.firstElectedYear + 1}-01-10`
      : "2023-01-10";

    const existingRes = await client.query<{
      id: number;
      full_name: string;
      party: string | null;
      term_start: string | null;
      website_url: string | null;
    }>(
      `SELECT id, full_name, party, TO_CHAR(term_start, 'YYYY-MM-DD') AS term_start, website_url
       FROM officials
       WHERE jurisdiction_id = $1
       ORDER BY id`,
      [jurisdictionId]
    );

    let winnerOfficialId: number | null = null;
    let incumbentOfficialId: number | null = null;

    if (race.isIncumbentReelected) {
      const exactMatch = existingRes.rows.find((o) =>
        matchesPersonName(o.full_name, winner.name)
      );
      const staleRow = !exactMatch ? existingRes.rows[0] : null;
      const target = exactMatch ?? staleRow;

      if (target) {
        winnerOfficialId = Number(target.id);
        incumbentOfficialId = winnerOfficialId;
        // Fix stale Wikidata governor name (e.g. Chris Sununu -> Kelly Ayotte) and ensure sitting term_start is in the past
        const safeTermStart =
          target.term_start && target.term_start <= todayIso
            ? target.term_start
            : approxFirstTermStart;

        await client.query(
          `UPDATE officials
           SET full_name = $1,
               role_title = $2,
               party = COALESCE($3, party),
               term_start = $4::date,
               term_end = $5::date,
               last_synced_at = NOW()
           WHERE id = $6`,
          [
            winner.name,
            `Governor of ${race.stateName}`,
            winner.party ?? race.previousParty,
            safeTermStart,
            nextTermEnd,
            winnerOfficialId,
          ]
        );
      } else {
        winnerOfficialId = await upsertOfficialByNameAndJurisdiction(client, {
          jurisdictionId,
          fullName: winner.name,
          roleTitle: `Governor of ${race.stateName}`,
          party: winner.party ?? race.previousParty,
          termStart: approxFirstTermStart,
          termEnd: nextTermEnd,
          officePhone: null,
          websiteUrl: null,
          emailOrForm: null,
          governanceNote: `Governors serve as state chief executives rather than legislative roll-call voters. Official bill signings, vetoes, executive orders, and agency directives are published on the official State of ${race.stateName} portal.`,
        });
        incumbentOfficialId = winnerOfficialId;
      }

      await ensureUpcomingElection(client, {
        jurisdictionId,
        officialId: winnerOfficialId,
        electionDate: nextSeatElection,
        electionType: "general",
        status: "projected",
      });
    } else {
      // Outgoing governor (term-limited, retiring, or defeated) + new Governor-elect / sworn-in governor
      const outgoing =
        (race.previousGovernor
          ? existingRes.rows.find((o) =>
              matchesPersonName(o.full_name, race.previousGovernor!)
            )
          : null) ??
        existingRes.rows.find(
          (o) => !matchesPersonName(o.full_name, winner.name)
        );

      const alreadySwornIn = inaugDate <= todayIso;
      const stateWebsite = outgoing?.website_url ?? null;

      if (outgoing) {
        incumbentOfficialId = Number(outgoing.id);
        const reasonPhrase = race.isTermLimited
          ? "Term-limited"
          : race.isRetiring
            ? "Retiring"
            : "Outgoing";

        if (alreadySwornIn) {
          await client.query(
            `DELETE FROM elections WHERE official_id = $1 AND status IN ('scheduled', 'projected')`,
            [incumbentOfficialId]
          );
          await client.query(`DELETE FROM officials WHERE id = $1`, [
            incumbentOfficialId,
          ]);
          incumbentOfficialId = null;
        } else {
          // If Wikidata returned an old former governor (e.g. Hickenlooper in CO, Brownback in KS), fix name/party/term_start to the real outgoing governor!
          const outgoingName =
            race.previousGovernor &&
            !matchesPersonName(outgoing.full_name, race.previousGovernor)
              ? race.previousGovernor
              : outgoing.full_name;
          const outgoingParty =
            race.previousGovernor &&
            !matchesPersonName(outgoing.full_name, race.previousGovernor)
              ? race.previousParty
              : (race.previousParty ?? outgoing.party);
          const outgoingStart =
            outgoing.term_start &&
            (!race.previousGovernor ||
              matchesPersonName(outgoing.full_name, race.previousGovernor))
              ? outgoing.term_start
              : approxFirstTermStart;

          await client.query(
            `UPDATE officials
             SET full_name = $1,
                 party = COALESCE($2, party),
                 term_start = $3::date,
                 term_end = $4::date,
                 governance_note = $5,
                 last_synced_at = NOW()
             WHERE id = $6`,
            [
              outgoingName,
              outgoingParty,
              outgoingStart,
              inaugDate,
              `${reasonPhrase}; term ends ${inaugDate} and succeeded by Governor-elect ${winner.name}. Governors serve as state chief executives rather than legislative roll-call voters.`,
              incumbentOfficialId,
            ]
          );
          await client.query(
            `DELETE FROM elections
             WHERE official_id = $1
               AND status IN ('scheduled', 'projected')`,
            [incumbentOfficialId]
          );
          outgoingGovernorsUpdated++;
        }
      }

      winnerOfficialId = await upsertOfficialByNameAndJurisdiction(client, {
        jurisdictionId,
        fullName: winner.name,
        roleTitle: alreadySwornIn
          ? `Governor of ${race.stateName}`
          : `Governor-elect of ${race.stateName}`,
        party: winner.party,
        termStart: inaugDate,
        termEnd: nextTermEnd,
        officePhone: null,
        websiteUrl: stateWebsite,
        emailOrForm: stateWebsite,
        governanceNote: alreadySwornIn
          ? `Governors serve as state chief executives rather than legislative roll-call voters. Official bill signings, vetoes, executive orders, and agency directives are published on the official State of ${race.stateName} portal.`
          : `Elected on November 3, 2026 (${race.statusText || "General Election winner"}). Scheduled to take office on ${inaugDate}. Governors serve as state chief executives rather than legislative roll-call voters.`,
      });
      incomingGovernorsUpserted++;

      await ensureUpcomingElection(client, {
        jurisdictionId,
        officialId: winnerOfficialId,
        electionDate: nextSeatElection,
        electionType: "general",
        status: "projected",
      });
    }

    // Record the November 3, 2026 completed gubernatorial election results cleanly
    await client.query(
      `DELETE FROM elections
       WHERE jurisdiction_id = $1
         AND election_date = $2::date
         AND election_type = 'general'
         AND status = 'completed'`,
      [jurisdictionId, ELECTION_DATE_2026]
    );

    for (const cand of race.candidates) {
      const isInc = Boolean(
        race.previousGovernor &&
          matchesPersonName(race.previousGovernor, cand.name)
      );
      const candOfficialId = cand.wonRace
        ? winnerOfficialId
        : isInc
          ? incumbentOfficialId
          : null;

      await client.query(
        `INSERT INTO elections (
           jurisdiction_id, official_id, election_date, election_type, status,
           candidate_name, candidate_party, is_incumbent,
           vote_count, vote_share_pct, won_race
         ) VALUES ($1, $2, $3::date, 'general', 'completed', $4, $5, $6, NULL, $7, $8)`,
        [
          jurisdictionId,
          candOfficialId,
          ELECTION_DATE_2026,
          cand.name,
          cand.party,
          isInc,
          cand.voteSharePct,
          cand.wonRace,
        ]
      );
      electionCandidateRows++;
    }

    racesProcessed++;
  }

  console.log(
    `✓ 2026 Gubernatorial transitions synced: ${racesProcessed} races, ${outgoingGovernorsUpdated} outgoing governors updated, ${incomingGovernorsUpserted} incoming governors-elect added, ${electionCandidateRows} candidate result rows`
  );

  return {
    racesProcessed,
    outgoingGovernorsUpdated,
    incomingGovernorsUpserted,
    electionCandidateRows,
  };
}
