import type { Client } from "pg";
import {
  STATE_BY_ABBR,
  US_STATES,
  ensureJurisdiction,
  ensureUpcomingElection,
  slugifyDistrict,
  stateOcdPrefix,
  upsertOfficialByNameAndJurisdiction,
} from "./state-fips";

/**
 * Ingests incoming U.S. Senators-elect and U.S. Representatives-elect who won
 * the November 2026 elections and take office on January 3, 2027 (120th Congress),
 * parsed from Wikipedia's structured `List_of_new_members_of_the_120th_United_States_Congress`.
 */

const WIKI_API_URL =
  "https://en.wikipedia.org/w/api.php?action=parse&page=List_of_new_members_of_the_120th_United_States_Congress&prop=wikitext&format=json";

const STATE_BY_NAME = new Map(
  US_STATES.map((s) => [s.name.toLowerCase(), s])
);

function stripWikiMarkup(raw: string): string {
  return raw
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, "")
    .replace(/<ref[^/]*\/>/gi, "")
    .replace(/\{\{efn\|[\s\S]*?\}\}/gi, "")
    .replace(/\[\[[^\]|]+\|([^\]]+)\]\]/g, "$1")
    .replace(/\[\[([^\]]+)\]\]/g, "$1")
    .replace(/\{\{small\|([^}]+)\}\}/gi, "$1")
    .replace(/\{\{[^}]+\}\}/g, "")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/''+/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function parseParty(cell: string): string | null {
  if (
    /party shading\/Democratic/i.test(cell) ||
    /Democratic[–-]Farmer[–-]Labor/i.test(cell) ||
    /\(D(?:FL)?\)/.test(cell)
  ) {
    return "Democratic";
  }
  if (/party shading\/Republican/i.test(cell) || /\(R\)/.test(cell)) {
    return "Republican";
  }
  if (/party shading\/Independent/i.test(cell) || /\(I\)/.test(cell)) {
    return "Independent";
  }
  return null;
}

function parseCandidateName(cell: string): string | null {
  // Handle {{sortname|First|Last|OptionalLink|...}}
  const sortMatch = cell.match(/\{\{sortname\|([^}]+)\}\}/i);
  if (sortMatch) {
    const parts = sortMatch[1]
      .split("|")
      .map((p) => p.trim())
      .filter((p) => p.length > 0 && !p.includes("="));
    if (parts.length >= 2) {
      return `${parts[0]} ${parts[1]}`.replace(/\s+/g, " ").trim();
    }
    if (parts.length === 1) return parts[0];
  }

  // Fallback: [[Target|Display]] or [[Display]]
  const cleaned = cell.replace(/\{\{party shading\/[^}]+\}\}\s*\|?/gi, "");
  const linkMatch = cleaned.match(/\[\[(?:[^\]|]+\|)?([^\]]+)\]\]/);
  if (linkMatch) {
    return linkMatch[1].replace(/\s*\([^)]*\)\s*$/, "").trim();
  }

  return null;
}

function parseTransitionNote(cell: string): string | null {
  const smallMatch = cell.match(/\{\{small\|([\s\S]*?)\}\}/i);
  const text = stripWikiMarkup(smallMatch ? smallMatch[1] : cell);
  if (!text || /^(yes|no)$/i.test(text)) return null;
  // Clean leading Yes/No if small tag wasn't matched
  return text.replace(/^(Yes|No)\s+/i, "").trim() || null;
}

function extractTableForJan2027(sectionText: string): string {
  const startHeading = sectionText.search(/===\s*Taking office January 3,\s*2027\s*===/i);
  if (startHeading === -1) return "";
  const afterHeading = sectionText.slice(startHeading);
  const tableStart = afterHeading.indexOf("{|");
  if (tableStart === -1) return "";
  const tableEnd = afterHeading.indexOf("\n|}", tableStart);
  return tableEnd === -1
    ? afterHeading.slice(tableStart)
    : afterHeading.slice(tableStart, tableEnd);
}

