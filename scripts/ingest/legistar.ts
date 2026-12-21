import type { Client } from "pg";

export interface LegistarClientConfig {
  client: string;
  stateCode: string;
  displayName: string;
  kind: "city" | "county";
  /** Optional match substring(s) for reusing existing jurisdiction_zips */
  zipMatchName: string;
  /** Optional explicit fallback ZIP codes when no existing mayor/police_chief row matches */
  fallbackZips?: string[];
  /** Prefer bodies matching this regex; fallback picks first active Council/Board body */
  bodyNameRegex?: RegExp;
}

/**
 * Verified active (2026) public Legistar Web API jurisdictions (Granicus).
 * Zero API key required; all endpoints are official municipal/county public records.
 */
export const LEGISTAR_CLIENTS: LegistarClientConfig[] = [
  // Cities (27)
  { client: "alexandria", stateCode: "VA", displayName: "City of Alexandria", kind: "city", zipMatchName: "Alexandria" },
  { client: "baltimore", stateCode: "MD", displayName: "City of Baltimore", kind: "city", zipMatchName: "Baltimore" },
  { client: "boston", stateCode: "MA", displayName: "City of Boston", kind: "city", zipMatchName: "Boston" },
  { client: "revere", stateCode: "MA", displayName: "City of Revere", kind: "city", zipMatchName: "Revere", fallbackZips: ["02151"] },
  { client: "salem", stateCode: "MA", displayName: "City of Salem", kind: "city", zipMatchName: "Salem", fallbackZips: ["01970"] },
  { client: "somervillema", stateCode: "MA", displayName: "City of Somerville", kind: "city", zipMatchName: "Somerville", fallbackZips: ["02143", "02144", "02145"] },
  { client: "coloradosprings", stateCode: "CO", displayName: "City of Colorado Springs", kind: "city", zipMatchName: "Colorado Springs" },
  { client: "columbus", stateCode: "OH", displayName: "City of Columbus", kind: "city", zipMatchName: "Columbus" },
  { client: "corpuschristi", stateCode: "TX", displayName: "City of Corpus Christi", kind: "city", zipMatchName: "Corpus Christi" },
  { client: "denver", stateCode: "CO", displayName: "City and County of Denver", kind: "city", zipMatchName: "Denver" },
  { client: "fresno", stateCode: "CA", displayName: "City of Fresno", kind: "city", zipMatchName: "Fresno" },
  { client: "lexington", stateCode: "KY", displayName: "Lexington-Fayette Urban County", kind: "city", zipMatchName: "Lexington" },
  { client: "louisville", stateCode: "KY", displayName: "Louisville Metro", kind: "city", zipMatchName: "Louisville" },
  { client: "madison", stateCode: "WI", displayName: "City of Madison", kind: "city", zipMatchName: "Madison" },
  { client: "mesa", stateCode: "AZ", displayName: "City of Mesa", kind: "city", zipMatchName: "Mesa" },
  { client: "milwaukee", stateCode: "WI", displayName: "City of Milwaukee", kind: "city", zipMatchName: "Milwaukee" },
  { client: "nashville", stateCode: "TN", displayName: "Metropolitan Nashville", kind: "city", zipMatchName: "Nashville" },
  { client: "newark", stateCode: "NJ", displayName: "City of Newark", kind: "city", zipMatchName: "Newark" },
  { client: "oakland", stateCode: "CA", displayName: "City of Oakland", kind: "city", zipMatchName: "Oakland" },
  { client: "phoenix", stateCode: "AZ", displayName: "City of Phoenix", kind: "city", zipMatchName: "Phoenix" },
  { client: "pittsburgh", stateCode: "PA", displayName: "City of Pittsburgh", kind: "city", zipMatchName: "Pittsburgh" },
  { client: "plano", stateCode: "TX", displayName: "City of Plano", kind: "city", zipMatchName: "Plano" },
  { client: "richmondva", stateCode: "VA", displayName: "City of Richmond", kind: "city", zipMatchName: "Richmond" },
  { client: "sacramento", stateCode: "CA", displayName: "City of Sacramento", kind: "city", zipMatchName: "Sacramento" },
  { client: "sanantonio", stateCode: "TX", displayName: "City of San Antonio", kind: "city", zipMatchName: "San Antonio" },
  { client: "sanjose", stateCode: "CA", displayName: "City of San Jose", kind: "city", zipMatchName: "San Jose" },
  { client: "seattle", stateCode: "WA", displayName: "City of Seattle", kind: "city", zipMatchName: "Seattle" },
  { client: "stockton", stateCode: "CA", displayName: "City of Stockton", kind: "city", zipMatchName: "Stockton" },
  { client: "stpaul", stateCode: "MN", displayName: "City of Saint Paul", kind: "city", zipMatchName: "Saint Paul" },
  { client: "toledo", stateCode: "OH", displayName: "City of Toledo", kind: "city", zipMatchName: "Toledo" },

  // Counties (17)
  { client: "alameda", stateCode: "CA", displayName: "Alameda County", kind: "county", zipMatchName: "Alameda" },
  { client: "broward", stateCode: "FL", displayName: "Broward County", kind: "county", zipMatchName: "Broward" },
  { client: "clark", stateCode: "NV", displayName: "Clark County", kind: "county", zipMatchName: "Clark" },
  { client: "cook-county", stateCode: "IL", displayName: "Cook County", kind: "county", zipMatchName: "Cook" },
  { client: "dane", stateCode: "WI", displayName: "Dane County", kind: "county", zipMatchName: "Dane" },
  { client: "erie", stateCode: "NY", displayName: "Erie County", kind: "county", zipMatchName: "Erie" },
  { client: "fresnocounty", stateCode: "CA", displayName: "Fresno County", kind: "county", zipMatchName: "Fresno" },
  { client: "fulton", stateCode: "GA", displayName: "Fulton County", kind: "county", zipMatchName: "Fulton" },
  { client: "kingcounty", stateCode: "WA", displayName: "King County", kind: "county", zipMatchName: "King" },
  { client: "lacounty", stateCode: "CA", displayName: "Los Angeles County", kind: "county", zipMatchName: "Los Angeles" },
  { client: "maricopa", stateCode: "AZ", displayName: "Maricopa County", kind: "county", zipMatchName: "Maricopa" },
  { client: "mecklenburg", stateCode: "NC", displayName: "Mecklenburg County", kind: "county", zipMatchName: "Mecklenburg" },
  { client: "milwaukeecounty", stateCode: "WI", displayName: "Milwaukee County", kind: "county", zipMatchName: "Milwaukee" },
  { client: "pima", stateCode: "AZ", displayName: "Pima County", kind: "county", zipMatchName: "Pima" },
  { client: "princegeorgescountymd", stateCode: "MD", displayName: "Prince George's County", kind: "county", zipMatchName: "Prince George" },
  { client: "sanmateocounty", stateCode: "CA", displayName: "San Mateo County", kind: "county", zipMatchName: "San Mateo" },
  { client: "snohomish", stateCode: "WA", displayName: "Snohomish County", kind: "county", zipMatchName: "Snohomish" },
  { client: "wake", stateCode: "NC", displayName: "Wake County", kind: "county", zipMatchName: "Wake" },

  // Additional verified 2026 cities (Batch 1 expansion)
  { client: "bellevue", stateCode: "WA", displayName: "City of Bellevue", kind: "city", zipMatchName: "Bellevue" },
  { client: "clearwater", stateCode: "FL", displayName: "City of Clearwater", kind: "city", zipMatchName: "Clearwater" },
  { client: "costamesa", stateCode: "CA", displayName: "City of Costa Mesa", kind: "city", zipMatchName: "Costa Mesa" },
  { client: "fontana", stateCode: "CA", displayName: "City of Fontana", kind: "city", zipMatchName: "Fontana" },
  { client: "fortlauderdale", stateCode: "FL", displayName: "City of Fort Lauderdale", kind: "city", zipMatchName: "Fort Lauderdale" },
  { client: "fullerton", stateCode: "CA", displayName: "City of Fullerton", kind: "city", zipMatchName: "Fullerton" },
  { client: "hayward", stateCode: "CA", displayName: "City of Hayward", kind: "city", zipMatchName: "Hayward" },
  { client: "hollywoodfl", stateCode: "FL", displayName: "City of Hollywood", kind: "city", zipMatchName: "Hollywood" },
  { client: "kansascity", stateCode: "MO", displayName: "City of Kansas City", kind: "city", zipMatchName: "Kansas City" },
  { client: "mckinney", stateCode: "TX", displayName: "City of McKinney", kind: "city", zipMatchName: "McKinney" },
  { client: "naperville", stateCode: "IL", displayName: "City of Naperville", kind: "city", zipMatchName: "Naperville" },
  { client: "pomona", stateCode: "CA", displayName: "City of Pomona", kind: "city", zipMatchName: "Pomona" },
  { client: "redmond", stateCode: "WA", displayName: "City of Redmond", kind: "city", zipMatchName: "Redmond" },
  { client: "sanbernardino", stateCode: "CA", displayName: "City of San Bernardino", kind: "city", zipMatchName: "San Bernardino" },
  { client: "santabarbara", stateCode: "CA", displayName: "City of Santa Barbara", kind: "city", zipMatchName: "Santa Barbara" },
  { client: "santaclara", stateCode: "CA", displayName: "City of Santa Clara", kind: "city", zipMatchName: "Santa Clara" },
];

