import type { Client } from "pg";
import { ensureUpcomingElection, US_STATES } from "./state-fips";

const WIKI_50_LARGEST =
  "https://en.wikipedia.org/w/api.php?action=parse&page=List_of_mayors_of_the_50_largest_cities_in_the_United_States&prop=wikitext&format=json";
const WIKI_2027_ELECTIONS =
  "https://en.wikipedia.org/w/api.php?action=parse&page=2027_United_States_elections&prop=wikitext&format=json";

const STATE_BY_NAME = new Map(
  US_STATES.map((s) => [s.name.toLowerCase(), s.abbr])
);

/**
 * Verified statutory municipal election dates for major cities that hold
 * non-November (spring/summer) or fixed-calendar general mayoral elections.
 * Key format: `${STATE_CODE}|${normalizedCityName}`
 */
const VERIFIED_CHARTER_MAYOR_ELECTIONS: Record<
  string,
  { date: string; status: "scheduled" | "projected" }
> = {
  "IL|chicago": { date: "2027-02-23", status: "scheduled" },
  "FL|tampa": { date: "2027-03-02", status: "scheduled" },
  "FL|jacksonville": { date: "2027-03-23", status: "scheduled" },
  "AK|anchorage": { date: "2027-04-06", status: "scheduled" },
  "CO|colorado springs": { date: "2027-04-06", status: "scheduled" },
  "CO|denver": { date: "2027-04-06", status: "scheduled" },
  "WI|madison": { date: "2027-04-06", status: "scheduled" },
  "WI|milwaukee": { date: "2028-04-04", status: "projected" },
  "TX|dallas": { date: "2027-05-01", status: "scheduled" },
  "TX|fort worth": { date: "2027-05-01", status: "scheduled" },
  "TX|arlington": { date: "2027-05-01", status: "scheduled" },
  "TX|plano": { date: "2029-05-05", status: "projected" },
  "TX|san antonio": { date: "2029-05-05", status: "projected" },
  "NE|lincoln": { date: "2027-05-04", status: "scheduled" },
  "NE|omaha": { date: "2029-05-08", status: "projected" },
  "MO|kansas city": { date: "2027-06-22", status: "scheduled" },
  "TN|nashville": { date: "2027-08-05", status: "scheduled" },
  "TN|memphis": { date: "2027-10-07", status: "scheduled" },
  "LA|new orleans": { date: "2029-10-13", status: "projected" },
  "PA|philadelphia": { date: "2027-11-02", status: "scheduled" },
  "TX|houston": { date: "2027-11-02", status: "scheduled" },
  "IN|indianapolis": { date: "2027-11-02", status: "scheduled" },
  "OH|columbus": { date: "2027-11-02", status: "scheduled" },
  "UT|salt lake city": { date: "2027-11-02", status: "scheduled" },
  "AZ|tucson": { date: "2027-11-02", status: "scheduled" },
  "NC|charlotte": { date: "2027-11-02", status: "scheduled" },
  "NC|durham": { date: "2027-11-02", status: "scheduled" },
  "NC|raleigh": { date: "2028-11-07", status: "projected" },
  "NY|new york": { date: "2029-11-06", status: "projected" },
  "NY|new york city": { date: "2029-11-06", status: "projected" },
  "CA|los angeles": { date: "2030-11-05", status: "projected" },
  "CA|san francisco": { date: "2028-11-07", status: "projected" },
  "CA|san diego": { date: "2028-11-07", status: "projected" },
  "CA|san jose": { date: "2028-11-07", status: "projected" },
  "CA|sacramento": { date: "2028-11-07", status: "projected" },
  "CA|fresno": { date: "2028-11-07", status: "projected" },
  "OR|portland": { date: "2028-11-07", status: "projected" },
  "WA|seattle": { date: "2029-11-06", status: "projected" },
  "AZ|phoenix": { date: "2028-11-07", status: "projected" },
  "TX|austin": { date: "2028-11-07", status: "projected" },
  "TX|el paso": { date: "2028-11-07", status: "projected" },
  "MA|boston": { date: "2029-11-06", status: "projected" },
  "GA|atlanta": { date: "2029-11-06", status: "projected" },
  "MI|detroit": { date: "2029-11-06", status: "projected" },
  "MN|minneapolis": { date: "2029-11-06", status: "projected" },
  "MN|saint paul": { date: "2029-11-06", status: "projected" },
  "DC|washington": { date: "2030-11-05", status: "projected" },
  "MD|baltimore": { date: "2028-11-07", status: "projected" },
  "NV|las vegas": { date: "2028-11-07", status: "projected" },
  "OK|oklahoma city": { date: "2027-02-09", status: "scheduled" },
  "OK|tulsa": { date: "2028-11-07", status: "projected" },
  "NM|albuquerque": { date: "2029-11-04", status: "projected" },
  "KY|louisville": { date: "2030-11-05", status: "projected" },
  "HI|honolulu": { date: "2028-11-07", status: "projected" },
  "VA|virginia beach": { date: "2028-11-07", status: "projected" },
  "VA|richmond": { date: "2028-11-07", status: "projected" },
  "FL|miami": { date: "2029-11-06", status: "projected" },
};