interface IncomingMember {
  chamber: "senate" | "house";
  stateAbbr: string;
  stateName: string;
  districtSlug?: string;
  districtDisplay?: string;
  fullName: string;
  party: string | null;
  transitionDetail: string | null;
}

function parseIncomingMembersFromWikitext(wikitext: string): IncomingMember[] {
  const results: IncomingMember[] = [];

  const senateIdx = wikitext.indexOf("== Senate ==");
  const houseIdx = wikitext.indexOf("== House of Representatives ==");
  if (senateIdx === -1 || houseIdx === -1) return results;

  const senateSection = wikitext.slice(senateIdx, houseIdx);
  const houseSection = wikitext.slice(houseIdx);

  // 1. Parse Senate-elect table
  const senateTable = extractTableForJan2027(senateSection);
  const senateRows = senateTable.split(/\r?\n\|-\s*\r?\n/).slice(1);
  for (const row of senateRows) {
    const lines = row.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length < 4) continue;
    const stateCell = lines[0];
    const stateText = stripWikiMarkup(stateCell.replace(/^[!|]\s*/, ""));
    const stMeta = STATE_BY_NAME.get(stateText.toLowerCase());
    if (!stMeta) continue;

    // Find the name cell (contains sortname or party shading)
    const nameCellIdx = lines.findIndex(
      (l) => /sortname|party shading/i.test(l)
    );
    if (nameCellIdx === -1) continue;
    const nameCell = lines[nameCellIdx];
    const fullName = parseCandidateName(nameCell);
    if (!fullName) continue;
    const party = parseParty(nameCell);

    // Transition cell usually appears 2 cells after nameCell (after Seniority)
    const transCell =
      lines.find((l, idx) => idx > nameCellIdx && /replacing|defeated|succeed/i.test(l)) ??
      lines[nameCellIdx + 2] ??
      "";
    const transitionDetail = parseTransitionNote(transCell);

    results.push({
      chamber: "senate",
      stateAbbr: stMeta.abbr,
      stateName: stMeta.name,
      fullName,
      party,
      transitionDetail,
    });
  }

  // 2. Parse House-elect table
  const houseTable = extractTableForJan2027(houseSection);
  const houseRows = houseTable.split(/\r?\n\|-\s*\r?\n/).slice(1);
  for (const row of houseRows) {
    const lines = row.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length < 3) continue;

    // Match {{ushr|AL|1|X}} or {{ushr|AK|AL|X}}
    const ushrMatch = lines[0].match(/\{\{ushr\|([A-Z]{2})\|([^|}\s]+)/i);
    if (!ushrMatch) continue;
    const stateAbbr = ushrMatch[1].toUpperCase();
    const rawDist = ushrMatch[2].trim().toUpperCase();
    const stMeta = STATE_BY_ABBR.get(stateAbbr);
    if (!stMeta) continue;

    const isAtLarge = rawDist === "AL" || rawDist === "0" || rawDist === "AT-LARGE";
    const districtSlug = isAtLarge ? "at-large" : slugifyDistrict(rawDist);
    const districtDisplay = isAtLarge
      ? `${stMeta.name} At-Large Congressional District`
      : `${stMeta.name} Congressional District ${districtSlug}`;

    const nameCellIdx = lines.findIndex((l) => /sortname|party shading/i.test(l));
    if (nameCellIdx === -1) continue;
    const nameCell = lines[nameCellIdx];
    const fullName = parseCandidateName(nameCell);
    if (!fullName) continue;
    const party = parseParty(nameCell);

    const transCell =
      lines.find((l, idx) => idx > nameCellIdx && /replacing|defeated|succeed/i.test(l)) ??
      lines[nameCellIdx + 1] ??
      "";
    const transitionDetail = parseTransitionNote(transCell);

    results.push({
      chamber: "house",
      stateAbbr: stMeta.abbr,
      stateName: stMeta.name,
      districtSlug,
      districtDisplay,
      fullName,
      party,
      transitionDetail,
    });
  }

  return results;
}

