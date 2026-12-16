import type { Client } from "pg";
import {
  US_STATES,
  ensureUpcomingElection,
} from "./state-fips";
import { matchesPersonName, normalizePartyLabel } from "./incumbency";

const WIKI_USER_AGENT =
  "CivicLookupPortal/0.1 (https://civic-portal-eta.vercel.app; nonpartisan civic lookup)";

const STATE_BY_NAME = new Map(
  US_STATES.map((s) => [s.name.toLowerCase(), s])
);

const ELECTION_DATE_2026 = "2026-11-03";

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
  ND: "2027-01-01",
  DE: "2027-01-05",
};

const TWO_YEAR_TERM_STATES = new Set(["NH", "VT"]);

function addYearsToIsoDate(iso: string, years: number): string {
  const [y, m, d] = iso.split("-");
  return `${Number(y) + years}-${m}-${d}`;
}

function cleanParty(raw: string | null | undefined): string | null {
  const normalized = normalizePartyLabel(raw ?? undefined);
  if (!normalized) return null;
  if (/^dfl$/i.test(normalized) || /democratic/i.test(normalized)) {
    return "Democratic";
  }
  if (/republican/i.test(normalized)) return "Republican";
  if (/libertarian/i.test(normalized)) return "Libertarian";
  if (/green/i.test(normalized)) return "Green";
  if (/independent/i.test(normalized)) return "Independent";
  return normalized;
}

function stripWiki(raw: string): string {
  let s = raw
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, "")
    .replace(/<ref[^/]*\/>/gi, "");
  for (let i = 0; i < 4; i++) {
    s = s
      .replace(/\{\{(?:efn|note|sfn)[^}]*\}\}/gi, "")
      .replace(/\{\{sortname\|([^|}]+)\|([^|}]+)(?:\|[^}]*)?\}\}/gi, "$1 $2")
      .replace(/\{\{sort\|[^|]+\|([^}]+)\}\}/gi, "$1")
      .replace(/\{\{(?:nowrap|small|abbr)\|([^|}]+)(?:\|[^}]*)?\}\}/gi, "$1");
  }
  return s
    .replace(/\[\[[^\]|]+\|([^\]]+)\]\]/g, "$1")
    .replace(/\[\[([^\]]+)\]\]/g, "$1")
    .replace(/'''?/g, "")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

interface ParsedCandidate2026 {
  name: string;
  party: string | null;
  voteSharePct: number | null;
  won: boolean;
}

interface ParsedExecRace2026 {
  stateAbbr: string;
  stateName: string;
  category: "attorney_general" | "secretary_of_state" | "lieutenant_governor";
  incumbentName: string;
  statusText: string;
  candidates: ParsedCandidate2026[];
  winner: ParsedCandidate2026 | null;
}

function parseCandidatesCell(rawCell: string): ParsedCandidate2026[] {
  const cleaned = rawCell
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, "")
    .replace(/<ref[^/]*\/>/gi, "");

  const lines = cleaned.split(/\n/).map((l) => l.trim()).filter((l) => l.startsWith("*"));
  const out: ParsedCandidate2026[] = [];

  for (const line of lines) {
    const won = /\{\{(?:aye|y|check|tick)\b/i.test(line) || /'''/.test(line);
    const partyStripe = line.match(/\{\{Party stripe\|([^|}]+)/i)?.[1] ?? null;
    const parenParty = line.match(/\((Democratic|Republican|Independent|Libertarian|Green|DFL|Progressive|Working Families|Conservative|No Party)[^)]*\)/i)?.[1] ?? null;
    const pctMatch = line.match(/(\d{1,3}(?:\.\d{1,2})?)%/);
    const voteSharePct = pctMatch ? Number.parseFloat(pctMatch[1]) : null;

    let namePart = line
      .replace(/^\*+/, "")
      .replace(/\{\{Party stripe\|[^}]+\}\}/gi, "")
      .replace(/\{\{(?:aye|y|check|tick|n|nay|x)[^}]*\}\}/gi, "")
      .replace(/\([^)]*\)/g, "")
      .replace(/\d{1,3}(?:\.\d{1,2})?%.*$/g, "");
    namePart = stripWiki(namePart).replace(/^[–—\-\s]+|[–—\-\s.,]+$/g, "").trim();

    if (!namePart || namePart.length < 3 || /^other|^write-in|^none/i.test(namePart)) {
      continue;
    }

    out.push({
      name: namePart,
      party: cleanParty(parenParty ?? partyStripe),
      voteSharePct: Number.isFinite(voteSharePct) ? voteSharePct : null,
      won,
    });
  }

  // Ensure at most one winner (prefer explicit {{aye}} or highest vote share)
  const explicitWinners = out.filter((c) => c.won);
  if (explicitWinners.length === 0 && out.length > 0) {
    const sorted = [...out].sort((a, b) => (b.voteSharePct ?? -1) - (a.voteSharePct ?? -1));
    if (sorted[0].voteSharePct != null) sorted[0].won = true;
  }

  return out;
}