function normalizeCityKey(rawName: string): string {
  return rawName
    .replace(/^City of\s+/i, "")
    .replace(/^Town of\s+/i, "")
    .replace(/^Municipality of\s+/i, "")
    .replace(/,\s*[A-Za-z.\s]+$/, "")
    .replace(/\bSt\.\s+/gi, "Saint ")
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function stripWiki(raw: string): string {
  return raw
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, "")
    .replace(/<ref[^/]*\/>/gi, "")
    .replace(/\{\{efn\|[\s\S]*?\}\}/gi, "")
    .replace(/\[\[[^\]|]+\|([^\]]+)\]\]/g, "$1")
    .replace(/\[\[([^\]]+)\]\]/g, "$1")
    .replace(/\{\{[^}]+\}\}/g, "")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function novemberElectionDateForYear(year: number): string {
  const nov1 = new Date(Date.UTC(year, 10, 1));
  const dow = nov1.getUTCDay();
  const firstMonday = dow <= 1 ? 1 + (1 - dow) : 1 + (8 - dow);
  const electionDay = firstMonday + 1;
  return `${year}-11-${String(electionDay).padStart(2, "0")}`;
}

async function fetchWikiWikitext(url: string): Promise<string> {
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": "civic-portal-prealpha-ingest/0.1 (nonpartisan civic directory)",
      },
    });
    if (!res.ok) return "";
    const json = (await res.json()) as {
      parse?: { wikitext?: { "*"?: string } };
    };
    return json.parse?.wikitext?.["*"] ?? "";
  } catch {
    return "";
  }
}

function parseWikipediaMayorYears(
  wiki50: string,
  wiki2027: string
): Map<string, number> {
  const yearByKey = new Map<string, number>();

  // 1. Parse 50 largest cities table (City=col 3, State=col 4, Next Election=col 9)
  const tableIdx = wiki50.indexOf("!Name");
  if (tableIdx !== -1) {
    const tableBody = wiki50.slice(tableIdx);
    const rows = tableBody.split(/\r?\n\|-\s*\r?\n/).slice(1);
    for (const row of rows) {
      const cells = row
        .split(/\r?\n[|!]/)
        .map((c) => c.trim())
        .filter(Boolean);
      if (cells.length < 10) continue;
      const city = normalizeCityKey(stripWiki(cells[3]));
      const stateName = stripWiki(cells[4]).toLowerCase();
      const stateAbbr = STATE_BY_NAME.get(stateName);
      if (!city || !stateAbbr) continue;

      const nextText = stripWiki(cells[9]);
      const yrMatch = nextText.match(/\b(202[7-9]|203[0-2])\b/);
      if (yrMatch) {
        yearByKey.set(`${stateAbbr}|${city}`, Number(yrMatch[1]));
      }
    }
  }

  // 2. Parse 2027 United States elections -> Mayoral elections bullet lists
  const mayoralIdx = wiki2027.indexOf("===Mayoral elections===");
  if (mayoralIdx !== -1) {
    const sectionEnd = wiki2027.indexOf("\n==", mayoralIdx + 20);
    const mayoralText =
      sectionEnd === -1
        ? wiki2027.slice(mayoralIdx)
        : wiki2027.slice(mayoralIdx, sectionEnd);
    const lines = mayoralText.split(/\r?\n/);
    for (const line of lines) {
      if (!line.startsWith("*")) continue;
      const cleaned = stripWiki(line.slice(1));
      const colonIdx = cleaned.indexOf(":");
      if (colonIdx === -1) continue;
      const locationPart = cleaned.slice(0, colonIdx).trim();
      const parts = locationPart.split(",").map((p) => p.trim());
      if (parts.length < 2) continue;
      const stateAbbr = STATE_BY_NAME.get(parts[parts.length - 1].toLowerCase());
      const city = normalizeCityKey(parts[0]);
      if (stateAbbr && city && !yearByKey.has(`${stateAbbr}|${city}`)) {
        yearByKey.set(`${stateAbbr}|${city}`, 2027);
      }
    }
  }

  return yearByKey;
}

