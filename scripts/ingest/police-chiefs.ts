import type { Client } from "pg";
import { STATE_BY_ABBR } from "./state-fips";

const WIKI_USER_AGENT =
  "CivicLookupPortal/0.1 (https://civic-portal-eta.vercel.app; nonpartisan civic lookup)";

// Overrides for cities whose Wikipedia Police Department page uses a non-standard name
const POLICE_DEPT_OVERRIDES: Record<string, string[]> = {
  "NY|New York": ["New York City Police Department"],
  "OR|Portland": ["Portland Police Bureau"],
  "DC|Washington": ["Metropolitan Police Department of the District of Columbia"],
  "NV|Las Vegas": ["Las Vegas Metropolitan Police Department"],
  "KY|Louisville": ["Louisville Metro Police Department"],
  "IN|Indianapolis": ["Indianapolis Metropolitan Police Department"],
  "TN|Nashville": ["Metropolitan Nashville Police Department"],
  "NC|Charlotte": ["Charlotte-Mecklenburg Police Department"],
  "MO|St. Louis": ["St. Louis Metropolitan Police Department"],
  "MO|Kansas City": ["Kansas City Police Department (Missouri)"],
  "OH|Columbus": ["Columbus Division of Police"],
  "FL|Jacksonville": ["Jacksonville Sheriff's Office"],
  "GA|Savannah": ["Savannah Police Department (Georgia)"],
  "CO|Aurora": ["Aurora Police Department (Colorado)"],
  "IL|Aurora": ["Aurora Police Department (Illinois)"],
  "CA|Glendale": ["Glendale Police Department (California)"],
  "AZ|Glendale": ["Glendale Police Department (Arizona)"],
  "OR|Springfield": ["Springfield Police Department (Oregon)"],
  "MO|Springfield": ["Springfield Police Department (Missouri)"],
  "MA|Springfield": ["Springfield Police Department (Massachusetts)"],
  "IL|Springfield": ["Springfield Police Department (Illinois)"],
  "WA|Vancouver": ["Vancouver Police Department (Washington)"],
  "FL|Miami": ["Miami Police Department"],
  "VA|Virginia Beach": ["Virginia Beach Police Department"],
  "TX|Arlington": ["Arlington Police Department (Texas)"],
  "VA|Arlington": ["Arlington County Police Department"],
  "CA|Pasadena": ["Pasadena Police Department (California)"],
  "TX|Pasadena": ["Pasadena Police Department (Texas)"],
  "NJ|Newark": ["Newark Police Department (New Jersey)"],
  "CA|Richmond": ["Richmond Police Department (California)"],
  "VA|Richmond": ["Richmond Police Department (Virginia)"],
  "GA|Columbus": ["Columbus Police Department (Georgia)"],
  "OH|Cleveland": ["Cleveland Division of Police"],
  "OH|Toledo": ["Toledo Police Department"],
  "NY|Rochester": ["Rochester Police Department (New York)"],
  "MN|Rochester": ["Rochester Police Department (Minnesota)"],
};

// Cities where the Police Chief is appointed by a City Manager (Council-Manager form)
const COUNCIL_MANAGER_CITIES = new Set([
  "AZ|Phoenix",
  "TX|Dallas",
  "TX|San Antonio",
  "TX|Austin",
  "TX|Fort Worth",
  "TX|El Paso",
  "CA|San Jose",
  "CA|Sacramento",
  "CA|Long Beach",
  "CA|Anaheim",
  "CA|Riverside",
  "NC|Charlotte",
  "NC|Raleigh",
  "OH|Cincinnati",
  "MO|Kansas City",
  "VA|Virginia Beach",
  "OK|Oklahoma City",
  "CO|Aurora",
  "KS|Wichita",
  "AZ|Tucson",
  "AZ|Mesa",
  "OR|Portland",
]);

interface CityMayorRow {
  mayorJurisdictionId: number;
  name: string;
  cityClean: string;
  stateCode: string;
  stateName: string;
  externalOcdId: string;
}

export interface ParsedPoliceChief {
  city: CityMayorRow;
  fullName: string;
  roleTitle: string;
  departmentName: string;
  websiteUrl: string | null;
  appointedBy: string;
  governanceNote: string;
}

