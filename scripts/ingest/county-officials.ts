import type { Client } from "pg";
import { STATE_BY_ABBR, STATE_BY_FIPS } from "./state-fips";

const CENSUS_ZCTA_COUNTY_URL =
  "https://www2.census.gov/geo/docs/maps-data/data/rel2020/zcta520/tab20_zcta520_county20_natl.txt";

export interface CountyInfo {
  fips5: string;
  stateCode: string;
  stateName: string;
  /** Full Census NAMELSAD, e.g. "Cook County", "Orleans Parish", "Fairfax County" */
  fullName: string;
  /** Short normalized key, e.g. "cook" */
  shortKey: string;
  zips: string[];
}

export interface ParsedCountyOfficial {
  fips5: string;
  stateCode: string;
  countyFullName: string;
  category: "county_executive" | "county_sheriff" | "district_attorney";
  fullName: string;
  roleTitle: string;
  party: string | null;
  termStart: string | null;
  websiteUrl: string | null;
  selectionMethod: "elected" | "appointed";
  appointedBy: string | null;
  governanceNote: string;
}

const STATE_NAME_TO_ABBR = new Map<string, string>(
  Array.from(STATE_BY_ABBR.values()).map((s) => [s.name.toLowerCase(), s.abbr])
);

// States where local prosecutors are appointed rather than popularly elected
const APPOINTED_DA_STATES: Record<string, string> = {
  AK: "Attorney General of Alaska",
  CT: "Connecticut Criminal Justice Commission",
  NJ: "Governor of New Jersey",
};

// States where sheriffs are appointed or non-standard (most U.S. counties elect sheriffs)
const APPOINTED_SHERIFF_COUNTIES: Record<string, string> = {
  "53033": "King County Executive", // King County, WA switched to appointed sheriff in 2022
  "36061": "Mayor of New York City", // NYC Sheriff (5 boroughs)
  "36047": "Mayor of New York City",
  "36081": "Mayor of New York City",
  "36005": "Mayor of New York City",
  "36085": "Mayor of New York City",
};