interface LegistarBody {
  BodyId: number;
  BodyName?: string;
  BodyTypeName?: string;
  BodyActiveFlag?: number;
}

interface LegistarOfficeRecord {
  OfficeRecordId: number;
  OfficeRecordPersonId?: number;
  OfficeRecordFullName?: string;
  OfficeRecordFirstName?: string;
  OfficeRecordLastName?: string;
  OfficeRecordEmail?: string;
  OfficeRecordTitle?: string;
  OfficeRecordStartDate?: string | null;
  OfficeRecordEndDate?: string | null;
  OfficeRecordBodyId?: number;
  OfficeRecordBodyName?: string;
}

interface LegistarMatter {
  MatterId: number;
  MatterFile?: string;
  MatterName?: string;
  MatterTitle?: string;
  MatterTypeName?: string;
  MatterStatusName?: string;
  MatterIntroDate?: string | null;
  MatterPassedDate?: string | null;
  MatterEnactmentDate?: string | null;
  MatterLastModifiedUtc?: string | null;
}

const SKIP_TITLE_RE =
  /\b(mayor|clerk|secretary|attorney|auditor|assessor|treasurer|sheriff|staff|analyst|assistant|liaison|manager|director|comptroller|controller|judge|ex officio)\b/i;

const LEGISLATIVE_MATTER_RE =
  /\b(ordinance|resolution|local law|bill|charter amendment|motion|order|act)\b/i;

