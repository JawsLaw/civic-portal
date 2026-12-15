import type { Client } from "pg";
import {
  STATE_BY_ABBR,
  US_STATES,
  slugifyDistrict,
  stateOcdPrefix,
} from "./state-fips";
import {
  matchesPersonName,
  normalizePartyLabel,
} from "./incumbency";

/**
 * Ingests November 3, 2026 U.S. Senate (all 35 races) and U.S. House (all 435 races)
 * general & special election results (all candidates, parties, vote share %, winners,
 * and exact incumbency) from Wikipedia's structured 2026 election summary tables.
 */

const SENATE_2026_API =
  "https://en.wikipedia.org/w/api.php?action=parse&page=2026_United_States_Senate_elections&prop=wikitext&format=json";
const HOUSE_2026_API =
  "https://en.wikipedia.org/w/api.php?action=parse&page=2026_United_States_House_of_Representatives_elections&prop=wikitext&format=json";

const STATE_BY_NAME = new Map(
  US_STATES.map((s) => [s.name.toLowerCase(), s])
);

const ELECTION_DATE_2026 = "2026-11-03";

function stripRefsAndMarkup(raw: string): string {
  return raw
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, "")
    .replace(/<ref[^/]*\/>/gi, "")
    .replace(/\{\{efn\|[\s\S]*?\}\}/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/\[\[[^\]|]+\|([^\]]+)\]\]/g, "$1")
    .replace(/\[\[([^\]]+)\]\]/g, "$1")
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
    cell
      .replace(/^\|\s*/, "")
      .replace(/^[^|]*\|/, (m) => (m.includes("style=") || m.includes("sort") ? "" : m))
      .replace(/\{\{[^}]+\}\}/g, "")
  );
  if (!cleaned || /^(vacant|none|open)$/i.test(cleaned)) return null;
  return cleaned;
}

interface Parsed2026Candidate {
  name: string;
  party: string | null;
  voteSharePct: number | null;
  wonRace: boolean;
}

interface Parsed2026Race {
  chamber: "senate" | "house";
  stateAbbr: string;
  districtSlug?: string;
  electionType: "general" | "special";
  incumbentName: string | null;
  candidates: Parsed2026Candidate[];
}