function parseResultsTable(
  wikitext: string,
  category: ParsedExecRace2026["category"]
): ParsedExecRace2026[] {
  const tables = wikitext.match(/\{\|[^\n]*wikitable[\s\S]*?\|\}/gi) ?? [];
  // Find the table containing "Candidates" and "Status" columns
  const targetTable = tables.find(
    (t) => /!\s*[^\n]*Status/i.test(t) && /!\s*[^\n]*Candidates/i.test(t)
  );
  if (!targetTable) return [];

  const blocks = targetTable.split(/\n\|-[^\n]*/);
  const races: ParsedExecRace2026[] = [];

  for (const block of blocks) {
    const trimmed = block.trim();
    if (!trimmed || trimmed.startsWith("{|") || /!\s*State\b/i.test(trimmed)) {
      continue;
    }

    // Extract state from leading `!` header cell
    const stateMatch = trimmed.match(/^!\s*([^\n]+)/);
    if (!stateMatch) continue;
    const rawState = stripWiki(
      stateMatch[1].replace(/^\s*(?:scope|style|class|rowspan|colspan)[^|]*\|/i, "")
    );
    const stateMeta = STATE_BY_NAME.get(rawState.toLowerCase());
    if (!stateMeta) continue;

    // Split remaining lines into top-level table cells (starting with `|`)
    const rest = trimmed.slice(stateMatch[0].length).trim();
    const cells: string[] = [];
    let current = "";
    let braceDepth = 0;

    for (const line of rest.split("\n")) {
      const l = line.trim();
      if (l === "|}") break;
      if (l.startsWith("|") && braceDepth === 0) {
        if (current) cells.push(current);
        current = l.slice(1).trim();
      } else {
        current += (current ? "\n" : "") + l;
      }
      const opens = (l.match(/\{\{/g) ?? []).length;
      const closes = (l.match(/\}\}/g) ?? []).length;
      braceDepth = Math.max(0, braceDepth + opens - closes);
    }
    if (current) cells.push(current);

    if (cells.length < 4) continue;

    const incumbentName = stripWiki(cells[0]);
    const candidatesCell = cells[cells.length - 1];
    const statusCell = stripWiki(
      (cells[cells.length - 2] ?? "").replace(/^\{\{[^}]+\}\}\s*\|/, "")
    );
    const candidates = parseCandidatesCell(candidatesCell);
    const winner = candidates.find((c) => c.won) ?? null;

    races.push({
      stateAbbr: stateMeta.abbr,
      stateName: stateMeta.name,
      category,
      incumbentName,
      statusText: statusCell,
      candidates,
      winner,
    });
  }

  return races;
}

function incomingRoleTitle(
  category: ParsedExecRace2026["category"],
  stateName: string,
  stateAbbr: string
): string {
  if (category === "attorney_general") {
    return `Attorney General-elect of ${stateName}`;
  }
  if (category === "lieutenant_governor") {
    return `Lieutenant Governor-elect of ${stateName}`;
  }
  if (stateAbbr === "MA" || stateAbbr === "PA" || stateAbbr === "VA") {
    return `Secretary of the Commonwealth-elect of ${stateName}`;
  }
  if (stateAbbr === "CT") {
    return "Secretary of the State-elect of Connecticut";
  }
  return `Secretary of State-elect of ${stateName}`;
}

