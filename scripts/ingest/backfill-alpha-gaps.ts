import type { Client } from "pg";
import {
  STATE_BY_ABBR,
  STATE_BY_FIPS,
  US_STATES,
  ensureJurisdiction,
  ensureUpcomingElection,
  slugifyPlace,
  stateOcdPrefix,
  upsertOfficialByNameAndJurisdiction,
} from "./state-fips";
import { matchesPersonName, normalizePartyLabel } from "./incumbency";

const WIKI_USER_AGENT =
  "CivicLookupPortal/0.1 (https://civic-portal-eta.vercel.app; nonpartisan civic lookup)";

const STATE_BY_NAME = new Map(
  US_STATES.map((s) => [s.name.toLowerCase(), s])
);

const NO_SOS_STATES = new Set(["AK", "HI", "UT"]);
const NO_LTGOV_STATES = new Set(["ME", "NH", "OR", "WY"]);

const APPOINTED_AG_STATES: Record<string, string> = {
  AK: "Governor of Alaska",
  HI: "Governor of Hawaii",
  ME: "Maine Legislature",
  NH: "Governor of New Hampshire",
  NJ: "Governor of New Jersey",
  TN: "Tennessee Supreme Court",
  WY: "Governor of Wyoming",
};

const APPOINTED_SOS_STATES: Record<string, string> = {
  DE: "Governor of Delaware",
  FL: "Governor of Florida",
  ME: "Maine Legislature",
  MD: "Governor of Maryland",
  NH: "New Hampshire General Court",
  NJ: "Governor of New Jersey",
  NY: "Governor of New York",
  OK: "Governor of Oklahoma",
  PA: "Governor of Pennsylvania",
  TN: "Tennessee General Assembly",
  TX: "Governor of Texas",
  VA: "Governor of Virginia",
};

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

// Authoritative official .gov URLs for all 50 State Treasurers + D.C.
const STATE_TREASURER_PORTALS: Record<string, string> = {
  AL: "https://treasury.alabama.gov/",
  AK: "https://treasury.dor.alaska.gov/",
  AZ: "https://www.aztreasury.gov/",
  AR: "https://www.artreasury.gov/",
  CA: "https://www.treasurer.ca.gov/",
  CO: "https://treasury.colorado.gov/",
  CT: "https://portal.ct.gov/ott",
  DE: "https://treasurer.delaware.gov/",
  DC: "https://cfo.dc.gov/page/office-finance-and-treasury",
  FL: "https://www.myfloridacfo.com/",
  GA: "https://ost.georgia.gov/",
  HI: "https://budget.hawaii.gov/",
  ID: "https://sto.idaho.gov/",
  IL: "https://illinoistreasurer.gov/",
  IN: "https://www.in.gov/tos/",
  IA: "https://www.iowatreasurer.gov/",
  KS: "https://kansasstatetreasurer.com/",
  KY: "https://treasury.ky.gov/",
  LA: "https://www.latreasury.com/",
  ME: "https://www.maine.gov/treasurer/",
  MD: "https://treasurer.state.md.us/",
  MA: "https://www.mass.gov/orgs/office-of-the-state-treasurer-and-receiver-general",
  MI: "https://www.michigan.gov/treasury",
  MN: "https://mn.gov/mmb/",
  MS: "https://treasury.ms.gov/",
  MO: "https://treasurer.mo.gov/",
  MT: "https://doa.mt.gov/",
  NE: "https://treasurer.nebraska.gov/",
  NV: "https://www.nevadatreasurer.gov/",
  NH: "https://www.nh.gov/treasury/",
  NJ: "https://www.nj.gov/treasury/",
  NM: "https://www.nmsto.gov/",
  NY: "https://www.osc.ny.gov/",
  NC: "https://www.nctreasurer.com/",
  ND: "https://www.treasurer.nd.gov/",
  OH: "https://tos.ohio.gov/",
  OK: "https://oklahoma.gov/treasurer.html",
  OR: "https://www.oregon.gov/treasury/",
  PA: "https://www.patreasury.gov/",
  RI: "https://treasury.ri.gov/",
  SC: "https://treasurer.sc.gov/",
  SD: "https://sdtreasurer.gov/",
  TN: "https://treasury.tn.gov/",
  TX: "https://comptroller.texas.gov/",
  UT: "https://treasurer.utah.gov/",
  VT: "https://www.vermonttreasurer.gov/",
  VA: "https://www.trs.virginia.gov/",
  WA: "https://tre.wa.gov/",
  WV: "https://www.wvtreasury.gov/",
  WI: "https://statetreasurer.wi.gov/",
  WY: "https://statetreasurer.wyo.gov/",
};

// Official .gov URLs for newly added missing SoS / AG / LtGov seats
const EXEC_PORTAL_FALLBACKS: Record<string, string> = {
  "AG:AK": "https://law.alaska.gov/",
  "AG:HI": "https://ag.hawaii.gov/",
  "AG:NH": "https://www.doj.nh.gov/",
  "LTGOV:AK": "https://ltgov.alaska.gov/",
  "LTGOV:HI": "https://ltgov.hawaii.gov/",
  "LTGOV:NJ": "https://nj.gov/state/",
  "LTGOV:TN": "https://www.capitol.tn.gov/senate/speaker.html",
  "LTGOV:WV": "https://www.wvlegislature.gov/Senate1/president.cfm",
  "LTGOV:AZ": "https://azgovernor.gov/",
  "SOS:IL": "https://www.ilsos.gov/",
  "SOS:KY": "https://www.sos.ky.gov/",
  "SOS:LA": "https://www.sos.la.gov/",
  "SOS:MD": "https://sos.maryland.gov/",
  "SOS:ME": "https://www.maine.gov/sos/",
  "SOS:MO": "https://www.sos.mo.gov/",
  "SOS:MS": "https://www.sos.ms.gov/",
  "SOS:MT": "https://sosmt.gov/",
  "SOS:NC": "https://www.sosnc.gov/",
  "SOS:NH": "https://www.sos.nh.gov/",
  "SOS:NJ": "https://nj.gov/state/",
  "SOS:NM": "https://www.sos.nm.gov/",
  "SOS:NY": "https://dos.ny.gov/",
  "SOS:OK": "https://www.sos.ok.gov/",
  "SOS:TN": "https://sos.tn.gov/",
  "SOS:VA": "https://www.commonwealth.virginia.gov/",
  "SOS:WI": "https://sos.wi.gov/",
  "SOS:WV": "https://sos.wv.gov/",
};

function addYearsToIsoDate(iso: string, years: number): string {
  const [y, m, d] = iso.split("-");
  return `${Number(y) + years}-${m}-${d}`;
}