/**
 * Derives a projected upcoming election date from a verified future term_end date
 * when no charter-specific or Wikipedia entry matched.
 */
function projectElectionFromTermEnd(termEndIso: string): string | null {
  const year = Number.parseInt(termEndIso.slice(0, 4), 10);
  const month = Number.parseInt(termEndIso.slice(5, 7), 10);
  if (!Number.isFinite(year) || !Number.isFinite(month)) return null;

  // Term ending in Jan/Feb 2027 means the election already occurred in Nov 2026;
  // do not invent a misleading past or speculative date without knowing outcome.
  if (year < 2027 || (year === 2027 && month <= 2)) {
    return null;
  }

  // Jan/Feb inauguration -> general election is November of the prior year
  if (month <= 2) {
    const elecYear = year - 1;
    if (elecYear < 2027) return null;
    return novemberElectionDateForYear(elecYear);
  }

  // Spring/Summer term end (Mar-Aug) -> projected election ~2 months prior (1st Tuesday)
  if (month <= 8) {
    const targetMonth = Math.max(2, month - 2);
    const d1 = new Date(Date.UTC(year, targetMonth - 1, 1));
    const dow = d1.getUTCDay();
    const firstTuesday = dow <= 2 ? 1 + (2 - dow) : 1 + (9 - dow);
    return `${year}-${String(targetMonth).padStart(2, "0")}-${String(firstTuesday).padStart(2, "0")}`;
  }

  // Fall/Dec term end (Sep-Dec) -> standard November general election of that year
  return novemberElectionDateForYear(year);
}

export async function ingestMayorUpcomingElections(
  client: Client
): Promise<{
  totalMayors: number;
  populated: number;
  bySource: { charter: number; wikipedia: number; termEndDerived: number };
}> {
  const [wiki50, wiki2027] = await Promise.all([
    fetchWikiWikitext(WIKI_50_LARGEST),
    fetchWikiWikitext(WIKI_2027_ELECTIONS),
  ]);

  const wikiYears = parseWikipediaMayorYears(wiki50, wiki2027);
  console.log(`Parsed ${wikiYears.size} municipal next-election years from Wikipedia.`);

  const mayorsRes = await client.query<{
    id: number;
    jurisdiction_id: number;
    full_name: string;
    state_code: string;
    jurisdiction_name: string;
    term_end: Date | string | null;
  }>(
    `SELECT o.id, o.jurisdiction_id, o.full_name, TRIM(j.state_code) AS state_code,
            j.name AS jurisdiction_name, o.term_end
     FROM officials o
     JOIN jurisdictions j ON j.id = o.jurisdiction_id
     WHERE j.category = 'mayor'
     ORDER BY j.state_code, j.name`
  );

  let populated = 0;
  const bySource = { charter: 0, wikipedia: 0, termEndDerived: 0 };

  for (const row of mayorsRes.rows) {
    const cityKey = `${row.state_code}|${normalizeCityKey(row.jurisdiction_name)}`;
    const termEndIso =
      row.term_end instanceof Date
        ? row.term_end.toISOString().slice(0, 10)
        : row.term_end
          ? String(row.term_end).slice(0, 10)
          : null;

    let electionDate: string | null = null;
    let status: "scheduled" | "projected" = "projected";

    const charterHit = VERIFIED_CHARTER_MAYOR_ELECTIONS[cityKey];
    if (charterHit) {
      electionDate = charterHit.date;
      status = charterHit.status;
      bySource.charter++;
    } else if (wikiYears.has(cityKey)) {
      electionDate = novemberElectionDateForYear(wikiYears.get(cityKey)!);
      status = "projected";
      bySource.wikipedia++;
    } else if (termEndIso) {
      const derived = projectElectionFromTermEnd(termEndIso);
      if (derived) {
        electionDate = derived;
        status = "projected";
        bySource.termEndDerived++;
      }
    }

    if (!electionDate) continue;

    await ensureUpcomingElection(client, {
      jurisdictionId: Number(row.jurisdiction_id),
      officialId: Number(row.id),
      electionDate,
      electionType: "general",
      status,
    });
    populated++;
  }

  console.log(
    `✓ Populated upcoming mayoral elections for ${populated}/${mayorsRes.rows.length} mayors ` +
      `(charter: ${bySource.charter}, wikipedia: ${bySource.wikipedia}, term_end: ${bySource.termEndDerived}).`
  );

  return {
    totalMayors: mayorsRes.rows.length,
    populated,
    bySource,
  };
}