export async function ingestIncoming120thCongress(
  client: Client,
  allowedStates: Set<string> | null
): Promise<{ senatorsElect: number; repsElect: number }> {
  console.log(
    "Fetching incoming 120th Congress members-elect (taking office Jan 3, 2027)..."
  );

  const res = await fetch(WIKI_API_URL, {
    headers: {
      "User-Agent": "civic-portal-prealpha-ingest/0.1 (nonpartisan civic directory)",
    },
  });
  if (!res.ok) {
    throw new Error(`Wikipedia API returned HTTP ${res.status}`);
  }
  const json = (await res.json()) as {
    parse?: { wikitext?: { "*"?: string } };
  };
  const wikitext = json.parse?.wikitext?.["*"] ?? "";
  if (!wikitext) {
    throw new Error("Empty wikitext response for 120th Congress page");
  }

  const parsed = parseIncomingMembersFromWikitext(wikitext).filter(
    (m) => !allowedStates || allowedStates.has(m.stateAbbr)
  );

  let senatorsElect = 0;
  let repsElect = 0;

  for (const member of parsed) {
    const prefix = stateOcdPrefix(member.stateAbbr);
    const isSenate = member.chamber === "senate";
    const category = isSenate ? "us_senate" : "us_house";
    const externalOcdId = isSenate
      ? prefix
      : `${prefix}/cd:${member.districtSlug}`;
    const jurisdictionName = isSenate
      ? `${member.stateName} — U.S. Senate`
      : member.districtDisplay!;

    const jurisdictionId = await ensureJurisdiction(client, {
      level: "federal",
      category,
      stateCode: member.stateAbbr,
      name: jurisdictionName,
      externalOcdId,
    });

    // Skip if already seated in this exact jurisdiction with a current/past term_start
    const alreadySeated = await client.query<{ id: number; term_start: Date | string | null }>(
      `SELECT id, term_start FROM officials
       WHERE jurisdiction_id = $1 AND LOWER(full_name) = LOWER($2)
       LIMIT 1`,
      [jurisdictionId, member.fullName]
    );
    if (alreadySeated.rows[0]) {
      const ts = alreadySeated.rows[0].term_start;
      const tsStr =
        ts instanceof Date ? ts.toISOString().slice(0, 10) : ts ? String(ts).slice(0, 10) : null;
      if (tsStr && tsStr <= "2026-12-31") {
        continue; // Already seated as current official in this seat
      }
    }

    const noteParts = [
      "Elected in November 2026; scheduled to take office January 3, 2027 (120th Congress).",
    ];
    if (member.transitionDetail) {
      noteParts.push(`${member.transitionDetail}.`);
    }
    noteParts.push(
      "Official congressional contact details and roll-call voting records will populate once sworn in."
    );

    const officialId = await upsertOfficialByNameAndJurisdiction(client, {
      jurisdictionId,
      fullName: member.fullName,
      roleTitle: isSenate ? "U.S. Senator-elect" : "U.S. Representative-elect",
      party: member.party,
      termStart: "2027-01-03",
      termEnd: isSenate ? "2033-01-03" : "2029-01-03",
      officePhone: null,
      websiteUrl: isSenate
        ? "https://www.senate.gov/"
        : "https://www.house.gov/",
      emailOrForm: null,
      governanceNote: noteParts.join(" "),
    });

    // Clear stale projected future elections attached to outgoing officials in this seat
    await client.query(
      `DELETE FROM elections e
       USING officials o
       WHERE e.official_id = o.id
         AND o.jurisdiction_id = $1
         AND o.id <> $2
         AND o.term_end IS NOT NULL
         AND o.term_end <= '2027-02-01'
         AND e.status IN ('projected', 'scheduled')
         AND e.election_date >= '2027-01-01'`,
      [jurisdictionId, officialId]
    );

    await ensureUpcomingElection(client, {
      jurisdictionId,
      officialId,
      electionDate: isSenate ? "2032-11-02" : "2028-11-07",
      electionType: "general",
      status: "projected",
    });

    if (isSenate) senatorsElect++;
    else repsElect++;
  }

  console.log(
    `✓ Incoming 120th Congress synced: ${senatorsElect} U.S. Senators-elect, ${repsElect} U.S. Representatives-elect`
  );
  return { senatorsElect, repsElect };
}