function stripCityPrefix(raw: string): string {
  return raw
    .replace(/^City of\s+/i, "")
    .replace(/^Town of\s+/i, "")
    .replace(/^Village of\s+/i, "")
    .replace(/^Municipality of\s+/i, "")
    .replace(/,\s*[A-Z]{2}$/, "")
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

function extractInfoboxField(wikitext: string, fieldRegex: RegExp): string | null {
  const infobox = wikitext.slice(0, 18000);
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

function cleanChiefName(raw: string): string | null {
  const cleaned = stripWikiMarkup(raw)
    .replace(/\s*\([^)]*\)\s*/g, " ")
    .replace(
      /^(?:Interim|Acting|Deputy\s+Chief|Assistant\s+Chief|Chief\s+of\s+Police|Chief|Commissioner|Superintendent|Colonel|Captain|Commander|Director|Sheriff)\s+/gi,
      ""
    )
    .replace(
      /^(?:Interim|Acting|Deputy\s+Chief|Assistant\s+Chief|Chief|Commissioner|Superintendent|Colonel)\s+/gi,
      ""
    )
    .replace(/\s*,\s*(?:Chief|Interim|Acting|Jr\.\s*$|Sr\.\s*$).*$/i, (m) =>
      /^,\s*(?:Jr|Sr)/i.test(m) ? m : ""
    )
    .replace(/\s+/g, " ")
    .trim();

  if (
    !cleaned ||
    cleaned.length < 4 ||
    cleaned.length > 60 ||
    !cleaned.includes(" ") ||
    /\b(?:vacant|tbd|none|unknown|police|department|bureau|office|city|mayor|board|commission|staff|command|incumbent)\b/i.test(
      cleaned
    ) ||
    /\d/.test(cleaned)
  ) {
    return null;
  }
  return cleaned;
}

function normalizePositionLabel(rawPos: string, deptName: string): string {
  const cleaned = stripWikiMarkup(rawPos)
    .replace(/\s*\([^)]*\)\s*/g, "")
    .trim();
  const isInterim = /\b(?:interim|acting)\b/i.test(cleaned);
  const prefix = isInterim ? "Acting " : "";

  if (/superintendent/i.test(cleaned)) {
    return `${prefix}Superintendent, ${deptName}`;
  }
  if (/commissioner/i.test(cleaned)) {
    return `${prefix}Police Commissioner, ${deptName}`;
  }
  if (/director/i.test(cleaned)) {
    return `${prefix}Police Director, ${deptName}`;
  }
  if (/sheriff/i.test(cleaned)) {
    return `${prefix}Sheriff, ${deptName}`;
  }
  return `${prefix}Chief of Police, ${deptName}`;
}

async function fetchWikiWithRetry(url: string): Promise<Response> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(url, {
      headers: { "User-Agent": WIKI_USER_AGENT },
    });
    if (res.status !== 429) return res;
    await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
  }
  return fetch(url, { headers: { "User-Agent": WIKI_USER_AGENT } });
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