function normalizeCountyKey(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\u2019|'/g, "")
    .replace(/\bsaint\b/g, "st")
    .replace(/\bst\./g, "st")
    .replace(/\bste\./g, "ste")
    .replace(
      /\b(county|parish|borough|census area|municipality|city and borough|city and county)\b/gi,
      ""
    )
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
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
      .replace(/\{\{sort\|[^|}]+\|([^}]+)\}\}/gi, "$1")
      .replace(/\{\{(?:nowrap|small|abbr)\|([^|}]+)(?:\|[^}]*)?\}\}/gi, "$1")
      .replace(/\{\{party shading\/[^}]*\}\}/gi, "")
      .replace(/\{\{color box\|[^}]*\}\}/gi, "")
      .replace(/\{\{n\/a(?:\|[^}]*)?\}\}/gi, "");
  }

  return s
    .replace(/\[\[(?:[^|\]]+\|)?([^\]]+)\]\]/g, "$1")
    .replace(/'''?/g, "")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&ndash;|&mdash;/g, "–")
    .replace(/\s+/g, " ")
    .trim();
}

function extractInfoboxUrl(raw: string): string | null {
  if (!raw) return null;
  const cleaned = raw
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, "");

  const tmpl = cleaned.match(
    /\{\{(?:url|official website|official url)\s*\|(?:1=)?([^|}\s]+)/i
  );
  if (tmpl) {
    const val = tmpl[1].trim();
    if (/^https?:\/\//i.test(val)) return val;
    if (/^[a-z0-9.-]+\.[a-z]{2,}/i.test(val)) return `https://${val}`;
  }

  const ext = cleaned.match(/\[(https?:\/\/[^\s\]]+)/i);
  if (ext) return ext[1].trim();

  const bare = cleaned.match(/(https?:\/\/[^\s<>\]|}]+)/i);
  if (bare) return bare[1].trim();

  return null;
}

function parsePartyFromCell(raw: string): string | null {
  const lower = raw.toLowerCase();
  if (
    lower.includes("party shading/democratic") ||
    /\(d\)/i.test(raw) ||
    /\bdemocratic\b|\bdemocrat\b/i.test(lower)
  ) {
    return "Democratic";
  }
  if (
    lower.includes("party shading/republican") ||
    /\(r\)/i.test(raw) ||
    /\brepublican\b/i.test(lower)
  ) {
    return "Republican";
  }
  if (/\(i\)/i.test(raw) || /\bindependent\b/i.test(lower)) {
    return "Independent";
  }
  if (/\bnonpartisan\b|\bnon-partisan\b/i.test(lower)) {
    return "Nonpartisan";
  }
  return null;
}

function cleanPersonName(raw: string): string | null {
  const cleaned = stripWikiMarkup(raw)
    .replace(/\s*[–—-]\s*\([^)]*\).*$/g, "")
    .replace(/\s*\((?:D|R|I|NP|Dem|Rep|Ind|DFL|acting|interim|vacant|appointed|elected|since|borough)[^)]*\)/gi, "")
    .replace(/^(?:Sheriff|Judge|Mayor|President|Chair(?:man|woman|person)?|Hon\.?|District Attorney|State's Attorney)\s+/i, "")
    .replace(/,\s*(?:Esq\.?|Jr\.?\s*$|Sr\.?\s*$)/i, (m) =>
      /esq/i.test(m) ? "" : m
    )
    .replace(/\s*\[[^\]]*\]/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (
    !cleaned ||
    cleaned.length < 4 ||
    cleaned.length > 65 ||
    !cleaned.includes(" ") ||
    /\b(?:vacant|tbd|none|unknown|office|department|county|board|commission|district|incumbent|election|pending|list of)\b/i.test(
      cleaned
    ) ||
    /\d/.test(cleaned)
  ) {
    return null;
  }

  return cleaned;
}

/**
 * Loads Census 2020 ZCTA-to-County crosswalk and maps every 5-digit ZCTA
 * to its dominant county (by largest overlapping land area) so clean ZIPs stay unambiguous.
 */
export async function loadCensusCountyZctaMap(): Promise<{
  countiesByFips: Map<string, CountyInfo>;
  countyByStateAndKey: Map<string, CountyInfo>;
  primaryFipsByZip: Map<string, string>;
}> {
  console.log(`Downloading Census 2020 ZCTA-to-County crosswalk...`);
  const res = await fetch(CENSUS_ZCTA_COUNTY_URL, {
    headers: { "User-Agent": "civic-portal-prealpha-ingest/0.1" },
  });
  if (!res.ok) {
    throw new Error(`Census ZCTA-County download failed: HTTP ${res.status}`);
  }
  const text = await res.text();
  const lines = text.split(/\r?\n/);

  const countiesByFips = new Map<string, CountyInfo>();
  const bestCountyForZip = new Map<string, { fips5: string; area: number }>();

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;
    const cols = line.split("|");
    const zip5 = cols[1]?.trim();
    const fips5 = cols[9]?.trim();
    const countyName = cols[10]?.trim();
    const areaLandPart = Number(cols[16]) || 0;
    const areaWaterPart = Number(cols[17]) || 0;

    if (!fips5 || fips5.length !== 5 || !countyName) continue;
    const stateFips = fips5.slice(0, 2);
    const stMeta = STATE_BY_FIPS.get(stateFips);
    if (!stMeta) continue;

    if (!countiesByFips.has(fips5)) {
      countiesByFips.set(fips5, {
        fips5,
        stateCode: stMeta.abbr,
        stateName: stMeta.name,
        fullName: countyName,
        shortKey: normalizeCountyKey(countyName),
        zips: [],
      });
    }

    if (zip5 && /^\d{5}$/.test(zip5)) {
      const score = areaLandPart > 0 ? areaLandPart * 10 : areaWaterPart;
      const existing = bestCountyForZip.get(zip5);
      if (!existing || score > existing.area) {
        bestCountyForZip.set(zip5, { fips5, area: score });
      }
    }
  }

  const primaryFipsByZip = new Map<string, string>();
  for (const [zip5, best] of bestCountyForZip.entries()) {
    primaryFipsByZip.set(zip5, best.fips5);
    countiesByFips.get(best.fips5)?.zips.push(zip5);
  }

  const countyByStateAndKey = new Map<string, CountyInfo>();
  for (const info of countiesByFips.values()) {
    // Prefer "County"/"Parish"/"Borough" over independent cities if a shortKey collides (e.g. St. Louis, Baltimore, Fairfax, Richmond)
    const composite = `${info.stateCode}|${info.shortKey}`;
    const existing = countyByStateAndKey.get(composite);
    if (
      !existing ||
      (/\bcounty\b|\bparish\b|\bborough\b/i.test(info.fullName) &&
        !/\bcounty\b|\bparish\b|\bborough\b/i.test(existing.fullName))
    ) {
      countyByStateAndKey.set(composite, info);
    }
    // Also index exact full name lowercase (e.g. "baltimore city" vs "baltimore county")
    countyByStateAndKey.set(
      `${info.stateCode}|${info.fullName.toLowerCase()}`,
      info
    );
  }

  return { countiesByFips, countyByStateAndKey, primaryFipsByZip };
}

function resolveCountyMatch(
  stateCode: string,
  rawCountyCell: string,
  countyByStateAndKey: Map<string, CountyInfo>
): CountyInfo | null {
  const cleaned = stripWikiMarkup(rawCountyCell)
    .replace(/\([^)]*\)/g, "")
    .trim();
  if (!cleaned) return null;

  // Handle NYC borough aliases
  if (stateCode === "NY") {
    const nyLower = cleaned.toLowerCase();
    if (nyLower === "manhattan" || nyLower === "new york") {
      return countyByStateAndKey.get("NY|new york") ?? null;
    }
    if (nyLower === "brooklyn" || nyLower === "kings") {
      return countyByStateAndKey.get("NY|kings") ?? null;
    }
    if (nyLower === "the bronx" || nyLower === "bronx") {
      return countyByStateAndKey.get("NY|bronx") ?? null;
    }
    if (nyLower === "staten island" || nyLower === "richmond") {
      return countyByStateAndKey.get("NY|richmond") ?? null;
    }
  }

  const exact = countyByStateAndKey.get(`${stateCode}|${cleaned.toLowerCase()}`);
  if (exact) return exact;

  const key = normalizeCountyKey(cleaned);
  return countyByStateAndKey.get(`${stateCode}|${key}`) ?? null;
}

const WIKI_USER_AGENT =
  "CivicLookupPortal/0.1 (https://civic-portal-eta.vercel.app; nonpartisan civic lookup)";

async function fetchWikiWithRetry(url: string): Promise<Response> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(url, {
      headers: { "User-Agent": WIKI_USER_AGENT },
    });
    if (res.status !== 429) return res;
    const waitMs = 1500 * (attempt + 1);
    await new Promise((r) => setTimeout(r, waitMs));
  }
  return fetch(url, { headers: { "User-Agent": WIKI_USER_AGENT } });
}

/**
 * Parses Wikipedia's nationwide `List of district attorneys in the United States`
 * across all single-county and multi-county tables.
 */
async function fetchNationwideDistrictAttorneys(
  countyByStateAndKey: Map<string, CountyInfo>
): Promise<ParsedCountyOfficial[]> {
  console.log("Fetching nationwide District Attorneys from Wikipedia MediaWiki API...");
  const url =
    "https://en.wikipedia.org/w/api.php?action=query&prop=revisions&rvprop=content&rvslots=main&format=json&titles=List_of_district_attorneys_in_the_United_States";
  const res = await fetchWikiWithRetry(url);
  if (!res.ok) {
    throw new Error(`Wikipedia DA list fetch failed: HTTP ${res.status}`);
  }
  const json = (await res.json()) as {
    query?: {
      pages?: Record<
        string,
        { revisions?: Array<{ slots?: { main?: { "*": string } } }> }
      >;
    };
  };
  const wikitext = (
    Object.values(json.query?.pages ?? {})[0]?.revisions?.[0]?.slots?.main?.[
      "*"
    ] ?? ""
  ).replace(/<!--[\s\S]*?-->/g, "");

  const results: ParsedCountyOfficial[] = [];
  const seenFips = new Set<string>();

  // Split by `== State ==` headings
  const sections = wikitext.split(/\n(?===\s*[^=\n]+\s*==\s*\n)/);
  for (const sec of sections) {
    const headMatch = sec.match(/^==\s*([^=\n]+?)\s*==/);
    if (!headMatch) continue;
    const stateName = headMatch[1].trim();
    const stateCode = STATE_NAME_TO_ABBR.get(stateName.toLowerCase());
    if (!stateCode) continue;

    // Determine local prosecutor title from section intro/headers
    const defaultTitle =
      /\bstate'?s attorney\b/i.test(sec.slice(0, 600))
        ? "State's Attorney"
        : /\bcommonwealth'?s attorney\b/i.test(sec.slice(0, 600))
          ? "Commonwealth's Attorney"
          : /\bcounty prosecutor\b/i.test(sec.slice(0, 600))
            ? "County Prosecutor"
            : /\bprosecuting attorney\b/i.test(sec.slice(0, 600))
              ? "Prosecuting Attorney"
              : /\bcounty attorney\b/i.test(sec.slice(0, 600))
                ? "County Attorney"
                : /\bsolicitor\b/i.test(sec.slice(0, 600))
                  ? "Solicitor"
                  : "District Attorney";

    const isNonpartisanState = /non-?partisan/i.test(sec.slice(0, 500));
    const appointer = APPOINTED_DA_STATES[stateCode] ?? null;

    const tables = [...sec.matchAll(/\{\|[^\n]*wikitable[\s\S]*?\|\}/gi)];
    for (const tm of tables) {
      const tbl = tm[0];
      const rowBlocks = tbl.split(/\n\|-[^\n]*/);
      let headers: string[] = [];

      for (const block of rowBlocks) {
        const lines = block
          .split("\n")
          .map((l) => l.trim())
          .filter(Boolean);
        const headerCells: string[] = [];
        const dataCells: string[] = [];

        for (const line of lines) {
          if (
            line.startsWith("{|") ||
            line.startsWith("|+") ||
            line.startsWith("|}")
          ) {
            continue;
          }
          if (line.startsWith("!")) {
            for (const p of line.slice(1).split("!!")) {
              const attrCleaned = p.replace(
                /^\s*(?:scope|style|class|align|width|rowspan|colspan)[^|]*\|/i,
                ""
              );
              headerCells.push(stripWikiMarkup(attrCleaned).toLowerCase());
            }
          } else if (line.startsWith("|")) {
            for (const p of line.slice(1).split("||")) {
              let cell = p.trim();
              if (
                /^(?:style|align|class|scope|rowspan|colspan|data-sort-value)/i.test(
                  cell
                ) ||
                /^\{\{party shading/i.test(cell)
              ) {
                const pipeIdx = cell.indexOf("|");
                if (pipeIdx >= 0) {
                  const prefix = cell.slice(0, pipeIdx);
                  const rest = cell.slice(pipeIdx + 1).trim();
                  cell = /party shading/i.test(prefix)
                    ? `${prefix} ${rest}`
                    : rest;
                }
              }
              dataCells.push(cell);
            }
          }
        }

        if (headerCells.length >= 2 && headers.length === 0) {
          headers = headerCells;
          continue;
        }
        if (headers.length === 0 || dataCells.length < 2) continue;

        const countyColIdx = headers.findIndex((h) =>
          /county|counties|parish|parishes|borough|city|jurisdiction/i.test(h)
        );
        const nameColIdx = headers.findIndex((h) =>
          /attorney|prosecutor|solicitor|incumbent|name/i.test(h)
        );
        const partyColIdx = headers.findIndex((h) => /party/i.test(h));
        const yearColIdx = headers.findIndex((h) => /year|start|since|took office/i.test(h));

        if (countyColIdx < 0 || nameColIdx < 0) continue;

        // Handle occasional shifted row when a leading District column has a rowspan
        let cIdx = countyColIdx;
        let nIdx = nameColIdx;
        if (dataCells.length === headers.length - 1 && countyColIdx > 0) {
          cIdx = countyColIdx - 1;
          nIdx = nameColIdx - 1;
        }

        const rawCounty = dataCells[cIdx] ?? "";
        const rawNameCell = dataCells[nIdx] ?? "";
        const personName = cleanPersonName(rawNameCell);
        if (!personName) continue;

        const partyRaw =
          partyColIdx >= 0 && dataCells[partyColIdx]
            ? dataCells[partyColIdx]
            : rawNameCell;
        const party =
          parsePartyFromCell(partyRaw) ??
          (isNonpartisanState ? "Nonpartisan" : null);

        let termStart: string | null = null;
        if (yearColIdx >= 0 && dataCells[yearColIdx]) {
          const ym = stripWikiMarkup(dataCells[yearColIdx]).match(
            /\b(19[7-9]\d|20[0-2]\d)\b/
          );
          if (ym) termStart = `${ym[1]}-01-01`;
        }

        // Split multi-county cells (e.g. "Sabine, San Augustine")
        const countyTokens = stripWikiMarkup(rawCounty)
          .split(/,|;|\band\b/i)
          .map((s) => s.trim())
          .filter(Boolean);

        for (const token of countyTokens) {
          const county = resolveCountyMatch(
            stateCode,
            token,
            countyByStateAndKey
          );
          if (!county || seenFips.has(county.fips5)) continue;
          seenFips.add(county.fips5);

          results.push({
            fips5: county.fips5,
            stateCode,
            countyFullName: county.fullName,
            category: "district_attorney",
            fullName: personName,
            roleTitle: `${defaultTitle}, ${county.fullName}`,
            party,
            termStart,
            websiteUrl: null,
            selectionMethod: appointer ? "appointed" : "elected",
            appointedBy: appointer,
            governanceNote: appointer
              ? `Chief local criminal prosecutor for ${county.fullName}, ${stateName}. Selected by the ${appointer}.`
              : `Elected chief local criminal prosecutor for ${county.fullName}, ${stateName}, overseeing felony and misdemeanor prosecutions rather than legislative roll-call votes.`,
          });
        }
      }
    }
  }

  return results;
}

/**
 * Curated list of ~110 top populous U.S. counties (plus key dry-run / metro counties across ~40 states)
 * for County Executive / Board President and County Sheriff Wikipedia infobox ingestion.
 */
const TOP_COUNTY_FIPS: string[] = [
  "06037", // Los Angeles County, CA
  "17031", // Cook County, IL
  "48201", // Harris County, TX
  "04013", // Maricopa County, AZ
  "06073", // San Diego County, CA
  "06059", // Orange County, CA
  "12086", // Miami-Dade County, FL
  "48113", // Dallas County, TX
  "06065", // Riverside County, CA
  "36047", // Kings County (Brooklyn), NY
  "53033", // King County, WA
  "32003", // Clark County, NV
  "36081", // Queens County, NY
  "48439", // Tarrant County, TX
  "06071", // San Bernardino County, CA
  "48029", // Bexar County, TX
  "12011", // Broward County, FL
  "06085", // Santa Clara County, CA
  "26163", // Wayne County, MI
  "06001", // Alameda County, CA
  "25017", // Middlesex County, MA
  "36061", // New York County (Manhattan), NY
  "06067", // Sacramento County, CA
  "42101", // Philadelphia County, PA
  "36103", // Suffolk County, NY
  "12099", // Palm Beach County, FL
  "12057", // Hillsborough County, FL
  "12095", // Orange County, FL
  "36005", // Bronx County, NY
  "36059", // Nassau County, NY
  "39049", // Franklin County, OH
  "48453", // Travis County, TX
  "27053", // Hennepin County, MN
  "26125", // Oakland County, MI
  "39035", // Cuyahoga County, OH
  "42003", // Allegheny County, PA
  "49035", // Salt Lake County, UT
  "06013", // Contra Costa County, CA
  "51059", // Fairfax County, VA
  "37183", // Wake County, NC
  "37119", // Mecklenburg County, NC
  "13121", // Fulton County, GA
  "48085", // Collin County, TX
  "24031", // Montgomery County, MD
  "04019", // Pima County, AZ
  "06019", // Fresno County, CA
  "29189", // St. Louis County, MO
  "12031", // Duval County, FL
  "18097", // Marion County, IN
  "36119", // Westchester County, NY
  "13135", // Gwinnett County, GA
  "12103", // Pinellas County, FL
  "34003", // Bergen County, NJ
  "24033", // Prince George's County, MD
  "55079", // Milwaukee County, WI
  "47157", // Shelby County, TN
  "17043", // DuPage County, IL
  "53053", // Pierce County, WA
  "48121", // Denton County, TX
  "06029", // Kern County, CA
  "15003", // Honolulu County, HI
  "48157", // Fort Bend County, TX
  "26099", // Macomb County, MI
  "36029", // Erie County, NY
  "34023", // Middlesex County, NJ
  "34013", // Essex County, NJ
  "53061", // Snohomish County, WA
  "39061", // Hamilton County, OH
  "48141", // El Paso County, TX
  "24005", // Baltimore County, MD
  "42091", // Montgomery County, PA
  "06111", // Ventura County, CA
  "06075", // San Francisco County, CA
  "41051", // Multnomah County, OR
  "41067", // Washington County, OR
  "41005", // Clackamas County, OR
  "25025", // Suffolk County, MA
  "25009", // Essex County, MA
  "25027", // Worcester County, MA
  "25021", // Norfolk County, MA
  "08031", // Denver County, CO
  "08005", // Arapahoe County, CO
  "08041", // El Paso County, CO
  "08059", // Jefferson County, CO
  "13067", // Cobb County, GA
  "13089", // DeKalb County, GA
  "21111", // Jefferson County, KY
  "47037", // Davidson County, TN
  "40109", // Oklahoma County, OK
  "40143", // Tulsa County, OK
  "35001", // Bernalillo County, NM
  "29095", // Jackson County, MO
  "31055", // Douglas County, NE
  "19153", // Polk County, IA
  "20091", // Johnson County, KS
  "22071", // Orleans Parish, LA
  "22033", // East Baton Rouge Parish, LA
  "01073", // Jefferson County, AL
  "45045", // Greenville County, SC
  "45019", // Charleston County, SC
  "10003", // New Castle County, DE
  "44007", // Providence County, RI
  "09003", // Hartford County, CT
  "33011", // Hillsborough County, NH
  "23005", // Cumberland County, ME
  "50007", // Chittenden County, VT
  "02020", // Anchorage Municipality, AK
  "16001", // Ada County, ID
  "55025", // Dane County, WI
  "17097", // Lake County, IL
  "17197", // Will County, IL
  "27123", // Ramsey County, MN
  "34017", // Hudson County, NJ
  "42017", // Bucks County, PA
  "42045", // Delaware County, PA
  "36085", // Richmond County (Staten Island), NY
];

function extractInfoboxField(wikitext: string, fieldRegex: RegExp): string | null {
  const infobox = wikitext.slice(0, 16000);
  const lines = infobox.split("\n");
  for (const line of lines) {
    const m = line.match(/^\s*\|\s*([a-z0-9_]+)\s*=\s*(.*)$/i);
    if (m && fieldRegex.test(m[1])) {
      const val = m[2].trim();
      if (val) return val;
    }
  }
  return null;
}

async function fetchWikipediaBatch(
  titles: string[]
): Promise<{
  textByTitle: Map<string, string>;
  redirectMap: Map<string, string>;
}> {
  const textByTitle = new Map<string, string>();
  const redirectMap = new Map<string, string>();

  for (let i = 0; i < titles.length; i += 50) {
    const batch = titles.slice(i, i + 50);
    const url = `https://en.wikipedia.org/w/api.php?action=query&prop=revisions&rvprop=content&rvslots=main&redirects=1&format=json&titles=${encodeURIComponent(
      batch.join("|")
    )}`;
    const res = await fetchWikiWithRetry(url);
    if (!res.ok) continue;
    const json = (await res.json()) as {
      query?: {
        redirects?: Array<{ from: string; to: string }>;
        pages?: Record<
          string,
          {
            title: string;
            missing?: string;
            revisions?: Array<{ slots?: { main?: { "*": string } } }>;
          }
        >;
      };
    };
    for (const r of json.query?.redirects ?? []) {
      redirectMap.set(r.from, r.to);
    }
    for (const p of Object.values(json.query?.pages ?? {})) {
      const text = p.revisions?.[0]?.slots?.main?.["*"];
      if (!p.missing && text) {
        textByTitle.set(p.title, text);
      }
    }
    await new Promise((r) => setTimeout(r, 250));
  }

  return { textByTitle, redirectMap };
}

/**
 * Fetches County Executive / Board Chair / County Judge and County Sheriff
 * from Wikipedia infoboxes for top populous U.S. counties.
 */
async function fetchTopCountyExecutivesAndSheriffs(
  countiesByFips: Map<string, CountyInfo>
): Promise<{
  officials: ParsedCountyOfficial[];
  countyWebsiteByFips: Map<string, string>;
}> {
  // Combine curated top metro counties + top counties nationwide by Census ZCTA count (~260 total)
  const targetFipsSet = new Set<string>(TOP_COUNTY_FIPS);
  const byZipCount = Array.from(countiesByFips.values()).sort(
    (a, b) => b.zips.length - a.zips.length
  );
  for (const c of byZipCount) {
    if (targetFipsSet.size >= 260) break;
    targetFipsSet.add(c.fips5);
  }

  const targetCounties = Array.from(targetFipsSet)
    .map((f) => countiesByFips.get(f))
    .filter((c): c is CountyInfo => Boolean(c));

  const countyPageTitles = targetCounties.map(
    (c) => `${c.fullName}, ${c.stateName}`
  );
  // Dedicated Wikipedia officeholder pages for County Executives & County Sheriffs
  const execOfficeTitles = targetCounties.flatMap((c) => [
    `${c.fullName} Executive`,
    `County Executive of ${c.fullName}`,
  ]);
  const sheriffOfficeTitles = targetCounties.flatMap((c) => [
    `${c.fullName} Sheriff's Office`,
    `${c.fullName} Sheriff's Department`,
    `${c.fullName} Sheriff`,
    `${c.fullName} Sheriff's Office (${c.stateName})`,
    `${c.fullName} Sheriff's Department (${c.stateName})`,
  ]);

  console.log(
    `Fetching Wikipedia infoboxes for ${targetCounties.length} major counties (executives + sheriffs)...`
  );
  const countyPages = await fetchWikipediaBatch(countyPageTitles);
  const execOfficePages = await fetchWikipediaBatch(execOfficeTitles);
  const sheriffPages = await fetchWikipediaBatch(sheriffOfficeTitles);

  const officials: ParsedCountyOfficial[] = [];
  const countyWebsiteByFips = new Map<string, string>();

  for (const county of targetCounties) {
    // 1. County Executive / Board President / County Judge / Chair
    const reqTitle = `${county.fullName}, ${county.stateName}`;
    const resolvedTitle = countyPages.redirectMap.get(reqTitle) ?? reqTitle;
    const countyText = countyPages.textByTitle.get(resolvedTitle);

    let countySite: string | null = null;
    let foundExecutive = false;
    if (countyText) {
      countySite = extractInfoboxUrl(
        extractInfoboxField(countyText, /^website$/i) ?? ""
      );
      if (countySite) {
        countyWebsiteByFips.set(county.fips5, countySite);
      }

      // Inspect leader_title / leader_name pairs (blank suffix + 1..6)
      for (const suffix of ["", "1", "2", "3", "4", "5", "6"]) {
        const rawTitle = extractInfoboxField(
          countyText,
          new RegExp(`^leader_title${suffix}$`, "i")
        );
        const rawName = extractInfoboxField(
          countyText,
          new RegExp(`^leader_name${suffix}$`, "i")
        );
        if (!rawTitle || !rawName) continue;

        const cleanTitle = stripWikiMarkup(rawTitle);
        if (
          !/county executive|county mayor|county judge|mayor|president|chair(?:man|woman|person)?|chief executive|borough president|county manager|county administrator|parish president/i.test(
            cleanTitle
          ) ||
          /pro tem|vice|deputy|clerk|treasurer|assessor|auditor|sheriff|attorney|prosecutor/i.test(
            cleanTitle
          )
        ) {
          continue;
        }
        // Skip multi-member collapsible list rows
        if (/collapsible list|plainlist|ubl/i.test(rawName)) continue;

        const personName = cleanPersonName(rawName);
        if (!personName) continue;

        const party = parsePartyFromCell(rawName);
        const isAppointedCeo =
          /\bchief executive officer\b|\bcounty manager\b|\bcounty administrator\b/i.test(
            cleanTitle
          );
        const roleLabel = `${cleanTitle}, ${county.fullName}`;

        officials.push({
          fips5: county.fips5,
          stateCode: county.stateCode,
          countyFullName: county.fullName,
          category: "county_executive",
          fullName: personName,
          roleTitle: roleLabel,
          party,
          termStart: null,
          websiteUrl: countySite,
          selectionMethod: isAppointedCeo ? "appointed" : "elected",
          appointedBy: isAppointedCeo ? `${county.fullName} Board` : null,
          governanceNote: isAppointedCeo
            ? `Appointed chief administrative executive for ${county.fullName}, ${county.stateName}, overseeing county agencies and budget implementation.`
            : `Top county executive leader for ${county.fullName}, ${county.stateName}, overseeing county administration, public services, and budgets.`,
        });
        foundExecutive = true;
        break;
      }
    }

    // Fallback: Dedicated `<County> Executive` political post page (`| incumbent = ...`)
    if (!foundExecutive) {
      const execCandidates = [
        `${county.fullName} Executive`,
        `County Executive of ${county.fullName}`,
      ];
      for (const cand of execCandidates) {
        const execText = execOfficePages.textByTitle.get(
          execOfficePages.redirectMap.get(cand) ?? cand
        );
        if (!execText) continue;
        // Guard: make sure page is actually about this state
        if (
          !execText.toLowerCase().includes(county.stateName.toLowerCase())
        ) {
          continue;
        }
        const rawInc = extractInfoboxField(execText, /^incumbent$/i);
        const personName = rawInc ? cleanPersonName(rawInc) : null;
        if (!personName) continue;

        const execSite =
          extractInfoboxUrl(extractInfoboxField(execText, /^website$/i) ?? "") ??
          countySite;
        officials.push({
          fips5: county.fips5,
          stateCode: county.stateCode,
          countyFullName: county.fullName,
          category: "county_executive",
          fullName: personName,
          roleTitle: `County Executive, ${county.fullName}`,
          party: parsePartyFromCell(rawInc ?? ""),
          termStart: null,
          websiteUrl: execSite,
          selectionMethod: "elected",
          appointedBy: null,
          governanceNote: `Elected chief executive officer for ${county.fullName}, ${county.stateName}, overseeing county agencies, public services, and budgets.`,
        });
        foundExecutive = true;
        break;
      }
    }

    // 2. County Sheriff
    const sheriffCandidateTitles = [
      `${county.fullName} Sheriff's Office`,
      `${county.fullName} Sheriff's Department`,
      `${county.fullName} Sheriff's Office (${county.stateName})`,
      `${county.fullName} Sheriff's Department (${county.stateName})`,
      `${county.fullName} Sheriff`,
    ];
    let shText: string | undefined;
    for (const candTitle of sheriffCandidateTitles) {
      const hit = sheriffPages.textByTitle.get(
        sheriffPages.redirectMap.get(candTitle) ?? candTitle
      );
      if (
        hit &&
        hit.toLowerCase().includes(county.stateName.toLowerCase())
      ) {
        shText = hit;
        break;
      }
    }

    let sheriffName: string | null = null;
    let sheriffParty: string | null = null;
    let sheriffSite: string | null = countySite;

    if (shText) {
      sheriffSite =
        extractInfoboxUrl(extractInfoboxField(shText, /^website$/i) ?? "") ??
        countySite;

      // Strategy A: chief1_name / chief2_name when position is Sheriff (not Chief Deputy / Undersheriff)
      for (const idx of ["1", "2"]) {
        const pos = stripWikiMarkup(
          extractInfoboxField(shText, new RegExp(`^chief${idx}_position$`, "i")) ??
            ""
        );
        const cname = extractInfoboxField(
          shText,
          new RegExp(`^chief${idx}_name$`, "i")
        );
        if (
          cname &&
          (/\bsheriff\b/i.test(pos) || !pos) &&
          !/deputy|under|assistant|chief of/i.test(pos)
        ) {
          sheriffName = cleanPersonName(cname);
          sheriffParty = parsePartyFromCell(cname);
          if (sheriffName) break;
        }
      }

      // Strategy B: incumbent / electee / minister1_name / sheriff / agency_head
      if (!sheriffName) {
        const electee =
          extractInfoboxField(shText, /^incumbent$/i) ??
          extractInfoboxField(shText, /^electee$/i) ??
          extractInfoboxField(shText, /^minister1_name$/i) ??
          extractInfoboxField(shText, /^sheriff$/i) ??
          extractInfoboxField(shText, /^agency_head$/i);
        if (electee) {
          sheriffName = cleanPersonName(electee);
          sheriffParty = parsePartyFromCell(electee);
        }
      }

      // Strategy C: Lead paragraph "current sheriff ... is [[Name]]" or "headed by ... currently [[Name]]"
      if (!sheriffName) {
        const lead = shText.slice(0, 6000).replace(/<!--[\s\S]*?-->/g, "");
        const leadMatch =
          lead.match(
            /(?:current(?:ly)?\s+(?:headed|led)\s+by[^.\n]{0,60}?|current\s+sheriff[^.\n]{0,40}?\bis\s+)(?:Sheriff\s+)?(\[\[[^\]|]+(?:\|[^\]]+)?\]\]|[A-Z][a-z]+(?:\s+[A-Z]\.?)?\s+[A-Z][a-zA-Z'-]+)/i
          ) ??
          lead.match(
            /headed\s+by\s+(?:the\s+)?[^.\n]{0,50}?currently\s+(\[\[[^\]|]+(?:\|[^\]]+)?\]\])/i
          );
        if (leadMatch?.[1]) {
          sheriffName = cleanPersonName(leadMatch[1]);
        }
      }
    }

    // Fallback Strategy D: Check County page's own leader_title1..8 for Sheriff
    if (!sheriffName && countyText) {
      for (const suffix of ["", "1", "2", "3", "4", "5", "6", "7", "8"]) {
        const rawTitle = extractInfoboxField(
          countyText,
          new RegExp(`^leader_title${suffix}$`, "i")
        );
        const rawName = extractInfoboxField(
          countyText,
          new RegExp(`^leader_name${suffix}$`, "i")
        );
        if (
          rawTitle &&
          rawName &&
          /\bsheriff\b/i.test(stripWikiMarkup(rawTitle))
        ) {
          sheriffName = cleanPersonName(rawName);
          sheriffParty = parsePartyFromCell(rawName);
          if (sheriffName) break;
        }
      }
    }

    if (sheriffName) {
      const appointer = APPOINTED_SHERIFF_COUNTIES[county.fips5] ?? null;
      officials.push({
        fips5: county.fips5,
        stateCode: county.stateCode,
        countyFullName: county.fullName,
        category: "county_sheriff",
        fullName: sheriffName,
        roleTitle: `Sheriff, ${county.fullName}`,
        party: sheriffParty,
        termStart: null,
        websiteUrl: sheriffSite,
        selectionMethod: appointer ? "appointed" : "elected",
        appointedBy: appointer,
        governanceNote: appointer
          ? `Chief county law enforcement officer for ${county.fullName}, ${county.stateName}, appointed by ${appointer}.`
          : `Elected chief law enforcement officer for ${county.fullName}, ${county.stateName}, typically overseeing county jails, court security, civil process, and unincorporated-area patrol.`,
      });
    }
  }

  return { officials, countyWebsiteByFips };
}

export async function collectCountyOfficials(): Promise<{
  officials: ParsedCountyOfficial[];
  countiesByFips: Map<string, CountyInfo>;
  stats: {
    districtAttorneys: number;
    countyExecutives: number;
    countySheriffs: number;
    uniqueCounties: number;
  };
}> {
  const { countiesByFips, countyByStateAndKey } =
    await loadCensusCountyZctaMap();
  const das = await fetchNationwideDistrictAttorneys(countyByStateAndKey);
  const topExecsAndSheriffs = await fetchTopCountyExecutivesAndSheriffs(
    countiesByFips
  );

  // Enrich District Attorneys with official county website when we fetched one
  for (const da of das) {
    const site = topExecsAndSheriffs.countyWebsiteByFips.get(da.fips5);
    if (site && !da.websiteUrl) {
      da.websiteUrl = site;
    }
  }

  const all = [...topExecsAndSheriffs.officials, ...das];
  const uniqueCounties = new Set(all.map((o) => o.fips5)).size;

  return {
    officials: all,
    countiesByFips,
    stats: {
      districtAttorneys: das.length,
      countyExecutives: topExecsAndSheriffs.officials.filter(
        (o) => o.category === "county_executive"
      ).length,
      countySheriffs: topExecsAndSheriffs.officials.filter(
        (o) => o.category === "county_sheriff"
      ).length,
      uniqueCounties,
    },
  };
}

export async function ingestCountyOfficials(client: Client): Promise<{
  districtAttorneys: number;
  countyExecutives: number;
  countySheriffs: number;
  uniqueCounties: number;
  zipMappingsAdded: number;
}> {
  const { officials, countiesByFips, stats } = await collectCountyOfficials();

  // 1. Batch-insert all distinct county jurisdictions
  const uniqueJurisdictions = new Map<
    string,
    { category: string; stateCode: string; name: string; externalOcdId: string; fips5: string }
  >();
  for (const off of officials) {
    const key = `${off.fips5}|${off.category}`;
    if (!uniqueJurisdictions.has(key)) {
      uniqueJurisdictions.set(key, {
        category: off.category,
        stateCode: off.stateCode,
        name: off.countyFullName,
        externalOcdId: `county-fips:${off.fips5}`,
        fips5: off.fips5,
      });
    }
  }

  const jList = Array.from(uniqueJurisdictions.values());
  const J_BATCH = 500;
  for (let i = 0; i < jList.length; i += J_BATCH) {
    const batch = jList.slice(i, i + J_BATCH);
    await client.query(
      `INSERT INTO jurisdictions (level, category, state_code, name, external_ocd_id)
       SELECT 'municipal', t.cat, t.st, t.nm, t.ocd
       FROM UNNEST($1::text[], $2::char(2)[], $3::text[], $4::text[]) AS t(cat, st, nm, ocd)
       WHERE NOT EXISTS (
         SELECT 1 FROM jurisdictions existing
         WHERE existing.category = t.cat AND existing.external_ocd_id = t.ocd
       )`,
      [
        batch.map((b) => b.category),
        batch.map((b) => b.stateCode),
        batch.map((b) => b.name),
        batch.map((b) => b.externalOcdId),
      ]
    );
  }

  // Load back all county jurisdiction IDs
  const jRows = await client.query<{
    id: number;
    category: string;
    external_ocd_id: string;
  }>(
    `SELECT id, category, external_ocd_id
     FROM jurisdictions
     WHERE category IN ('county_executive', 'county_sheriff', 'district_attorney')
       AND external_ocd_id LIKE 'county-fips:%'`
  );
  const jurisdictionIdByKey = new Map<string, number>();
  for (const r of jRows.rows) {
    const fips5 = r.external_ocd_id.replace("county-fips:", "");
    jurisdictionIdByKey.set(`${fips5}|${r.category}`, Number(r.id));
  }

  // 2. Batch-upsert officials (insert new or update existing by jurisdiction_id + LOWER(full_name))
  const preparedOfficials = officials
    .map((off) => {
      const jid = jurisdictionIdByKey.get(`${off.fips5}|${off.category}`);
      return jid ? { ...off, jurisdictionId: jid } : null;
    })
    .filter((x): x is ParsedCountyOfficial & { jurisdictionId: number } => Boolean(x));

  const O_BATCH = 400;
  for (let i = 0; i < preparedOfficials.length; i += O_BATCH) {
    const batch = preparedOfficials.slice(i, i + O_BATCH);
    const jids = batch.map((b) => b.jurisdictionId);
    const names = batch.map((b) => b.fullName);
    const roles = batch.map((b) => b.roleTitle);
    const parties = batch.map((b) => b.party);
    const starts = batch.map((b) => b.termStart);
    const urls = batch.map((b) => b.websiteUrl);
    const notes = batch.map((b) => b.governanceNote);
    const methods = batch.map((b) => b.selectionMethod);
    const appointers = batch.map((b) => b.appointedBy);

    // Update existing matching rows
    await client.query(
      `UPDATE officials o
       SET role_title = t.role_title,
           party = COALESCE(t.party, o.party),
           term_start = COALESCE(t.term_start, o.term_start),
           website_url = COALESCE(t.website_url, o.website_url),
           governance_note = t.governance_note,
           selection_method = t.selection_method,
           appointed_by = t.appointed_by,
           last_synced_at = NOW()
       FROM UNNEST(
         $1::int[], $2::text[], $3::text[], $4::text[], $5::date[],
         $6::text[], $7::text[], $8::text[], $9::text[]
       ) AS t(jid, full_name, role_title, party, term_start, website_url, governance_note, selection_method, appointed_by)
       WHERE o.jurisdiction_id = t.jid
         AND LOWER(o.full_name) = LOWER(t.full_name)`,
      [jids, names, roles, parties, starts, urls, notes, methods, appointers]
    );

    // Insert missing rows
    await client.query(
      `INSERT INTO officials (
         jurisdiction_id, full_name, role_title, party, term_start,
         website_url, governance_note, selection_method, appointed_by, last_synced_at
       )
       SELECT t.jid, t.full_name, t.role_title, t.party, t.term_start,
              t.website_url, t.governance_note, t.selection_method, t.appointed_by, NOW()
       FROM UNNEST(
         $1::int[], $2::text[], $3::text[], $4::text[], $5::date[],
         $6::text[], $7::text[], $8::text[], $9::text[]
       ) AS t(jid, full_name, role_title, party, term_start, website_url, governance_note, selection_method, appointed_by)
       WHERE NOT EXISTS (
         SELECT 1 FROM officials o
         WHERE o.jurisdiction_id = t.jid AND LOWER(o.full_name) = LOWER(t.full_name)
       )`,
      [jids, names, roles, parties, starts, urls, notes, methods, appointers]
    );
  }

  // 3. Batch-insert ZIP-to-County jurisdiction mappings (only for ZIPs already known in zip_jurisdiction_map)
  const zipsToMap: Array<{ zip5: string; jurisdictionId: number }> = [];
  for (const [key, jurisdictionId] of jurisdictionIdByKey.entries()) {
    const fips5 = key.split("|")[0];
    const countyInfo = countiesByFips.get(fips5);
    if (!countyInfo) continue;
    for (const zip5 of countyInfo.zips) {
      zipsToMap.push({ zip5, jurisdictionId });
    }
  }

  let zipMappingsAdded = 0;
  const Z_BATCH = 3000;
  for (let i = 0; i < zipsToMap.length; i += Z_BATCH) {
    const batch = zipsToMap.slice(i, i + Z_BATCH);
    const res = await client.query(
      `INSERT INTO zip_jurisdiction_map (zip5, jurisdiction_id, is_ambiguous, refinement_hint)
       SELECT DISTINCT t.zip5, t.jid, FALSE, NULL
       FROM UNNEST($1::char(5)[], $2::int[]) AS t(zip5, jid)
       WHERE EXISTS (SELECT 1 FROM zip_jurisdiction_map z0 WHERE z0.zip5 = t.zip5)
         AND NOT EXISTS (
           SELECT 1 FROM zip_jurisdiction_map existing
           WHERE existing.zip5 = t.zip5 AND existing.jurisdiction_id = t.jid
         )`,
      [batch.map((b) => b.zip5), batch.map((b) => b.jurisdictionId)]
    );
    zipMappingsAdded += res.rowCount ?? 0;
  }

  console.log(
    `✓ Synced County Leaders across ${stats.uniqueCounties} counties: ${stats.countyExecutives} County Executives, ${stats.countySheriffs} County Sheriffs, ${stats.districtAttorneys} District Attorneys (${zipMappingsAdded} ZIP mappings added).`
  );

  return { ...stats, zipMappingsAdded };
}