export async function ingestStateExecutives2026(client: Client): Promise<{
  racesParsed: number;
  reelectedUpdated: number;
  outgoingMarked: number;
  incomingUpserted: number;
  electionRowsInserted: number;
}> {
  const pages: Array<{
    title: string;
    category: ParsedExecRace2026["category"];
  }> = [
    {
      title: "2026_United_States_attorney_general_elections",
      category: "attorney_general",
    },
    {
      title: "2026_United_States_secretary_of_state_elections",
      category: "secretary_of_state",
    },
    {
      title: "2026_United_States_lieutenant_gubernatorial_elections",
      category: "lieutenant_governor",
    },
  ];

  const url = `https://en.wikipedia.org/w/api.php?action=query&prop=revisions&rvprop=content&rvslots=main&redirects=1&format=json&titles=${encodeURIComponent(
    pages.map((p) => p.title).join("|")
  )}`;

  const res = await fetch(url, { headers: { "User-Agent": WIKI_USER_AGENT } });
  if (!res.ok) {
    throw new Error(`Wikipedia 2026 exec fetch failed: HTTP ${res.status}`);
  }
  const json = (await res.json()) as {
    query?: {
      pages?: Record<
        string,
        { title: string; revisions?: Array<{ slots?: { main?: { "*": string } } }> }
      >;
    };
  };

  const allRaces: ParsedExecRace2026[] = [];
  for (const page of Object.values(json.query?.pages ?? {})) {
    const text = page.revisions?.[0]?.slots?.main?.["*"] ?? "";
    if (!text) continue;
    const category: ParsedExecRace2026["category"] = /attorney general/i.test(page.title)
      ? "attorney_general"
      : /secretary of state/i.test(page.title)
        ? "secretary_of_state"
        : "lieutenant_governor";
    const parsed = parseResultsTable(text, category);
    console.log(`  Parsed ${parsed.length} races from ${page.title}`);
    allRaces.push(...parsed);
  }

  let reelectedUpdated = 0;
  let outgoingMarked = 0;
  let incomingUpserted = 0;
  let electionRowsInserted = 0;

  for (const race of allRaces) {
    if (!race.winner) continue;

    const jurRes = await client.query<{ id: number }>(
      `SELECT id FROM jurisdictions WHERE TRIM(state_code) = $1 AND category = $2 LIMIT 1`,
      [race.stateAbbr, race.category]
    );
    if (!jurRes.rows[0]) continue;
    const jurisdictionId = Number(jurRes.rows[0].id);

    const inaugDate = INAUGURATION_DATE_2026_CYCLE[race.stateAbbr] ?? "2027-01-04";
    const termYears = TWO_YEAR_TERM_STATES.has(race.stateAbbr) ? 2 : 4;
    const nextTermEnd = addYearsToIsoDate(inaugDate, termYears);
    const nextElectionDate = TWO_YEAR_TERM_STATES.has(race.stateAbbr)
      ? "2028-11-07"
      : "2030-11-05";

    const existingOfficials = await client.query<{
      id: number;
      full_name: string;
      term_start: unknown;
      term_end: unknown;
    }>(
      `SELECT id, full_name, term_start, term_end
       FROM officials
       WHERE jurisdiction_id = $1
       ORDER BY id ASC`,
      [jurisdictionId]
    );

    const sitting = existingOfficials.rows.find((o) => {
      const ts = o.term_start instanceof Date
        ? o.term_start.toISOString().slice(0, 10)
        : o.term_start ? String(o.term_start).slice(0, 10) : null;
      return !ts || ts <= "2026-12-31";
    });

    const incumbentWon =
      (sitting && matchesPersonName(sitting.full_name, race.winner.name)) ||
      /re-?elected/i.test(race.statusText);

    let winnerOfficialId: number | null = null;

    if (incumbentWon && sitting) {
      winnerOfficialId = Number(sitting.id);
      await client.query(
        `UPDATE officials
         SET term_end = $1::date, last_synced_at = NOW()
         WHERE id = $2`,
        [nextTermEnd, winnerOfficialId]
      );
      await ensureUpcomingElection(client, {
        jurisdictionId,
        officialId: winnerOfficialId,
        electionDate: nextElectionDate,
        electionType: "general",
        status: "projected",
      });
      reelectedUpdated++;
    } else {
      // Incumbent is outgoing (retired, term-limited, or lost re-election)
      if (sitting) {
        await client.query(
          `UPDATE officials
           SET term_end = $1::date, last_synced_at = NOW()
           WHERE id = $2`,
          [inaugDate, Number(sitting.id)]
        );
        // Detach future seat election from outgoing official so civic-service marks them Outgoing
        await client.query(
          `DELETE FROM elections
           WHERE official_id = $1
             AND status IN ('scheduled', 'projected')`,
          [Number(sitting.id)]
        );
        outgoingMarked++;
      }

      // Upsert incoming officeholder-elect
      const existingIncoming = existingOfficials.rows.find((o) =>
        matchesPersonName(o.full_name, race.winner!.name)
      );
      const roleTitle = incomingRoleTitle(
        race.category,
        race.stateName,
        race.stateAbbr
      );
      const governanceNote = `Elected on November 3, 2026 to serve as ${roleTitle.replace(/-elect/i, "")}; scheduled to take office on ${inaugDate}.`;

      if (existingIncoming) {
        winnerOfficialId = Number(existingIncoming.id);
        await client.query(
          `UPDATE officials
           SET role_title = $1, party = COALESCE($2, party),
               term_start = $3::date, term_end = $4::date,
               governance_note = COALESCE(governance_note, $5),
               selection_method = 'elected', last_synced_at = NOW()
           WHERE id = $6`,
          [
            roleTitle,
            race.winner.party,
            inaugDate,
            nextTermEnd,
            governanceNote,
            winnerOfficialId,
          ]
        );
      } else {
        const ins = await client.query<{ id: number }>(
          `INSERT INTO officials (
             jurisdiction_id, full_name, role_title, party,
             term_start, term_end, governance_note, selection_method, last_synced_at
           ) VALUES ($1, $2, $3, $4, $5::date, $6::date, $7, 'elected', NOW())
           RETURNING id`,
          [
            jurisdictionId,
            race.winner.name,
            roleTitle,
            race.winner.party,
            inaugDate,
            nextTermEnd,
            governanceNote,
          ]
        );
        winnerOfficialId = Number(ins.rows[0].id);
      }

      await ensureUpcomingElection(client, {
        jurisdictionId,
        officialId: winnerOfficialId,
        electionDate: nextElectionDate,
        electionType: "general",
        status: "projected",
      });
      incomingUpserted++;
    }

    // Record the Nov 3, 2026 completed general election candidates if not already present
    const existing2026 = await client.query<{ cnt: string }>(
      `SELECT COUNT(*) AS cnt FROM elections
       WHERE jurisdiction_id = $1 AND election_date = $2::date AND status = 'completed'`,
      [jurisdictionId, ELECTION_DATE_2026]
    );
    if (Number(existing2026.rows[0]?.cnt ?? 0) === 0 && race.candidates.length > 0) {
      for (const cand of race.candidates) {
        const isInc = sitting ? matchesPersonName(sitting.full_name, cand.name) : false;
        const candOfficialId = cand.won
          ? winnerOfficialId
          : isInc && sitting
            ? Number(sitting.id)
            : null;
        await client.query(
          `INSERT INTO elections (
             jurisdiction_id, official_id, election_date, election_type, status,
             candidate_name, candidate_party, is_incumbent, vote_share_pct, won_race
           ) VALUES ($1, $2, $3::date, 'general', 'completed', $4, $5, $6, $7, $8)`,
          [
            jurisdictionId,
            candOfficialId,
            ELECTION_DATE_2026,
            cand.name,
            cand.party,
            isInc,
            cand.voteSharePct,
            cand.won,
          ]
        );
        electionRowsInserted++;
      }
    }
  }

  console.log(
    `✓ Synced 2026 Down-Ballot State Executives: ${allRaces.length} races parsed, ${reelectedUpdated} re-elected -> 2031, ${outgoingMarked} outgoing marked, ${incomingUpserted} incoming-elect upserted, ${electionRowsInserted} 2026 race rows added.`
  );

  return {
    racesParsed: allRaces.length,
    reelectedUpdated,
    outgoingMarked,
    incomingUpserted,
    electionRowsInserted,
  };
}