const SKIP_MATTER_RE =
  /\b(claim|appointment|reappointment|nomination|communication|report|presentation|minutes|agenda|hearing|petition|proclamation|commendation|congratulat|memorial|condolence|street name|tag|refund|easement)\b/i;

async function fetchJson<T>(url: string, timeoutMs = 15000): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "CivicLookupPortal/0.1 (nonpartisan civic lookup)",
        Accept: "application/json",
      },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function normalizeDate(raw?: string | null): string | null {
  if (!raw) return null;
  const m = raw.match(/^(\d{4}-\d{2}-\d{2})/);
  if (!m) return null;
  // Filter sentinel dates like 1900-01-01 or 2999-12-31
  if (m[1] < "1970-01-01" || m[1] > "2040-12-31") return null;
  return m[1];
}

function pickPrimaryLegislativeBody(
  bodies: LegistarBody[],
  cfg: LegistarClientConfig
): LegistarBody | null {
  const active = bodies.filter((b) => (b.BodyActiveFlag ?? 1) === 1 && b.BodyName);
  if (cfg.bodyNameRegex) {
    const custom = active.find((b) => cfg.bodyNameRegex!.test(b.BodyName!));
    if (custom) return custom;
  }

  const scored = active
    .map((b) => {
      const name = b.BodyName!.trim();
      const lower = name.toLowerCase();
      const typeLower = (b.BodyTypeName ?? "").toLowerCase();
      if (
        /committee|subcommittee|task force|briefing|quorum|advisory|hearing|review|planning|zoning|ethics|pension|budget|finance|audit/i.test(
          lower
        ) &&
        !/board of commissioners|board of supervisors|common council|city council|metro council/i.test(
          lower
        )
      ) {
        return { b, score: -10 };
      }

      let score = 0;
      if (cfg.kind === "city") {
        if (/^(city council|common council|metro(?:politan)? council|urban county council|municipal council|council)$/i.test(name)) {
          score += 100;
        } else if (/city council|common council|metro council|board of aldermen/i.test(lower)) {
          score += 75;
        } else if (/^city council$/i.test(typeLower)) {
          score += 65;
        }
      } else {
        if (/^(county board of commissioners|board of county commissioners|county council|board of commissioners|board of supervisors|county board of supervisors|county board)$/i.test(name)) {
          score += 100;
        } else if (/board of (county )?commissioners|county council|board of supervisors|county board/i.test(lower)) {
          score += 75;
        } else if (/board of commissioners|county council/i.test(typeLower)) {
          score += 65;
        }
      }
      if (/meeting|public|regular|special|notice|work session/i.test(lower)) {
        score -= 30;
      }
      return { b, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.b.BodyName!.length - b.b.BodyName!.length);

  return scored[0]?.b ?? null;
}

function classifyLocalStage(statusRaw?: string | null, enactmentDate?: string | null): string {
  const status = (statusRaw ?? "").trim();
  const lower = status.toLowerCase();
  if (enactmentDate || /enacted|adopted|approved|signed|chaptered|ordinance passed|final passage/i.test(lower)) {
    return "Enacted / Adopted";
  }
  if (/passed/i.test(lower)) return "Passed Council";
  if (/vetoed|failed|defeated|withdrawn|denied|tabled/i.test(lower)) return "Failed / Withdrawn";
  if (/committee|referred/i.test(lower)) return "In Committee";
  if (/agenda|reading|hearing|pending|calendar|ready/i.test(lower)) return "Floor Calendar";
  return status && status.length <= 28 ? status : "Proposed / Active";
}

function normalizePersonName(rec: LegistarOfficeRecord): string {
  const full = (rec.OfficeRecordFullName ?? "").trim();
  if (full) return full.replace(/\s+/g, " ");
  return `${rec.OfficeRecordFirstName ?? ""} ${rec.OfficeRecordLastName ?? ""}`
    .replace(/\s+/g, " ")
    .trim();
}

function cleanRoleTitle(rawTitle: string | undefined, cfg: LegistarClientConfig, bodyName: string): string {
  const t = (rawTitle ?? "").trim();
  if (t && !/^(member|voting member|council member|councilmember|default)$/i.test(t)) {
    return t.length > 60 ? t.slice(0, 60) : t;
  }
  if (cfg.kind === "county") {
    if (/supervisor/i.test(bodyName)) return "County Supervisor";
    if (/commissioner/i.test(bodyName)) return "County Commissioner";
    return "County Councilmember";
  }
  if (/alder/i.test(bodyName)) return "Alderperson";
  return "City Councilmember";
}

async function lookupReusableZips(
  client: Client,
  cfg: LegistarClientConfig
): Promise<string[]> {
  const categories =
    cfg.kind === "city"
      ? ["mayor", "police_chief"]
      : ["county_executive", "county_sheriff", "district_attorney"];

  // Match strictly inside the same state by name substring
  const cleanMatch = cfg.zipMatchName.replace(/[%_]/g, "");
  const res = await client.query<{ zip5: string }>(
    `SELECT DISTINCT zjm.zip5
     FROM jurisdictions j
     JOIN zip_jurisdiction_map zjm ON zjm.jurisdiction_id = j.id
     WHERE TRIM(j.state_code) = $1
       AND j.category = ANY($2::text[])
       AND j.name ILIKE $3
     ORDER BY zjm.zip5`,
    [cfg.stateCode, categories, `%${cleanMatch}%`]
  );
  const found = res.rows.map((r) => r.zip5.trim()).filter(Boolean);
  if (found.length > 0) return found;
  if (cfg.fallbackZips && cfg.fallbackZips.length > 0) return cfg.fallbackZips;

  // Fallback for cities: query Zippopotam.us by state + city name
  if (cfg.kind === "city") {
    try {
      const citySlug = encodeURIComponent(cfg.zipMatchName.toLowerCase());
      const stSlug = cfg.stateCode.toLowerCase();
      const resp = await fetchJson<{ places?: Array<{ "post code"?: string }> }>(
        `https://api.zippopotam.us/us/${stSlug}/${citySlug}`,
        8000
      );
      const set = new Set<string>();
      for (const p of resp?.places ?? []) {
        const z = (p["post code"] ?? "").trim();
        if (/^\d{5}$/.test(z)) set.add(z);
      }
      if (set.size > 0) return Array.from(set).sort();
    } catch {}
  }
  return [];
}

async function upsertJurisdiction(
  client: Client,
  cfg: LegistarClientConfig,
  category: "city_council" | "county_commission",
  name: string,
  zips: string[]
): Promise<number> {
  const existing = await client.query<{ id: number }>(
    `SELECT id FROM jurisdictions
     WHERE level = 'municipal' AND category = $1 AND TRIM(state_code) = $2 AND name = $3
     LIMIT 1`,
    [category, cfg.stateCode, name]
  );

  let jurisdictionId: number;
  if (existing.rows.length > 0) {
    jurisdictionId = Number(existing.rows[0].id);
  } else {
    const ins = await client.query<{ id: number }>(
      `INSERT INTO jurisdictions (level, category, state_code, name, external_ocd_id)
       VALUES ('municipal', $1, $2, $3, $4)
       RETURNING id`,
      [category, cfg.stateCode, name, `legistar:${cfg.client}`]
    );
    jurisdictionId = Number(ins.rows[0].id);
  }

  for (const zip of zips) {
    const exists = await client.query(
      `SELECT 1 FROM zip_jurisdiction_map WHERE jurisdiction_id = $1 AND zip5 = $2 LIMIT 1`,
      [jurisdictionId, zip]
    );
    if (exists.rows.length === 0) {
      await client.query(
        `INSERT INTO zip_jurisdiction_map (zip5, jurisdiction_id, is_ambiguous)
         VALUES ($1, $2, FALSE)`,
        [zip, jurisdictionId]
      );
    }
  }
  return jurisdictionId;
}

export async function ingestLegistarJurisdictions(
  client: Client,
  filterClients?: Set<string> | null
): Promise<void> {
  const targets = filterClients
    ? LEGISTAR_CLIENTS.filter((c) => filterClients.has(c.client))
    : LEGISTAR_CLIENTS;

  const today = new Date().toISOString().slice(0, 10);
  let totalOfficials = 0;
  let totalBills = 0;
  let succeededClients = 0;

  for (const cfg of targets) {
    const base = `https://webapi.legistar.com/v1/${cfg.client}`;
    const portalUrl = `https://${cfg.client}.legistar.com`;
    const chamberKey = `legistar:${cfg.client}`;
    const category = cfg.kind === "county" ? "county_commission" : "city_council";

    const [bodies, zips] = await Promise.all([
      fetchJson<LegistarBody[]>(`${base}/Bodies?$filter=BodyActiveFlag%20eq%201`),
      lookupReusableZips(client, cfg),
    ]);

    if (!bodies || bodies.length === 0) {
      console.warn(`[${cfg.client}] No active bodies returned; skipping.`);
      continue;
    }

    const primaryBody = pickPrimaryLegislativeBody(bodies, cfg);
    if (!primaryBody) {
      console.warn(`[${cfg.client}] Could not identify primary council/board body; skipping.`);
      continue;
    }

    // Check watermark for incremental Matter pulls (only fetch items modified since last sync)
    const wmRes = await client.query<{ max_sync: string | null }>(
      `SELECT TO_CHAR(MAX(last_synced_at) AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS') AS max_sync
       FROM active_bills
       WHERE level = 'municipal' AND chamber = $1`,
      [chamberKey]
    );
    const watermark = wmRes.rows[0]?.max_sync ?? null;
    const mattersUrl = watermark
      ? `${base}/Matters?$top=60&$filter=MatterLastModifiedUtc%20gt%20datetime'${watermark}'&$orderby=MatterLastModifiedUtc%20desc`
      : `${base}/Matters?$top=60&$orderby=MatterLastModifiedUtc%20desc`;

    const [officeRecords, matters] = await Promise.all([
      fetchJson<LegistarOfficeRecord[]>(
        `${base}/Bodies/${primaryBody.BodyId}/OfficeRecords`
      ),
      fetchJson<LegistarMatter[]>(mattersUrl),
    ]);

    if (!officeRecords) {
      console.warn(`[${cfg.client}] Failed to load OfficeRecords for body ${primaryBody.BodyName}; skipping.`);
      continue;
    }

    // Keep currently serving councilmembers/commissioners, deduplicated by person
    const byPerson = new Map<string, LegistarOfficeRecord>();
    for (const rec of officeRecords) {
      const name = normalizePersonName(rec);
      if (!name || name.length < 3 || /\b(vacant|tbd|seat)\b/i.test(name)) continue;
      if (rec.OfficeRecordTitle && SKIP_TITLE_RE.test(rec.OfficeRecordTitle)) continue;

      const startDate = normalizeDate(rec.OfficeRecordStartDate);
      const endDate = normalizeDate(rec.OfficeRecordEndDate);
      if (startDate && startDate > today) continue;
      if (endDate && endDate < today) continue;

      const key = rec.OfficeRecordPersonId
        ? `pid:${rec.OfficeRecordPersonId}`
        : `name:${name.toLowerCase()}`;
      const existing = byPerson.get(key);
      if (!existing) {
        byPerson.set(key, rec);
      } else {
        const prevStart = normalizeDate(existing.OfficeRecordStartDate) ?? "";
        if ((startDate ?? "") > prevStart) {
          byPerson.set(key, rec);
        }
      }
    }

    const activeMembers = Array.from(byPerson.values());
    if (activeMembers.length === 0) {
      console.warn(`[${cfg.client}] No active members found for ${primaryBody.BodyName}; skipping.`);
      continue;
    }

    if (zips.length === 0) {
      console.warn(`[${cfg.client}] 0 reusable ZIPs found for ${cfg.displayName} (${cfg.stateCode}) — still ingesting.`);
    }

    const jurisdictionName = `${cfg.displayName} ${primaryBody.BodyName?.trim() || (cfg.kind === "county" ? "Board" : "City Council")}`;
    const jurisdictionId = await upsertJurisdiction(
      client,
      cfg,
      category,
      jurisdictionName,
      zips
    );

    // Upsert officials
    let clientOfficials = 0;
    for (const rec of activeMembers) {
      const fullName = normalizePersonName(rec);
      const roleTitle = cleanRoleTitle(rec.OfficeRecordTitle, cfg, primaryBody.BodyName ?? "");
      const termStart = normalizeDate(rec.OfficeRecordStartDate);
      const termEnd = normalizeDate(rec.OfficeRecordEndDate);
      const email = rec.OfficeRecordEmail?.includes("@")
        ? rec.OfficeRecordEmail.trim()
        : null;
      const extIds = JSON.stringify({
        legistar_client: cfg.client,
        legistar_person_id: rec.OfficeRecordPersonId ?? null,
      });
      const note = `Local legislative member of ${jurisdictionName} (source: official Legistar public legislative portal).`;

      const existingOff = await client.query<{ id: number }>(
        `SELECT id FROM officials
         WHERE jurisdiction_id = $1 AND LOWER(full_name) = LOWER($2)
         LIMIT 1`,
        [jurisdictionId, fullName]
      );

      if (existingOff.rows.length > 0) {
        await client.query(
          `UPDATE officials
           SET role_title = $2,
               term_start = COALESCE($3, term_start),
               term_end = COALESCE($4, term_end),
               email_or_form = COALESCE($5, email_or_form),
               website_url = COALESCE(website_url, $6),
               external_ids = COALESCE(external_ids, '{}'::jsonb) || $7::jsonb,
               governance_note = COALESCE(governance_note, $8),
               last_synced_at = NOW()
           WHERE id = $1
             AND (role_title, term_start, term_end, email_or_form, website_url)
                 IS DISTINCT FROM
                 ($2, COALESCE($3, term_start), COALESCE($4, term_end), COALESCE($5, email_or_form), COALESCE(website_url, $6))`,
          [
            existingOff.rows[0].id,
            roleTitle,
            termStart,
            termEnd,
            email,
            `${portalUrl}/DepartmentDetail.aspx`,
            extIds,
            note,
          ]
        );
      } else {
        await client.query(
          `INSERT INTO officials (
             jurisdiction_id, full_name, role_title, party, term_start, term_end,
             email_or_form, website_url, external_ids, selection_method, governance_note, last_synced_at
           )
           VALUES ($1, $2, $3, 'Nonpartisan', $4, $5, $6, $7, $8::jsonb, 'elected', $9, NOW())`,
          [
            jurisdictionId,
            fullName,
            roleTitle,
            termStart,
            termEnd,
            email,
            `${portalUrl}/DepartmentDetail.aspx`,
            extIds,
            note,
          ]
        );
      }
      clientOfficials++;
    }

    // Upsert recent local ordinances & resolutions into active_bills
    let clientBills = 0;
    if (matters && matters.length > 0) {
      const seenBillNumbers = new Set<string>();
      for (const m of matters) {
        if (clientBills >= 15) break;
        const typeName = (m.MatterTypeName ?? "").trim();
        const title = (m.MatterTitle ?? "").replace(/\s+/g, " ").trim();
        const billNumber = (m.MatterFile ?? m.MatterName ?? "").replace(/\s+/g, " ").trim();
        if (!billNumber || !title || title.length < 10) continue;
        if (SKIP_MATTER_RE.test(typeName) || SKIP_MATTER_RE.test(title.slice(0, 60))) continue;
        if (!LEGISLATIVE_MATTER_RE.test(typeName) && !LEGISLATIVE_MATTER_RE.test(title.slice(0, 40))) continue;
        if (seenBillNumbers.has(billNumber)) continue;
        seenBillNumbers.add(billNumber);

        const enactDate = normalizeDate(m.MatterEnactmentDate);
        const passedDate = normalizeDate(m.MatterPassedDate);
        const introDate = normalizeDate(m.MatterIntroDate);
        const modDate = normalizeDate(m.MatterLastModifiedUtc);
        const latestActionDate = enactDate ?? passedDate ?? introDate ?? modDate ?? today;
        const stage = classifyLocalStage(m.MatterStatusName, enactDate);
        if (stage === "Failed / Withdrawn") continue;

        const sessionYear = `${cfg.client} ${latestActionDate.slice(0, 4)}`;
        const sourceUrl = `${portalUrl}/LegislationDetail.aspx?ID=${m.MatterId}`;
        const latestAction = (m.MatterStatusName ?? typeName).trim() || null;

        await client.query(
          `INSERT INTO active_bills (
             level, state_code, chamber, session, bill_number, title,
             stage, latest_action, latest_action_date, sponsor_name, source_url, last_synced_at
           )
           VALUES ('municipal', $1, $2, $3, $4, $5, $6, $7, $8, NULL, $9, NOW())
           ON CONFLICT (level, state_code, session, bill_number)
           DO UPDATE SET
             chamber = EXCLUDED.chamber,
             title = EXCLUDED.title,
             stage = EXCLUDED.stage,
             latest_action = EXCLUDED.latest_action,
             latest_action_date = EXCLUDED.latest_action_date,
             source_url = EXCLUDED.source_url,
             last_synced_at = NOW()
           WHERE (active_bills.chamber, active_bills.title, active_bills.stage, active_bills.latest_action, active_bills.latest_action_date, active_bills.source_url)
                 IS DISTINCT FROM
                 (EXCLUDED.chamber, EXCLUDED.title, EXCLUDED.stage, EXCLUDED.latest_action, EXCLUDED.latest_action_date, EXCLUDED.source_url)`,
          [
            cfg.stateCode,
            chamberKey,
            sessionYear,
            billNumber.slice(0, 40),
            title.length > 260 ? `${title.slice(0, 257)}...` : title,
            stage,
            latestAction ? (latestAction.length > 240 ? `${latestAction.slice(0, 237)}...` : latestAction) : null,
            latestActionDate,
            sourceUrl,
          ]
        );
        clientBills++;
      }
    }

    succeededClients++;
    totalOfficials += clientOfficials;
    totalBills += clientBills;
    console.log(
      `[${cfg.client}] ${jurisdictionName} (${cfg.stateCode}): ${clientOfficials} members, ${clientBills} local items, ${zips.length} ZIPs`
    );
  }

  console.log(
    `Legistar ingest complete: ${succeededClients}/${targets.length} jurisdictions, ${totalOfficials} local councilmembers/commissioners, ${totalBills} local ordinances/resolutions.`
  );
}