export async function collectCityPoliceChiefs(
  client: Client
): Promise<ParsedPoliceChief[]> {
  const mayorRows = await client.query<{
    id: number;
    name: string;
    state_code: string;
    external_ocd_id: string | null;
  }>(
    `SELECT id, name, TRIM(state_code) AS state_code, external_ocd_id
     FROM jurisdictions
     WHERE category = 'mayor' AND external_ocd_id IS NOT NULL
     ORDER BY id`
  );

  const cities: CityMayorRow[] = mayorRows.rows
    .map((r) => {
      const stMeta = STATE_BY_ABBR.get(r.state_code);
      if (!stMeta || !r.external_ocd_id) return null;
      return {
        mayorJurisdictionId: Number(r.id),
        name: r.name,
        cityClean: stripCityPrefix(r.name),
        stateCode: r.state_code,
        stateName: stMeta.name,
        externalOcdId: r.external_ocd_id,
      };
    })
    .filter((c): c is CityMayorRow => Boolean(c));

  const candidateTitleMap = new Map<number, string[]>();
  const allTitles = new Set<string>();

  for (const city of cities) {
    const key = `${city.stateCode}|${city.cityClean}`;
    const cands = POLICE_DEPT_OVERRIDES[key] ?? [
      `${city.cityClean} Police Department`,
      `${city.cityClean} Police Department (${city.stateName})`,
      `${city.cityClean} Police Bureau`,
    ];
    candidateTitleMap.set(city.mayorJurisdictionId, cands);
    for (const t of cands) allTitles.add(t);
  }

  console.log(
    `Fetching Wikipedia Police Department pages for ${cities.length} cities (${allTitles.size} candidate titles)...`
  );
  const wiki = await fetchWikipediaBatch(Array.from(allTitles));

  const parsed: ParsedPoliceChief[] = [];

  for (const city of cities) {
    const cands = candidateTitleMap.get(city.mayorJurisdictionId) ?? [];
    let resolvedPageTitle: string | null = null;
    let text: string | null = null;

    for (const cand of cands) {
      const target = wiki.redirectMap.get(cand) ?? cand;
      const hit = wiki.textByTitle.get(target);
      if (!hit) continue;
      // Ensure the page is actually about this state/city (prevents cross-state collisions like Springfield or Aurora)
      const lower = hit.slice(0, 6000).toLowerCase();
      if (
        lower.includes(city.stateName.toLowerCase()) ||
        (city.stateCode === "DC" && lower.includes("district of columbia"))
      ) {
        resolvedPageTitle = target;
        text = hit;
        break;
      }
    }

    if (!text || !resolvedPageTitle) continue;

    // Extract clean department name (strip trailing "(State)" disambiguator)
    const departmentName = resolvedPageTitle.replace(/\s*\([^)]+\)\s*$/, "").trim();
    const websiteUrl = extractInfoboxUrl(
      extractInfoboxField(text, /^website$/i) ?? ""
    );

    let rawName: string | null = null;
    let rawPos: string | null = null;

    // Strategy A: chief1_name when chief1_position is the top head (not First Deputy / Deputy / Assistant)
    const c1Name = extractInfoboxField(text, /^chief1_name$/i);
    const c1Pos = stripWikiMarkup(
      extractInfoboxField(text, /^chief1_position$/i) ?? ""
    );
    if (
      c1Name &&
      !/first\s+deputy|deputy\s+commissioner|deputy\s+chief|assistant\s+chief|chief\s+of\s+staff|undersheriff|chief\s+deputy/i.test(
        c1Pos
      )
    ) {
      rawName = c1Name;
      rawPos = c1Pos || "Chief of Police";
    }

    // Strategy B: minister1_name when electee_type or minister1_pfo is Police Commissioner / Chief of Police
    if (!rawName || !cleanChiefName(rawName)) {
      const m1Name = extractInfoboxField(text, /^minister1_name$/i);
      const m1Pfo = stripWikiMarkup(
        extractInfoboxField(text, /^minister1_pfo$/i) ?? ""
      );
      const electeeType = stripWikiMarkup(
        extractInfoboxField(text, /^electee_type$/i) ?? ""
      );
      const roleSignal = `${m1Pfo} ${electeeType}`;
      if (
        m1Name &&
        /(?:police\s+commissioner|chief\s+of\s+police|police\s+chief|superintendent|police\s+director)/i.test(
          roleSignal
        ) &&
        !/mayor|commission\s+president|board|council|governor/i.test(roleSignal)
      ) {
        rawName = m1Name;
        rawPos = m1Pfo || electeeType;
      }
    }

    // Strategy C: agency_head / commissioner / chief
    if (!rawName || !cleanChiefName(rawName)) {
      const alt =
        extractInfoboxField(text, /^agency_head$/i) ??
        extractInfoboxField(text, /^commissioner$/i);
      if (alt) {
        rawName = alt;
        rawPos = "Chief of Police";
      }
    }

    const fullName = rawName ? cleanChiefName(rawName) : null;
    if (!fullName) continue;

    const cityKey = `${city.stateCode}|${city.cityClean}`;
    const isCouncilManager = COUNCIL_MANAGER_CITIES.has(cityKey);
    const appointedBy = isCouncilManager
      ? `City Manager of ${city.cityClean}`
      : `Mayor of ${city.cityClean}`;

    parsed.push({
      city,
      fullName,
      roleTitle: normalizePositionLabel(rawPos ?? "Chief of Police", departmentName),
      departmentName,
      websiteUrl,
      appointedBy,
      governanceNote: `Appointed head of the ${departmentName} in ${city.cityClean}, ${city.stateName}, overseeing municipal policing operations and public safety rather than legislative roll-call votes. Appointed by the ${appointedBy}.`,
    });
  }

  return parsed;
}