function stripWikiMarkup(raw: string): string {
  let s = raw
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, "")
    .replace(/<ref[^>]*\/>/gi, "");

  for (let i = 0; i < 4; i++) {
    s = s
      .replace(/\{\{(?:efn|note|sfn|cite [a-z]+)[^}]*\}\}/gi, "")
      .replace(/\{\{sortname\|([^|}]+)\|([^|}]+)(?:\|[^}]*)?\}\}/gi, "$1 $2")
      .replace(/\{\{sort\|[^|]+\|([^}]+)\}\}/gi, "$1")
      .replace(/\{\{(?:nowrap|small|abbr)\|([^|}]+)(?:\|[^}]*)?\}\}/gi, "$1")
      .replace(/\{\{party shading\/[^}]*\}\}/gi, "")
      .replace(/\{\{party cell\|[^}]*\}\}/gi, "")
      .replace(/\{\{dts\|[^}]*\}\}/gi, "")
      .replace(/\{\{n\/a(?:\|[^}]*)?\}\}/gi, "");
  }

  return s
    .replace(/\[\[(?:[^|\]]+\|)?([^\]]+)\]\]/g, "$1")
    .replace(/'''?/g, "")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function parseDtsDate(raw: string): string | null {
  const cleaned = raw.replace(/<!--[\s\S]*?-->/g, "");
  const m = cleaned.match(/\{\{dts\|(?:format=[a-z]+\|)?(\d{4})\|(\d{1,2})\|(\d{1,2})/i);
  if (m) {
    return `${m[1]}-${String(Number(m[2])).padStart(2, "0")}-${String(Number(m[3])).padStart(2, "0")}`;
  }
  const iso = stripWikiMarkup(cleaned).match(/\b(\d{4}-\d{2}-\d{2})\b/);
  return iso ? iso[1] : null;
}

function cleanParty(raw: string | null | undefined): string | null {
  const normalized = normalizePartyLabel(raw ?? undefined);
  if (!normalized) return null;
  if (/^dfl$/i.test(normalized) || /democrat/i.test(normalized)) return "Democratic";
  if (/republican/i.test(normalized)) return "Republican";
  if (/progressive/i.test(normalized)) return "Progressive";
  if (/independent/i.test(normalized)) return "Independent";
  if (/nonpartisan/i.test(normalized)) return "Nonpartisan";
  if (/libertarian/i.test(normalized)) return "Libertarian";
  if (/green/i.test(normalized)) return "Green";
  return normalized;
}

function extractUrl(raw: string): string | null {
  const cleaned = raw.replace(/<!--[\s\S]*?-->/g, "");
  const tmpl = cleaned.match(/\{\{(?:url|official website)\s*\|(?:1=)?([^|}\s]+)/i);
  if (tmpl) {
    const v = tmpl[1].trim();
    if (/^https?:\/\//i.test(v)) return v;
    if (/^[a-z0-9.-]+\.[a-z]{2,}/i.test(v)) return `https://${v}`;
  }
  const ext = cleaned.match(/\[(https?:\/\/[^\s\]]+)/i);
  if (ext) return ext[1].trim();
  const bare = cleaned.match(/(https?:\/\/[^\s<>\]|}]+)/i);
  return bare ? bare[1].trim() : null;
}

async function fetchWikiRevisions(
  titles: string[],
  opts: { section0?: boolean; includeWikibaseItem?: boolean } = {}
): Promise<
  Array<{
    requested: string;
    title: string;
    wikitext: string | null;
    qid: string | null;
  }>
> {
  const results: Array<{
    requested: string;
    title: string;
    wikitext: string | null;
    qid: string | null;
  }> = [];

  const unique = Array.from(new Set(titles.filter(Boolean)));
  for (let i = 0; i < unique.length; i += 25) {
    const chunk = unique.slice(i, i + 25);
    const props = opts.includeWikibaseItem ? "pageprops|revisions" : "revisions";
    const extra = [
      opts.includeWikibaseItem ? "ppprop=wikibase_item" : "",
      opts.section0 ? "rvsection=0" : "",
    ]
      .filter(Boolean)
      .join("&");

    const url = `https://en.wikipedia.org/w/api.php?action=query&prop=${props}&rvprop=content&rvslots=main&redirects=1&format=json${
      extra ? `&${extra}` : ""
    }&titles=${encodeURIComponent(chunk.join("|"))}`;

    try {
      const res = await fetch(url, {
        headers: { "User-Agent": WIKI_USER_AGENT },
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) continue;
      const json = (await res.json()) as {
        query?: {
          normalized?: Array<{ from: string; to: string }>;
          redirects?: Array<{ from: string; to: string }>;
          pages?: Record<
            string,
            {
              title: string;
              missing?: string;
              pageprops?: { wikibase_item?: string };
              revisions?: Array<{ slots?: { main?: { "*": string } } }>;
            }
          >;
        };
      };

      const normMap = new Map<string, string>();
      for (const n of json.query?.normalized ?? []) normMap.set(n.from, n.to);
      const redirMap = new Map<string, string>();
      for (const r of json.query?.redirects ?? []) redirMap.set(r.from, r.to);

      const pageByTitle = new Map<
        string,
        { title: string; wikitext: string | null; qid: string | null }
      >();
      for (const p of Object.values(json.query?.pages ?? {})) {
        if (p.missing !== undefined) continue;
        pageByTitle.set(p.title, {
          title: p.title,
          wikitext: p.revisions?.[0]?.slots?.main?.["*"] ?? null,
          qid: p.pageprops?.wikibase_item ?? null,
        });
      }

      for (const req of chunk) {
        let resolved = normMap.get(req) ?? req;
        resolved = redirMap.get(resolved) ?? resolved;
        const hit = pageByTitle.get(resolved);
        results.push({
          requested: req,
          title: hit?.title ?? resolved,
          wikitext: hit?.wikitext ?? null,
          qid: hit?.qid ?? null,
        });
      }
    } catch {
      // Skip transient batch error
    }
  }

  return results;
}

function parseTableWithRowHeaders(wikitext: string): { headers: string[]; rows: string[][] } | null {
  const cleaned = wikitext.replace(/<!--[\s\S]*?-->/g, "");
  const tblMatch = cleaned.match(/\{\|[^\n]*wikitable[\s\S]*?\|\}/i);
  if (!tblMatch) return null;

  const blocks = tblMatch[0].split(/\n\|-[^\n]*/);
  let headers: string[] = [];
  const rows: string[][] = [];

  for (const block of blocks) {
    const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
    const hCells: string[] = [];
    const rowCells: string[] = [];
    let isHeaderRow = false;

    for (const line of lines) {
      if (line.startsWith("{|") || line.startsWith("|+") || line.startsWith("|}")) continue;
      if (line.startsWith("!")) {
        const isRowScope = /scope\s*=\s*"?row"?/i.test(line);
        if (!isRowScope && headers.length === 0) {
          isHeaderRow = true;
          for (const p of line.slice(1).split("!!")) {
            const stripped = p.replace(/^\s*(?:scope|style|class|align|width|rowspan|colspan)[^|]*\|/i, "");
            hCells.push(stripWikiMarkup(stripped).toLowerCase());
          }
        } else {
          for (const p of line.slice(1).split("!!")) {
            const stripped = p.replace(/^\s*(?:scope|style|class|align|width|rowspan|colspan)[^|]*\|/i, "");
            rowCells.push(stripped.trim());
          }
        }
      } else if (line.startsWith("|")) {
        for (const p of line.slice(1).split("||")) {
          let cell = p.trim();
          if (/^style\s*=\s*"[^"]*background-color[^"]*"\s*\|\s*$/i.test(cell)) continue;
          if (
            /^(?:style|align|class|scope|rowspan|colspan|data-sort-value)/i.test(cell) ||
            /^\{\{(?:party shading|party cell)/i.test(cell)
          ) {
            const pipeIdx = cell.indexOf("|");
            if (pipeIdx >= 0) {
              const prefix = cell.slice(0, pipeIdx);
              const rest = cell.slice(pipeIdx + 1).trim();
              cell = /party (?:shading|cell)/i.test(prefix) ? `${prefix} ${rest}` : rest;
            }
          }
          rowCells.push(cell);
        }
      }
    }

    if (isHeaderRow && hCells.length >= 3 && headers.length === 0) {
      headers = hCells;
    } else if (rowCells.length >= 3 && headers.length > 0) {
      rows.push(rowCells);
    }
  }

  return headers.length > 0 ? { headers, rows } : null;
}

/**
 * #1: Backfill missing Secretaries of State (18 real states), Attorneys General (3 states),
 * and Lieutenant Governors (5 real states) from Wikipedia canonical state officer tables.
 */
async function backfillMissingStateExecutives(client: Client): Promise<{
  sosAdded: number;
  agAdded: number;
  ltGovAdded: number;
  zipMappingsAdded: number;
}> {
  const existing = await client.query<{ state_code: string; category: string }>(
    `SELECT DISTINCT TRIM(j.state_code) AS state_code, j.category
     FROM officials o
     JOIN jurisdictions j ON j.id = o.jurisdiction_id
     WHERE j.category IN ('secretary_of_state', 'attorney_general', 'lieutenant_governor')`
  );
  const existingSet = new Set(existing.rows.map((r) => `${r.category}|${r.state_code}`));

  const pages = await fetchWikiRevisions([
    "Secretary_of_state_(U.S._state_government)",
    "State_attorney_general",
    "List_of_current_United_States_lieutenant_governors",
  ]);

  let sosAdded = 0;
  let agAdded = 0;
  let ltGovAdded = 0;

  for (const page of pages) {
    if (!page.wikitext) continue;
    const parsed = parseTableWithRowHeaders(page.wikitext);
    if (!parsed) continue;
    const { headers, rows } = parsed;

    const isSos = /secretary of state/i.test(page.title);
    const isAg = /attorney general/i.test(page.title);
    const category = isSos
      ? "secretary_of_state"
      : isAg
        ? "attorney_general"
        : "lieutenant_governor";

    const nameIdx = headers.findIndex((h) => /name|incumbent/i.test(h));
    const stateIdx = headers.findIndex((h) => /^state$/i.test(h));
    const partyIdx = headers.findIndex((h) => /party/i.test(h));
    const startIdx = headers.findIndex((h) => /start|assumed/i.test(h));
    const titleIdx = headers.findIndex((h) => /^title$/i.test(h));

    if (nameIdx < 0 || stateIdx < 0) continue;

    for (const row of rows) {
      const stateRaw = stripWikiMarkup(row[stateIdx] ?? "")
        .replace(/\s*\(list\)\s*/gi, "")
        .trim();
      const stMeta = STATE_BY_NAME.get(stateRaw.toLowerCase());
      if (!stMeta) continue;

      if (category === "secretary_of_state" && NO_SOS_STATES.has(stMeta.abbr)) continue;
      if (category === "lieutenant_governor" && NO_LTGOV_STATES.has(stMeta.abbr)) continue;
      if (existingSet.has(`${category}|${stMeta.abbr}`)) continue;

      const fullName = stripWikiMarkup(row[nameIdx] ?? "")
        .replace(/\b(?:Acting|Interim|Designate)\b/gi, "")
        .replace(/\s*\([^)]*\)\s*/g, " ")
        .replace(/\s+/g, " ")
        .trim();
      if (!fullName || fullName.length < 4 || !fullName.includes(" ") || /\bvacant\b/i.test(fullName)) {
        continue;
      }

      const party = partyIdx >= 0 ? cleanParty(stripWikiMarkup(row[partyIdx] ?? "")) : null;
      const termStart = startIdx >= 0 ? parseDtsDate(row[startIdx] ?? "") : null;

      let roleTitle: string;
      let jurisdictionName: string;
      let selectionMethod: "elected" | "appointed" = "elected";
      let appointedBy: string | null = null;
      let governanceNote: string;
      let portalKey: string;

      if (category === "attorney_general") {
        jurisdictionName = `State of ${stMeta.name} — Attorney General`;
        roleTitle = `Attorney General of ${stMeta.name}`;
        appointedBy = APPOINTED_AG_STATES[stMeta.abbr] ?? null;
        selectionMethod = appointedBy ? "appointed" : "elected";
        governanceNote = appointedBy
          ? `The Attorney General serves as ${stMeta.name}'s chief legal officer rather than a legislative roll-call voter, overseeing state litigation, consumer protection, and legal opinions. This office is selected by the ${appointedBy}.`
          : `The Attorney General serves as ${stMeta.name}'s elected chief legal officer rather than a legislative roll-call voter, overseeing state litigation, consumer protection, and official legal opinions.`;
        portalKey = `AG:${stMeta.abbr}`;
      } else if (category === "secretary_of_state") {
        jurisdictionName = `State of ${stMeta.name} — Secretary of State`;
        const rawT = titleIdx >= 0 ? stripWikiMarkup(row[titleIdx] ?? "") : "";
        if (stMeta.abbr === "VA" || stMeta.abbr === "MA" || stMeta.abbr === "PA" || /commonwealth/i.test(rawT)) {
          roleTitle = `Secretary of the Commonwealth of ${stMeta.name}`;
        } else {
          roleTitle = `Secretary of State of ${stMeta.name}`;
        }
        appointedBy = APPOINTED_SOS_STATES[stMeta.abbr] ?? null;
        selectionMethod = appointedBy ? "appointed" : "elected";
        governanceNote = appointedBy
          ? `The Secretary of State serves as a statewide executive officer rather than a legislative roll-call voter, typically overseeing election administration, business registries, and official public records. This office is selected by the ${appointedBy}.`
          : `The Secretary of State serves as an elected statewide executive officer rather than a legislative roll-call voter, typically overseeing election administration, business filings, and official public records.`;
        portalKey = `SOS:${stMeta.abbr}`;
      } else {
        jurisdictionName = `State of ${stMeta.name} — Lieutenant Governor`;
        roleTitle = `Lieutenant Governor of ${stMeta.name}`;
        if (stMeta.abbr === "TN" || stMeta.abbr === "WV") {
          governanceNote = `In ${stMeta.name}, the Senate President / Speaker of the Senate constitutionally holds the title of Lieutenant Governor and is first in the gubernatorial line of succession.`;
        } else {
          governanceNote = `The Lieutenant Governor serves as ${stMeta.name}'s second-highest executive officer rather than a regular legislative roll-call voter.`;
        }
        portalKey = `LTGOV:${stMeta.abbr}`;
      }

      const jurisdictionId = await ensureJurisdiction(client, {
        level: "state",
        category,
        stateCode: stMeta.abbr,
        name: jurisdictionName,
        externalOcdId: stateOcdPrefix(stMeta.abbr),
      });

      const websiteUrl = EXEC_PORTAL_FALLBACKS[portalKey] ?? null;

      // Determine accurate termEnd for newly sworn-in AK/HI (Dec 7, 2026) vs others
      let termEnd: string | null = null;
      if (stMeta.abbr === "AK" && category === "lieutenant_governor") {
        termEnd = "2030-12-07";
      } else if (stMeta.abbr === "HI" && category === "lieutenant_governor") {
        termEnd = "2030-12-07";
      }

      const officialId = await upsertOfficialByNameAndJurisdiction(client, {
        jurisdictionId,
        fullName,
        roleTitle,
        party,
        termStart,
        termEnd,
        officePhone: null,
        websiteUrl,
        emailOrForm: websiteUrl,
        governanceNote,
      });

      await client.query(
        `UPDATE officials
         SET selection_method = $1, appointed_by = $2, last_synced_at = NOW()
         WHERE id = $3`,
        [selectionMethod, appointedBy, officialId]
      );

      if (selectionMethod === "elected") {
        await ensureUpcomingElection(client, {
          jurisdictionId,
          officialId,
          electionDate: stMeta.nextGovElection,
          electionType: "general",
          status: "projected",
        });
      }

      existingSet.add(`${category}|${stMeta.abbr}`);
      if (category === "secretary_of_state") sosAdded++;
      else if (category === "attorney_general") agAdded++;
      else ltGovAdded++;
    }
  }

  // Clone governor ZIP mappings onto all statewide executive jurisdictions
  const zipRes = await client.query(
    `INSERT INTO zip_jurisdiction_map (zip5, jurisdiction_id, is_ambiguous, refinement_hint)
     SELECT DISTINCT z.zip5, exec_j.id, FALSE, NULL
     FROM zip_jurisdiction_map z
     JOIN jurisdictions gov_j
       ON gov_j.id = z.jurisdiction_id
      AND gov_j.category = 'governor'
     JOIN jurisdictions exec_j
       ON TRIM(exec_j.state_code) = TRIM(gov_j.state_code)
      AND exec_j.category IN ('attorney_general', 'secretary_of_state', 'lieutenant_governor')
     WHERE NOT EXISTS (
       SELECT 1 FROM zip_jurisdiction_map existing
       WHERE existing.zip5 = z.zip5 AND existing.jurisdiction_id = exec_j.id
     )`
  );

  const zipMappingsAdded = zipRes.rowCount ?? 0;
  console.log(
    `✓ #1 Missing Statewide Executives backfilled: +${sosAdded} SoS, +${agAdded} AG, +${ltGovAdded} LtGov (+${zipMappingsAdded} ZIP mappings)`
  );
  return { sosAdded, agAdded, ltGovAdded, zipMappingsAdded };
}

/**
 * #2: Sync 2026 joint-ticket Lieutenant Governor outcomes (18 states + Arizona's new office)
 * directly from Wikipedia's `2026_<State>_gubernatorial_election` infoboxes.
 */
async function syncJointTicketLtGovs2026(client: Client): Promise<{
  reelected: number;
  outgoing: number;
  incoming: number;
  zipMappingsAdded: number;
}> {
  const jointStates = [
    "AZ", "CO", "CT", "FL", "IA", "IL", "KS", "MA", "MD", "MI",
    "MN", "NE", "NM", "NY", "OH", "PA", "SC", "SD", "WI",
  ];

  const titles = jointStates.map((abbr) => {
    const st = STATE_BY_ABBR.get(abbr)!;
    return `2026_${st.name.replace(/\s+/g, "_")}_gubernatorial_election`;
  });

  const pages = await fetchWikiRevisions(titles, { section0: true });

  let reelected = 0;
  let outgoing = 0;
  let incoming = 0;

  for (let i = 0; i < jointStates.length; i++) {
    const abbr = jointStates[i];
    const stMeta = STATE_BY_ABBR.get(abbr)!;
    const page = pages.find((p) => p.requested === titles[i]);
    const txt = page?.wikitext ?? "";
    if (!txt) continue;

    // Extract winning running_mate1 (or whichever nominee matches after_election)
    const afterElec = stripWikiMarkup(
      txt.match(/^\|\s*after_election\s*=\s*(.+)$/im)?.[1] ?? ""
    );
    const nom1 = stripWikiMarkup(txt.match(/^\|\s*nominee1\s*=\s*(.+)$/im)?.[1] ?? "");
    const nom2 = stripWikiMarkup(txt.match(/^\|\s*nominee2\s*=\s*(.+)$/im)?.[1] ?? "");
    const useSecond = Boolean(afterElec && nom2 && matchesPersonName(afterElec, nom2) && !matchesPersonName(afterElec, nom1));

    const rmRaw =
      txt.match(new RegExp(`^\\|\\s*running_mate${useSecond ? 2 : 1}\\s*=\\s*(.+)$`, "im"))?.[1] ??
      "";
    const partyRaw =
      txt.match(new RegExp(`^\\|\\s*party${useSecond ? 2 : 1}\\s*=\\s*(.+)$`, "im"))?.[1] ??
      txt.match(/^\|\s*after_party\s*=\s*(.+)$/im)?.[1] ??
      "";

    const winnerName = stripWikiMarkup(rmRaw)
      .replace(/\s*\(replaced [^)]+\)\s*/gi, "")
      .replace(/\s*\([^)]*\)\s*/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const winnerParty = cleanParty(stripWikiMarkup(partyRaw));
    if (!winnerName || winnerName.length < 4) continue;

    const inaugDate = INAUGURATION_DATE_2026_CYCLE[abbr] ?? "2027-01-04";
    const nextTermEnd = addYearsToIsoDate(inaugDate, 4);
    const nextElectionDate = "2030-11-05";

    const jurisdictionId = await ensureJurisdiction(client, {
      level: "state",
      category: "lieutenant_governor",
      stateCode: abbr,
      name: `State of ${stMeta.name} — Lieutenant Governor`,
      externalOcdId: stateOcdPrefix(abbr),
    });

    const existingOfficials = await client.query<{
      id: number;
      full_name: string;
      term_start: unknown;
      website_url: string | null;
    }>(
      `SELECT id, full_name, term_start, website_url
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

    if (sitting && matchesPersonName(sitting.full_name, winnerName)) {
      await client.query(
        `UPDATE officials
         SET term_end = $1::date, party = COALESCE($2, party), last_synced_at = NOW()
         WHERE id = $3`,
        [nextTermEnd, winnerParty, Number(sitting.id)]
      );
      await ensureUpcomingElection(client, {
        jurisdictionId,
        officialId: Number(sitting.id),
        electionDate: nextElectionDate,
        electionType: "general",
        status: "projected",
      });
      reelected++;
    } else {
      if (sitting) {
        await client.query(
          `UPDATE officials
           SET term_end = $1::date, last_synced_at = NOW()
           WHERE id = $2`,
          [inaugDate, Number(sitting.id)]
        );
        await client.query(
          `DELETE FROM elections
           WHERE official_id = $1 AND status IN ('scheduled', 'projected')`,
          [Number(sitting.id)]
        );
        outgoing++;
      }

      const roleTitle = `Lieutenant Governor-elect of ${stMeta.name}`;
      const governanceNote =
        abbr === "AZ"
          ? `Elected on November 3, 2026 as Arizona's first Lieutenant Governor (created by Proposition 131); scheduled to take office on ${inaugDate}.`
          : `Elected on November 3, 2026 on the winning gubernatorial ticket to serve as Lieutenant Governor of ${stMeta.name}; scheduled to take office on ${inaugDate}.`;

      const existingIncoming = existingOfficials.rows.find((o) =>
        matchesPersonName(o.full_name, winnerName)
      );
      let incomingId: number;
      if (existingIncoming) {
        incomingId = Number(existingIncoming.id);
        await client.query(
          `UPDATE officials
           SET role_title = $1, party = COALESCE($2, party),
               term_start = $3::date, term_end = $4::date,
               website_url = COALESCE(website_url, $5),
               governance_note = $6, selection_method = 'elected', last_synced_at = NOW()
           WHERE id = $7`,
          [
            roleTitle,
            winnerParty,
            inaugDate,
            nextTermEnd,
            sitting?.website_url ?? EXEC_PORTAL_FALLBACKS[`LTGOV:${abbr}`] ?? null,
            governanceNote,
            incomingId,
          ]
        );
      } else {
        const ins = await client.query<{ id: number }>(
          `INSERT INTO officials (
             jurisdiction_id, full_name, role_title, party,
             term_start, term_end, website_url, email_or_form,
             governance_note, selection_method, last_synced_at
           ) VALUES ($1,$2,$3,$4,$5::date,$6::date,$7,$7,$8,'elected',NOW())
           RETURNING id`,
          [
            jurisdictionId,
            winnerName,
            roleTitle,
            winnerParty,
            inaugDate,
            nextTermEnd,
            sitting?.website_url ?? EXEC_PORTAL_FALLBACKS[`LTGOV:${abbr}`] ?? null,
            governanceNote,
          ]
        );
        incomingId = Number(ins.rows[0].id);
      }

      await ensureUpcomingElection(client, {
        jurisdictionId,
        officialId: incomingId,
        electionDate: nextElectionDate,
        electionType: "general",
        status: "projected",
      });
      incoming++;
    }
  }

  // Ensure AZ LtGov (and any other new LtGov) has cloned governor ZIP mappings
  const zipRes = await client.query(
    `INSERT INTO zip_jurisdiction_map (zip5, jurisdiction_id, is_ambiguous, refinement_hint)
     SELECT DISTINCT z.zip5, exec_j.id, FALSE, NULL
     FROM zip_jurisdiction_map z
     JOIN jurisdictions gov_j
       ON gov_j.id = z.jurisdiction_id AND gov_j.category = 'governor'
     JOIN jurisdictions exec_j
       ON TRIM(exec_j.state_code) = TRIM(gov_j.state_code)
      AND exec_j.category = 'lieutenant_governor'
     WHERE NOT EXISTS (
       SELECT 1 FROM zip_jurisdiction_map existing
       WHERE existing.zip5 = z.zip5 AND existing.jurisdiction_id = exec_j.id
     )`
  );

  const zipMappingsAdded = zipRes.rowCount ?? 0;
  console.log(
    `✓ #2 Joint-Ticket Lt. Governors synced: ${reelected} re-elected -> 2031, ${outgoing} outgoing marked, ${incoming} incoming-elect upserted (+${zipMappingsAdded} ZIP mappings)`
  );
  return { reelected, outgoing, incoming, zipMappingsAdded };
}

/**
 * #3: Backfill official .gov website_url for all 51 State Treasurers + any statewide executive missing one.
 */
async function backfillStateTreasurerWebsites(client: Client): Promise<number> {
  let updated = 0;
  for (const [stateCode, url] of Object.entries(STATE_TREASURER_PORTALS)) {
    const res = await client.query(
      `UPDATE officials o
       SET website_url = COALESCE(o.website_url, $1),
           email_or_form = COALESCE(o.email_or_form, $1),
           last_synced_at = NOW()
       FROM jurisdictions j
       WHERE o.jurisdiction_id = j.id
         AND j.category = 'state_treasurer'
         AND TRIM(j.state_code) = $2
         AND o.website_url IS NULL`,
      [url, stateCode]
    );
    updated += res.rowCount ?? 0;
  }

  // Also fill any newly inserted AG/SoS/LtGov missing website_url
  for (const [key, url] of Object.entries(EXEC_PORTAL_FALLBACKS)) {
    const [prefix, stateCode] = key.split(":");
    const cat =
      prefix === "AG"
        ? "attorney_general"
        : prefix === "SOS"
          ? "secretary_of_state"
          : "lieutenant_governor";
    const res = await client.query(
      `UPDATE officials o
       SET website_url = COALESCE(o.website_url, $1),
           email_or_form = COALESCE(o.email_or_form, $1),
           last_synced_at = NOW()
       FROM jurisdictions j
       WHERE o.jurisdiction_id = j.id
         AND j.category = $2
         AND TRIM(j.state_code) = $3
         AND o.website_url IS NULL`,
      [url, cat, stateCode]
    );
    updated += res.rowCount ?? 0;
  }

  console.log(`✓ #3 State Treasurer & Executive websites updated: ${updated}`);
  return updated;
}

function extractBirthDateFromWikitext(wikitext: string): string | null {
  // Match {{birth date and age|YYYY|M|D...}} or {{birth date|YYYY|M|D...}} or {{bda|YYYY|M|D}}
  const templates = [
    /\{\{(?:birth date and age|birth date|bda)\s*\|(?:(?:df|mf)=[a-z]+\|)?(\d{4})\|(\d{1,2})\|(\d{1,2})/i,
    /\|\s*birth_date\s*=[^\n]*?(\d{4})-(\d{2})-(\d{2})/i,
  ];
  for (const re of templates) {
    const m = wikitext.match(re);
    if (m) {
      const y = Number(m[1]);
      const mo = Number(m[2]);
      const d = Number(m[3]);
      if (y >= 1920 && y <= 2005 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
        return `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      }
    }
  }
  return null;
}

function isLikelyCivicBio(wikitext: string, stateName: string): boolean {
  const lower = wikitext.toLowerCase();
  if (/\{\{disambiguation|\{\{hndis|may refer to:/i.test(lower)) return false;
  return (
    /politician|governor|attorney general|secretary of state|treasurer|auditor|comptroller|justice|judge|supreme court|mayor|senator|representative|lawyer|attorney|jurist|legislature|cabinet|public official/i.test(
      lower
    ) || lower.includes(stateName.toLowerCase())
  );
}

/**
 * #4: Backfill birth_date for Statewide Executives, State Supreme Court Justices, and Mayors
 * using Wikipedia infoboxes + Wikidata P569 (with disambiguation fallback `<Name> (politician)` / `<Name> (judge)`).
 */
async function backfillBirthDatesFromWikiAndWikidata(client: Client): Promise<number> {
  const targets = await client.query<{
    id: number;
    full_name: string;
    category: string;
    state_code: string;
  }>(
    `SELECT o.id, o.full_name, j.category, TRIM(j.state_code) AS state_code
     FROM officials o
     JOIN jurisdictions j ON j.id = o.jurisdiction_id
     WHERE o.birth_date IS NULL
       AND j.category IN (
         'governor', 'lieutenant_governor', 'attorney_general',
         'secretary_of_state', 'state_treasurer', 'state_auditor',
         'state_supreme_court', 'mayor'
       )
     ORDER BY j.category, o.id`
  );

  if (targets.rows.length === 0) return 0;

  // Build candidate Wikipedia titles (exact name first)
  const cleanTitle = (name: string) =>
    name.replace(/\s+/g, " ").trim();

  const exactTitles = targets.rows.map((r) => cleanTitle(r.full_name));
  const exactPages = await fetchWikiRevisions(exactTitles, {
    section0: true,
    includeWikibaseItem: true,
  });
  const byReq = new Map(exactPages.map((p) => [p.requested, p]));

  const dobByOfficialId = new Map<number, string>();
  const qidToOfficialIds = new Map<string, number[]>();
  const retryTargets: Array<{ id: number; altTitles: string[]; stateName: string }> = [];

  for (const row of targets.rows) {
    const stName = STATE_BY_ABBR.get(row.state_code)?.name ?? "";
    const req = cleanTitle(row.full_name);
    const hit = byReq.get(req);

    if (hit?.wikitext && isLikelyCivicBio(hit.wikitext, stName)) {
      const dob = extractBirthDateFromWikitext(hit.wikitext);
      if (dob) {
        dobByOfficialId.set(row.id, dob);
        continue;
      }
      if (hit.qid) {
        const list = qidToOfficialIds.get(hit.qid) ?? [];
        list.push(row.id);
        qidToOfficialIds.set(hit.qid, list);
        continue;
      }
    }

    // Queue disambiguated title candidates (e.g. "John Smith (politician)", "John Smith (judge)")
    const strippedMiddle = req.replace(/\s+[A-Z]\.\s+/g, " ");
    const alts: string[] = [];
    if (strippedMiddle !== req) alts.push(strippedMiddle);
    if (row.category === "state_supreme_court") {
      alts.push(`${req} (judge)`, `${strippedMiddle} (judge)`, `${req} (jurist)`);
    } else {
      alts.push(
        `${req} (politician)`,
        `${req} (American politician)`,
        `${strippedMiddle} (politician)`,
        `${req} (${stName} politician)`
      );
    }
    retryTargets.push({ id: row.id, altTitles: Array.from(new Set(alts)), stateName: stName });
  }

  // Pass 2: Disambiguated Wikipedia pages
  if (retryTargets.length > 0) {
    const allAlts = retryTargets.flatMap((t) => t.altTitles);
    const altPages = await fetchWikiRevisions(allAlts, {
      section0: true,
      includeWikibaseItem: true,
    });
    const altByReq = new Map(altPages.map((p) => [p.requested, p]));

    for (const t of retryTargets) {
      for (const alt of t.altTitles) {
        const hit = altByReq.get(alt);
        if (!hit?.wikitext || !isLikelyCivicBio(hit.wikitext, t.stateName)) continue;
        const dob = extractBirthDateFromWikitext(hit.wikitext);
        if (dob) {
          dobByOfficialId.set(t.id, dob);
          break;
        }
        if (hit.qid) {
          const list = qidToOfficialIds.get(hit.qid) ?? [];
          list.push(t.id);
          qidToOfficialIds.set(hit.qid, list);
          break;
        }
      }
    }
  }

  // Pass 3: Batch Wikidata wbgetentities for any QIDs that didn't expose full YYYY-MM-DD in infobox
  const qids = Array.from(qidToOfficialIds.keys());
  for (let i = 0; i < qids.length; i += 45) {
    const chunk = qids.slice(i, i + 45);
    try {
      const res = await fetch(
        `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${chunk.join("|")}&props=claims&format=json`,
        {
          headers: { "User-Agent": WIKI_USER_AGENT },
          signal: AbortSignal.timeout(15000),
        }
      );
      if (!res.ok) continue;
      const json = (await res.json()) as {
        entities?: Record<
          string,
          {
            claims?: {
              P569?: Array<{
                mainsnak?: {
                  datavalue?: { value?: { time?: string; precision?: number } };
                };
              }>;
            };
          }
        >;
      };
      for (const [qid, ent] of Object.entries(json.entities ?? {})) {
        const p569 = ent.claims?.P569?.[0]?.mainsnak?.datavalue?.value;
        if (!p569?.time || (p569.precision ?? 0) < 11) continue; // precision 11 = exact day
        const m = p569.time.match(/^\+?(\d{4})-(\d{2})-(\d{2})/);
        if (!m) continue;
        const y = Number(m[1]);
        if (y < 1920 || y > 2005) continue;
        const iso = `${m[1]}-${m[2]}-${m[3]}`;
        for (const offId of qidToOfficialIds.get(qid) ?? []) {
          if (!dobByOfficialId.has(offId)) dobByOfficialId.set(offId, iso);
        }
      }
    } catch {
      // Skip transient batch error
    }
  }

  // Batch UPDATE Neon
  const entries = Array.from(dobByOfficialId.entries());
  let updated = 0;
  for (let i = 0; i < entries.length; i += 200) {
    const batch = entries.slice(i, i + 200);
    const vals: string[] = [];
    const params: unknown[] = [];
    batch.forEach(([id, dob], idx) => {
      vals.push(`($${idx * 2 + 1}::int, $${idx * 2 + 2}::date)`);
      params.push(id, dob);
    });
    const res = await client.query(
      `UPDATE officials AS o
       SET birth_date = v.dob, last_synced_at = NOW()
       FROM (VALUES ${vals.join(", ")}) AS v(id, dob)
       WHERE o.id = v.id AND o.birth_date IS NULL`,
      params
    );
    updated += res.rowCount ?? 0;
  }

  console.log(
    `✓ #4 Executive & Judicial birth dates backfilled: ${updated} / ${targets.rows.length} officials`
  );
  return updated;
}

/**
 * #5: Add largest-city Mayors for the 10 uncovered states (reaching 50/50 states)
 * and map their official ZIP codes via U.S. Census 2020 ZCTA-to-Place crosswalk.
 */
async function backfillFinalTenStateMayors(client: Client): Promise<{
  mayorsAdded: number;
  zipMappingsAdded: number;
}> {
  const cities: Array<{
    stateAbbr: string;
    cityName: string;
    wikiPage: string;
    fallbackUrl: string;
  }> = [
    { stateAbbr: "CT", cityName: "Bridgeport", wikiPage: "Bridgeport,_Connecticut", fallbackUrl: "https://www.bridgeportct.gov/" },
    { stateAbbr: "DE", cityName: "Wilmington", wikiPage: "Wilmington,_Delaware", fallbackUrl: "https://www.wilmingtonde.gov/" },
    { stateAbbr: "ME", cityName: "Portland", wikiPage: "Portland,_Maine", fallbackUrl: "https://www.portlandmaine.gov/" },
    { stateAbbr: "MT", cityName: "Billings", wikiPage: "Billings,_Montana", fallbackUrl: "https://www.billingsmt.gov/" },
    { stateAbbr: "ND", cityName: "Fargo", wikiPage: "Fargo,_North_Dakota", fallbackUrl: "https://fargond.gov/" },
    { stateAbbr: "NH", cityName: "Manchester", wikiPage: "Manchester,_New_Hampshire", fallbackUrl: "https://www.manchesternh.gov/" },
    { stateAbbr: "NM", cityName: "Albuquerque", wikiPage: "Albuquerque,_New_Mexico", fallbackUrl: "https://www.cabq.gov/" },
    { stateAbbr: "VT", cityName: "Burlington", wikiPage: "Burlington,_Vermont", fallbackUrl: "https://www.burlingtonvt.gov/" },
    { stateAbbr: "WV", cityName: "Charleston", wikiPage: "Charleston,_West_Virginia", fallbackUrl: "https://www.charlestonwv.gov/" },
    { stateAbbr: "WY", cityName: "Cheyenne", wikiPage: "Cheyenne,_Wyoming", fallbackUrl: "https://www.cheyennecity.org/" },
  ];

  const pages = await fetchWikiRevisions(
    cities.map((c) => c.wikiPage),
    { section0: true }
  );

  const newMayorJurByOcd = new Map<string, { id: number; label: string }>();
  let mayorsAdded = 0;

  for (const city of cities) {
    const page = pages.find((p) => p.requested === city.wikiPage);
    const txt = page?.wikitext ?? "";
    if (!txt) continue;

    // Find which leader_titleN is "Mayor"
    let mayorRaw = "";
    for (const suffix of ["", "1", "2", "3"]) {
      const tLine = txt.match(new RegExp(`^\\|\\s*leader_title${suffix}\\s*=\\s*(.+)$`, "im"))?.[1] ?? "";
      if (/\bmayor\b/i.test(stripWikiMarkup(tLine))) {
        mayorRaw = txt.match(new RegExp(`^\\|\\s*leader_name${suffix}\\s*=\\s*(.+)$`, "im"))?.[1] ?? "";
        break;
      }
    }
    if (!mayorRaw) continue;

    const leaderPartyLine = txt.match(/^\|\s*leader_party\s*=\s*(.+)$/im)?.[1] ?? "";
    const parenParty = mayorRaw.match(/\(\s*(?:\[\[[^\]|]+\|)?([A-Za-z\-]+)(?:\]\])?\s*\)/)?.[1] ?? "";
    const rawPartyCode = stripWikiMarkup(leaderPartyLine) || parenParty;
    let party = "Nonpartisan";
    if (/^D$|^D-NPL$|democrat/i.test(rawPartyCode)) party = "Democratic";
    else if (/^R$|republican/i.test(rawPartyCode)) party = "Republican";
    else if (/^P$|progressive/i.test(rawPartyCode)) party = "Progressive";
    else if (/^I$|independent/i.test(rawPartyCode)) party = "Independent";

    const mayorName = stripWikiMarkup(mayorRaw)
      .replace(/\s*\([^)]*\)\s*/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (!mayorName || mayorName.length < 4) continue;

    const webLine = txt.match(/^\|\s*website\s*=\s*(.+)$/im)?.[1] ?? "";
    const websiteUrl = extractUrl(webLine) ?? city.fallbackUrl;

    const placeSlug = slugifyPlace(city.cityName);
    const ocdId = `${stateOcdPrefix(city.stateAbbr)}/place:${placeSlug}`;
    const jurisdictionId = await ensureJurisdiction(client, {
      level: "municipal",
      category: "mayor",
      stateCode: city.stateAbbr,
      name: `City of ${city.cityName}`,
      externalOcdId: ocdId,
    });

    await upsertOfficialByNameAndJurisdiction(client, {
      jurisdictionId,
      fullName: mayorName,
      roleTitle: `Mayor of ${city.cityName}`,
      party,
      termStart: null,
      termEnd: null,
      officePhone: null,
      websiteUrl,
      emailOrForm: websiteUrl,
      governanceNote: `Mayors serve as municipal executives rather than state or federal legislative roll-call voters. Refer to the official City of ${city.cityName} portal for charter details (mayor-council or council-manager), public meeting agendas, and municipal ordinances.`,
    });

    newMayorJurByOcd.set(ocdId, {
      id: jurisdictionId,
      label: `${city.cityName}, ${city.stateAbbr}`,
    });
    mayorsAdded++;
  }

  // Map ZIP codes for these 10 cities using the official U.S. Census 2020 ZCTA-to-Place crosswalk
  let zipMappingsAdded = 0;
  try {
    const res = await fetch(
      "https://www2.census.gov/geo/docs/maps-data/data/rel2020/zcta520/tab20_zcta520_place20_natl.txt",
      {
        headers: { "User-Agent": WIKI_USER_AGENT },
        signal: AbortSignal.timeout(30000),
      }
    );
    if (res.ok) {
      const text = await res.text();
      const lines = text.split(/\r?\n/);
      const headers = (lines[0] ?? "").replace(/^\uFEFF/, "").split("|").map((h) => h.trim());
      const zipIdx = headers.indexOf("GEOID_ZCTA5_20");
      const geoidIdx = headers.indexOf("GEOID_PLACE_20");
      const nameIdx = headers.indexOf("NAMELSAD_PLACE_20");
      const partIdx = headers.indexOf("AREALAND_PART");
      const totIdx = headers.indexOf("AREALAND_ZCTA5_20");

      const inserts: Array<{ zip5: string; jurId: number; hint: string }> = [];
      const seen = new Set<string>();

      for (let i = 1; i < lines.length; i++) {
        if (!lines[i]) continue;
        const cols = lines[i].split("|");
        const zip5 = (cols[zipIdx] ?? "").trim();
        const geoid = (cols[geoidIdx] ?? "").trim();
        const placeName = (cols[nameIdx] ?? "").trim();
        if (!/^\d{5}$/.test(zip5) || geoid.length < 4 || !placeName) continue;

        const stMeta = STATE_BY_FIPS.get(geoid.slice(0, 2));
        if (!stMeta) continue;

        const slug = slugifyPlace(placeName);
        if (!slug) continue;
        const ocd = `${stateOcdPrefix(stMeta.abbr)}/place:${slug}`;
        const match = newMayorJurByOcd.get(ocd);
        if (!match) continue;

        const part = Number(cols[partIdx] || 0);
        const tot = Number(cols[totIdx] || 0);
        const share = tot > 0 ? part / tot : 1;
        if (share < 0.01) continue;

        const key = `${zip5}|${match.id}`;
        if (seen.has(key)) continue;
        seen.add(key);
        inserts.push({ zip5, jurId: match.id, hint: match.label });
      }

      for (const ins of inserts) {
        const r = await client.query(
          `INSERT INTO zip_jurisdiction_map (zip5, jurisdiction_id, is_ambiguous, refinement_hint)
           SELECT $1, $2, FALSE, $3
           WHERE NOT EXISTS (
             SELECT 1 FROM zip_jurisdiction_map
             WHERE zip5 = $1 AND jurisdiction_id = $2
           )`,
          [ins.zip5, ins.jurId, ins.hint]
        );
        zipMappingsAdded += r.rowCount ?? 0;
      }
    }
  } catch (err) {
    console.warn("  Warning: Census ZCTA-to-Place mapping skipped:", (err as Error).message);
  }

  console.log(
    `✓ #5 Final 10 states' largest-city Mayors synced: ${mayorsAdded} mayors (+${zipMappingsAdded} ZIP mappings)`
  );
  return { mayorsAdded, zipMappingsAdded };
}

/**
 * #6: Resolve the final 6 U.S. House seats ending Jan 3, 2027 (verified from Wikipedia 2026 House election pages).
 */
async function resolveFinalSixHouseSeats(client: Client): Promise<{
  reelected: number;
  incomingAdded: number;
}> {
  let reelected = 0;
  let incomingAdded = 0;

  // 1. TX-25: Roger Williams was re-elected (53.73%)
  const rwRes = await client.query<{ id: number; jurisdiction_id: number }>(
    `SELECT o.id, o.jurisdiction_id
     FROM officials o
     JOIN jurisdictions j ON j.id = o.jurisdiction_id
     WHERE j.category = 'us_house' AND TRIM(j.state_code) = 'TX'
       AND j.name = 'Texas Congressional District 25'
       AND o.full_name ILIKE '%Roger Williams%'
     LIMIT 1`
  );
  if (rwRes.rows[0]) {
    await client.query(
      `UPDATE officials SET term_end = '2029-01-03'::date, last_synced_at = NOW() WHERE id = $1`,
      [Number(rwRes.rows[0].id)]
    );
    await ensureUpcomingElection(client, {
      jurisdictionId: Number(rwRes.rows[0].jurisdiction_id),
      officialId: Number(rwRes.rows[0].id),
      electionDate: "2028-11-07",
      electionType: "general",
      status: "projected",
    });
    reelected++;
  }

  // 2. Five seats with verified outgoing incumbents + incoming 120th Congress winners
  const transitions = [
    {
      stateAbbr: "CA",
      districtName: "California Congressional District 40",
      outgoingName: "Young Kim",
      winnerName: "Ken Calvert",
      winnerParty: "Republican",
      note: "Elected on November 3, 2026 to represent California's 40th Congressional District in the 120th U.S. Congress (redistricted race defeating Young Kim); scheduled to take office on January 3, 2027.",
    },
    {
      stateAbbr: "LA",
      districtName: "Louisiana Congressional District 5",
      outgoingName: "Julia Letlow",
      winnerName: "Gabe Firment",
      winnerParty: "Republican",
      note: "Elected on December 12, 2026 (runoff, 57.90%) to represent Louisiana's 5th Congressional District in the 120th U.S. Congress; scheduled to take office on January 3, 2027.",
    },
    {
      stateAbbr: "LA",
      districtName: "Louisiana Congressional District 6",
      outgoingName: "Cleo Fields",
      winnerName: "Blake Miguez",
      winnerParty: "Republican",
      note: "Elected on December 12, 2026 (runoff, 56.34%) to represent Louisiana's 6th Congressional District in the 120th U.S. Congress; scheduled to take office on January 3, 2027.",
    },
    {
      stateAbbr: "TX",
      districtName: "Texas Congressional District 37",
      outgoingName: "Lloyd Doggett",
      winnerName: "Greg Casar",
      winnerParty: "Democratic",
      note: "Elected on November 3, 2026 (83.76%) to represent Texas's 37th Congressional District in the 120th U.S. Congress; scheduled to take office on January 3, 2027.",
    },
    {
      stateAbbr: "UT",
      districtName: "Utah Congressional District 4",
      outgoingName: "Burgess Owens",
      winnerName: "Mike Kennedy",
      winnerParty: "Republican",
      note: "Elected on November 3, 2026 (53.12%) to represent Utah's 4th Congressional District in the 120th U.S. Congress; scheduled to take office on January 3, 2027.",
    },
  ];

  for (const t of transitions) {
    const jurRes = await client.query<{ id: number }>(
      `SELECT id FROM jurisdictions WHERE category = 'us_house' AND TRIM(state_code) = $1 AND name = $2 LIMIT 1`,
      [t.stateAbbr, t.districtName]
    );
    if (!jurRes.rows[0]) continue;
    const jurisdictionId = Number(jurRes.rows[0].id);

    // Detach future scheduled/projected elections from outgoing incumbent
    const outRes = await client.query<{ id: number }>(
      `SELECT id FROM officials WHERE jurisdiction_id = $1 AND full_name ILIKE $2 LIMIT 1`,
      [jurisdictionId, `%${t.outgoingName}%`]
    );
    if (outRes.rows[0]) {
      await client.query(
        `DELETE FROM elections WHERE official_id = $1 AND status IN ('scheduled', 'projected')`,
        [Number(outRes.rows[0].id)]
      );
    }

    const existingIncoming = await client.query<{ id: number }>(
      `SELECT id FROM officials WHERE jurisdiction_id = $1 AND LOWER(full_name) = LOWER($2) LIMIT 1`,
      [jurisdictionId, t.winnerName]
    );
    let winnerId: number;
    if (existingIncoming.rows[0]) {
      winnerId = Number(existingIncoming.rows[0].id);
      await client.query(
        `UPDATE officials
         SET role_title = 'U.S. Representative-elect',
             party = $1, term_start = '2027-01-03'::date, term_end = '2029-01-03'::date,
             governance_note = $2, selection_method = 'elected', last_synced_at = NOW()
         WHERE id = $3`,
        [t.winnerParty, t.note, winnerId]
      );
    } else {
      const ins = await client.query<{ id: number }>(
        `INSERT INTO officials (
           jurisdiction_id, full_name, role_title, party,
           term_start, term_end, governance_note, selection_method, last_synced_at
         ) VALUES ($1, $2, 'U.S. Representative-elect', $3, '2027-01-03'::date, '2029-01-03'::date, $4, 'elected', NOW())
         RETURNING id`,
        [jurisdictionId, t.winnerName, t.winnerParty, t.note]
      );
      winnerId = Number(ins.rows[0].id);
    }

    await ensureUpcomingElection(client, {
      jurisdictionId,
      officialId: winnerId,
      electionDate: "2028-11-07",
      electionType: "general",
      status: "projected",
    });
    incomingAdded++;
  }

  console.log(
    `✓ #6 Final 6 U.S. House seats resolved: ${reelected} re-elected -> 2029, ${incomingAdded} incoming 120th Congress winners added`
  );
  return { reelected, incomingAdded };
}

export async function runAlphaGapBackfills(client: Client) {
  const step1 = await backfillMissingStateExecutives(client);
  const step2 = await syncJointTicketLtGovs2026(client);
  const step3 = await backfillStateTreasurerWebsites(client);
  const step5 = await backfillFinalTenStateMayors(client);
  const step6 = await resolveFinalSixHouseSeats(client);
  // Run birth-date enrichment LAST so newly inserted SoS/AG/LtGov/Mayors/Incoming also get birth dates!
  const step4 = await backfillBirthDatesFromWikiAndWikidata(client);

  return { step1, step2, step3, step4, step5, step6 };
}