function parseCandidatesFromBlock(block: string): Parsed2026Candidate[] {
  const candidates: Parsed2026Candidate[] = [];
  const lines = block.split(/\r?\n/);

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line.startsWith("*")) continue;

    // Must contain a candidate entry (skip pure footnotes/notes)
    const wonByMark =
      /\{\{(?:aye|y|check|won|green check)\}\}/i.test(line) ||
      /'''/.test(line);

    // Extract percentage (e.g., "63.4%", "50.9%", "Unopposed")
    const pctMatch = line.match(/(\d{1,3}(?:\.\d{1,2})?)\s*%/);
    const isUnopposed = /\bunopposed\b/i.test(line);
    const voteSharePct = pctMatch
      ? Math.min(100, Number.parseFloat(pctMatch[1]))
      : isUnopposed
        ? 100
        : null;

    // Extract party from "(Democratic)", "(Republican)", etc., or {{Party stripe|...}}
    let partyRaw: string | undefined;
    const parenParty = line.match(
      /\((Democratic|Republican|Independent|Libertarian|Green|Nonpartisan|Working Families|Conservative|Constitution|Peace and Freedom|American Independent|Forward|Alaskan Independence|United Utah|No Party Preference|Other|DFL)\)/i
    );
    if (parenParty) {
      partyRaw = parenParty[1];
    } else {
      const stripe = line.match(/\{\{Party stripe\|([^}|]+)/i);
      if (stripe) {
        partyRaw = stripe[1].replace(/\s*Party.*$/i, "").trim();
      }
    }
    const party = normalizePartyLabel(partyRaw);

    // Strip leading bullets, templates, party parenthetical, percentage, refs to isolate candidate name
    let namePart = line
      .replace(/^\*+\s*/, "")
      .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, "")
      .replace(/<ref[^/]*\/>/gi, "")
      .replace(/\{\{Party stripe\|[^}]+\}\}/gi, "")
      .replace(/\{\{(?:aye|y|check|won|green check)\}\}/gi, "")
      .replace(/\{\{[^}]+\}\}/g, "")
      .replace(/\[\[[^\]|]+\|([^\]]+)\]\]/g, "$1")
      .replace(/\[\[([^\]]+)\]\]/g, "$1")
      .replace(/''+/g, "")
      .replace(/\([^)]*\)/g, " ")
      .replace(/\d{1,3}(?:\.\d{1,2})?\s*%/g, " ")
      .replace(/\bunopposed\b/gi, " ")
      .replace(/[,;:\s]+$/g, "")
      .replace(/\s+/g, " ")
      .trim();

    // Strip any trailing "write-in" marker
    namePart = namePart.replace(/\s+write-in$/i, "").trim();

    if (
      !namePart ||
      namePart.length < 2 ||
      /^(others?|write-?ins?|all others?|scattering|tbd|none|blank)$/i.test(
        namePart
      )
    ) {
      continue;
    }

    candidates.push({
      name: namePart,
      party,
      voteSharePct,
      wonRace: wonByMark,
    });
  }

  // If no explicit winner mark was detected, highest percentage wins
  if (candidates.length > 0 && !candidates.some((c) => c.wonRace)) {
    let bestIdx = -1;
    let bestPct = -1;
    candidates.forEach((c, idx) => {
      if (c.voteSharePct != null && c.voteSharePct > bestPct) {
        bestPct = c.voteSharePct;
        bestIdx = idx;
      }
    });
    if (bestIdx >= 0) candidates[bestIdx].wonRace = true;
  }

  return candidates;
}

function parseSenate2026Wikitext(wikitext: string): Parsed2026Race[] {
  const races: Parsed2026Race[] = [];
  const startIdx = wikitext.indexOf("== Race summary ==");
  if (startIdx === -1) return races;

  const endIdx = wikitext.indexOf("== Complete list", startIdx);
  const section =
    endIdx === -1 ? wikitext.slice(startIdx) : wikitext.slice(startIdx, endIdx);

  // Split into tables/rows; track whether we are in Special elections vs Regular Class 2
  const specialEnd = section.indexOf("=== Elections leading to the next Congress ===");
  const rowRegex = /\r?\n\|-[^\r\n]*\r?\n/g;
  let match: RegExpExecArray | null;
  const splitIndices: number[] = [];
  while ((match = rowRegex.exec(section)) !== null) {
    splitIndices.push(match.index);
  }

  for (let i = 0; i < splitIndices.length; i++) {
    const start = splitIndices[i];
    const end = i + 1 < splitIndices.length ? splitIndices[i + 1] : section.length;
    const rowBlock = section.slice(start, end);
    if (!rowBlock.includes("{{Party stripe") && !rowBlock.includes("{{Plainlist") && !rowBlock.includes("{{plainlist")) {
      continue;
    }

    const isSpecial = specialEnd !== -1 && start < specialEnd;

    // First cell is state header (! [[...|Florida]] or ! [[Alabama]])
    const firstLine = rowBlock
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find((l) => l.startsWith("!"));
    if (!firstLine) continue;

    const stateClean = stripRefsAndMarkup(
      firstLine
        .replace(/^!\s*/, "")
        .replace(/<br\s*\/?>[\s\S]*$/i, "")
        .replace(/\([^)]*\)/g, "")
    );
    const stMeta = STATE_BY_NAME.get(stateClean.toLowerCase());
    if (!stMeta) continue;

    // Second cell (first `|` line after `!`) is incumbent senator
    const pipeLines = rowBlock
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.startsWith("|") && !l.startsWith("|-") && !l.startsWith("|}"));
    const incumbentName = pipeLines[0] ? parseIncumbentName(pipeLines[0]) : null;

    const candidates = parseCandidatesFromBlock(rowBlock);
    if (candidates.length === 0) continue;

    races.push({
      chamber: "senate",
      stateAbbr: stMeta.abbr,
      electionType: isSpecial ? "special" : "general",
      incumbentName,
      candidates,
    });
  }

  return races;
}

function parseHouse2026Wikitext(wikitext: string): Parsed2026Race[] {
  const races: Parsed2026Race[] = [];

  // Match every district row starting with `!{{ushr|ST|DIST|...}}`
  const rowStartRe = /\r?\n!\s*\{\{ushr\|([A-Z]{2})\|([^|}\s]+)/gi;
  const starts: Array<{ index: number; stateAbbr: string; rawDist: string }> = [];
  let m: RegExpExecArray | null;
  while ((m = rowStartRe.exec(wikitext)) !== null) {
    starts.push({
      index: m.index,
      stateAbbr: m[1].toUpperCase(),
      rawDist: m[2].trim().toUpperCase(),
    });
  }

  for (let i = 0; i < starts.length; i++) {
    const cur = starts[i];
    const stMeta = STATE_BY_ABBR.get(cur.stateAbbr);
    if (!stMeta) continue;

    const nextIdx =
      i + 1 < starts.length
        ? starts[i + 1].index
        : Math.min(wikitext.length, cur.index + 3000);
    const rawSlice = wikitext.slice(cur.index, Math.min(nextIdx, cur.index + 3000));
    const tableEndIdx = rawSlice.indexOf("\n|}");
    const rowBlock =
      tableEndIdx !== -1 ? rawSlice.slice(0, tableEndIdx) : rawSlice;

    if (!rowBlock.includes("{{Party stripe") && !rowBlock.includes("%")) {
      continue;
    }

    const isAtLarge =
      cur.rawDist === "AL" || cur.rawDist === "0" || cur.rawDist === "AT-LARGE";
    const districtSlug = isAtLarge ? "at-large" : slugifyDistrict(cur.rawDist);

    // Incumbent name is in the `{{sortname|...}}` cell (2nd pipe line after PVI)
    const pipeLines = rowBlock
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.startsWith("|") && !l.startsWith("|-") && !l.startsWith("|}"));
    const incLine =
      pipeLines.find((l) => /\{\{sortname\|/i.test(l)) ?? pipeLines[1] ?? "";
    const incumbentName = incLine ? parseIncumbentName(incLine) : null;

    const candidates = parseCandidatesFromBlock(rowBlock);
    if (candidates.length === 0) continue;

    races.push({
      chamber: "house",
      stateAbbr: cur.stateAbbr,
      districtSlug,
      electionType: "general",
      incumbentName,
      candidates,
    });
  }

  return races;
}

export async function ingestFederal2026Elections(
  client: Client,
  allowedStates: Set<string> | null
): Promise<{ senateRaces: number; houseRaces: number; candidateRows: number }> {
  console.log(
    "Fetching November 3, 2026 U.S. Senate and U.S. House election results..."
  );

  const [senRes, houseRes] = await Promise.all([
    fetch(SENATE_2026_API, {
      headers: {
        "User-Agent": "civic-portal-prealpha-ingest/0.1 (nonpartisan civic directory)",
      },
    }),
    fetch(HOUSE_2026_API, {
      headers: {
        "User-Agent": "civic-portal-prealpha-ingest/0.1 (nonpartisan civic directory)",
      },
    }),
  ]);

  if (!senRes.ok || !houseRes.ok) {
    throw new Error(
      `Failed to fetch 2026 Wikipedia tables (Senate HTTP ${senRes.status}, House HTTP ${houseRes.status})`
    );
  }

  const senJson = (await senRes.json()) as { parse?: { wikitext?: { "*"?: string } } };
  const houseJson = (await houseRes.json()) as { parse?: { wikitext?: { "*"?: string } } };

  const senateRacesParsed = parseSenate2026Wikitext(
    senJson.parse?.wikitext?.["*"] ?? ""
  ).filter((r) => !allowedStates || allowedStates.has(r.stateAbbr));

  const houseRacesParsed = parseHouse2026Wikitext(
    houseJson.parse?.wikitext?.["*"] ?? ""
  ).filter((r) => !allowedStates || allowedStates.has(r.stateAbbr));

  // Load federal jurisdictions & officials (both current and incoming!)
  const jRows = await client.query<{
    id: number;
    category: string;
    external_ocd_id: string | null;
  }>(
    `SELECT id, category, external_ocd_id
     FROM jurisdictions
     WHERE level = 'federal' AND category IN ('us_senate', 'us_house')`
  );
  const jIdByCatOcd = new Map<string, number>();
  for (const r of jRows.rows) {
    if (r.external_ocd_id) {
      jIdByCatOcd.set(`${r.category}|${r.external_ocd_id}`, Number(r.id));
    }
  }

  const offRows = await client.query<{
    id: number;
    jurisdiction_id: number;
    full_name: string;
  }>(
    `SELECT o.id, o.jurisdiction_id, o.full_name
     FROM officials o
     JOIN jurisdictions j ON j.id = o.jurisdiction_id
     WHERE j.level = 'federal'`
  );
  const officialsByJurisdiction = new Map<
    number,
    Array<{ id: number; fullName: string }>
  >();
  for (const r of offRows.rows) {
    const jid = Number(r.jurisdiction_id);
    const list = officialsByJurisdiction.get(jid) ?? [];
    list.push({ id: Number(r.id), fullName: r.full_name });
    officialsByJurisdiction.set(jid, list);
  }

  const allRaces = [...senateRacesParsed, ...houseRacesParsed];
  const matchedJurisdictions = new Set<number>();

  const toInsert: Array<{
    jurisdictionId: number;
    officialId: number | null;
    electionType: "general" | "special";
    candidateName: string;
    candidateParty: string | null;
    isIncumbent: boolean;
    voteSharePct: number | null;
    wonRace: boolean;
  }> = [];

  let senateRaces = 0;
  let houseRaces = 0;

  for (const race of allRaces) {
    const prefix = stateOcdPrefix(race.stateAbbr);
    const category = race.chamber === "senate" ? "us_senate" : "us_house";
    const ocd =
      race.chamber === "senate"
        ? prefix
        : `${prefix}/cd:${race.districtSlug}`;
    const jurisdictionId = jIdByCatOcd.get(`${category}|${ocd}`);
    if (!jurisdictionId) continue;

    matchedJurisdictions.add(jurisdictionId);
    const jOfficials = officialsByJurisdiction.get(jurisdictionId) ?? [];

    if (race.chamber === "senate") senateRaces++;
    else houseRaces++;

    for (const cand of race.candidates) {
      const matchedOff = jOfficials.find((o) =>
        matchesPersonName(cand.name, o.fullName, false)
      );
      const isIncumbent = Boolean(
        race.incumbentName &&
          matchesPersonName(cand.name, race.incumbentName, false)
      );

      toInsert.push({
        jurisdictionId,
        officialId: matchedOff ? matchedOff.id : null,
        electionType: race.electionType,
        candidateName: matchedOff ? matchedOff.fullName : cand.name,
        candidateParty: cand.party,
        isIncumbent,
        voteSharePct: cand.voteSharePct,
        wonRace: cand.wonRace,
      });
    }
  }

  if (matchedJurisdictions.size > 0) {
    await client.query("BEGIN");
    try {
      // Idempotently replace Nov 3, 2026 completed rows for these jurisdictions
      await client.query(
        `DELETE FROM elections
         WHERE status = 'completed'
           AND election_date = $1
           AND jurisdiction_id = ANY($2::int[])`,
        [ELECTION_DATE_2026, Array.from(matchedJurisdictions)]
      );

      for (let i = 0; i < toInsert.length; i += 250) {
        const slice = toInsert.slice(i, i + 250);
        const values: unknown[] = [];
        const ph: string[] = [];
        slice.forEach((r, idx) => {
          const b = idx * 8;
          ph.push(
            `($${b + 1}, $${b + 2}, '${ELECTION_DATE_2026}', $${b + 3}, 'completed', $${b + 4}, $${b + 5}, $${b + 6}, NULL, $${b + 7}, $${b + 8})`
          );
          values.push(
            r.jurisdictionId,
            r.officialId,
            r.electionType,
            r.candidateName,
            r.candidateParty,
            r.isIncumbent,
            r.voteSharePct,
            r.wonRace
          );
        });
        await client.query(
          `INSERT INTO elections (
             jurisdiction_id, official_id, election_date, election_type, status,
             candidate_name, candidate_party, is_incumbent, vote_count, vote_share_pct, won_race
           ) VALUES ${ph.join(", ")}`,
          values
        );
      }

      await client.query("COMMIT");
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    }
  }

  console.log(
    `✓ Nov 3, 2026 Federal elections synced: ${senateRaces} Senate races, ${houseRaces} House races (${toInsert.length} candidate rows)`
  );
  return { senateRaces, houseRaces, candidateRows: toInsert.length };
}