export async function ingestCityPoliceChiefs(client: Client): Promise<{
  chiefsSynced: number;
  zipMappingsAdded: number;
}> {
  const chiefs = await collectCityPoliceChiefs(client);
  let chiefsSynced = 0;

  for (const ch of chiefs) {
    // Upsert police_chief jurisdiction sharing the exact municipal external_ocd_id
    const existingJ = await client.query<{ id: number }>(
      `SELECT id FROM jurisdictions
       WHERE category = 'police_chief' AND external_ocd_id = $1
       LIMIT 1`,
      [ch.city.externalOcdId]
    );

    let jurisdictionId: number;
    if (existingJ.rows[0]) {
      jurisdictionId = Number(existingJ.rows[0].id);
    } else {
      const insJ = await client.query<{ id: number }>(
        `INSERT INTO jurisdictions (level, category, state_code, name, external_ocd_id)
         VALUES ('municipal', 'police_chief', $1, $2, $3)
         RETURNING id`,
        [ch.city.stateCode, ch.city.name, ch.city.externalOcdId]
      );
      jurisdictionId = Number(insJ.rows[0].id);
    }

    const existingOff = await client.query<{ id: number }>(
      `SELECT id FROM officials
       WHERE jurisdiction_id = $1 AND LOWER(full_name) = LOWER($2)
       LIMIT 1`,
      [jurisdictionId, ch.fullName]
    );

    if (existingOff.rows[0]) {
      await client.query(
        `UPDATE officials
         SET role_title = $1,
             website_url = COALESCE($2, website_url),
             governance_note = $3,
             selection_method = 'appointed',
             appointed_by = $4,
             last_synced_at = NOW()
         WHERE id = $5`,
        [
          ch.roleTitle,
          ch.websiteUrl,
          ch.governanceNote,
          ch.appointedBy,
          Number(existingOff.rows[0].id),
        ]
      );
    } else {
      await client.query(
        `INSERT INTO officials (
           jurisdiction_id, full_name, role_title, party, website_url,
           governance_note, selection_method, appointed_by, last_synced_at
         ) VALUES ($1, $2, $3, NULL, $4, $5, 'appointed', $6, NOW())`,
        [
          jurisdictionId,
          ch.fullName,
          ch.roleTitle,
          ch.websiteUrl,
          ch.governanceNote,
          ch.appointedBy,
        ]
      );
    }

    chiefsSynced++;
  }

  // Clone UNAMBIGUOUS ZIP mappings from each city's mayor jurisdiction onto its police_chief jurisdiction
  // (Ambiguous split-ZIPs auto-include matching police_chief via external_ocd_id in civic-service.ts!)
  const zipRes = await client.query(
    `INSERT INTO zip_jurisdiction_map (zip5, jurisdiction_id, is_ambiguous, refinement_hint)
     SELECT DISTINCT z.zip5, pc_j.id, FALSE, NULL
     FROM zip_jurisdiction_map z
     JOIN jurisdictions m_j
       ON m_j.id = z.jurisdiction_id
      AND m_j.category = 'mayor'
      AND z.is_ambiguous = FALSE
     JOIN jurisdictions pc_j
       ON pc_j.external_ocd_id = m_j.external_ocd_id
      AND pc_j.category = 'police_chief'
     WHERE NOT EXISTS (
       SELECT 1 FROM zip_jurisdiction_map existing
       WHERE existing.zip5 = z.zip5 AND existing.jurisdiction_id = pc_j.id
     )`
  );

  const zipMappingsAdded = zipRes.rowCount ?? 0;
  console.log(
    `✓ Synced City Police Chiefs: ${chiefsSynced} cities (${zipMappingsAdded} unambiguous ZIP mappings added).`
  );

  return { chiefsSynced, zipMappingsAdded };
}
