import { getDbMode, query } from "./db";

/**
 * Transient In-Memory Address Resolver (Dry-Run + Nationwide U.S. Census Geocoder)
 *
 * PRIVACY GUARANTEE:
 * - Resolves a user-entered street address string into public `jurisdiction_id` integers purely in memory.
 * - Never writes the street address to any database, file, log, cookie, or response payload.
 * - When enabled for nationwide pre-alpha, queries the public U.S. Census Geocoder server-side
 *   without forwarding visitor IPs, cookies, or browser headers, then immediately discards the address.
 */

export interface TransientAddressMatch {
  jurisdictionIds: number[];
  areaSummary: string;
}

interface AddressRule {
  id: string;
  zip5: string;
  areaSummary: string;
  jurisdictionIds: number[];
  streetOrPlaceKeywords: string[];
}

const DRY_RUN_ADDRESS_RULES: AddressRule[] = [
  {
    id: "or-97035-lake-oswego",
    zip5: "97035",
    areaSummary: "Lake Oswego, OR (ZIP 97035)",
    jurisdictionIds: [1, 3, 5, 8, 9, 13],
    streetOrPlaceKeywords: [
      "lake oswego",
      "oswego",
      "kruse",
      "mountain park",
      "lake grove",
      "boones ferry",
      "a ave",
      "state st",
      "country club",
      "carman",
      "monroe pkwy",
      "mercantile",
    ],
  },
  {
    id: "or-97035-sw-portland",
    zip5: "97035",
    areaSummary: "Southwest Portland border, OR (ZIP 97035)",
    jurisdictionIds: [1, 2, 5, 8, 9, 12],
    streetOrPlaceKeywords: [
      "terwilliger",
      "tryon creek",
      "tryon",
      "portland",
      "sw macadam",
      "burlingame",
      "barbur",
      "palatine",
      "lewis & clark",
    ],
  },
  {
    id: "or-97035-tigard",
    zip5: "97035",
    areaSummary: "Tigard border, OR (ZIP 97035)",
    jurisdictionIds: [1, 4, 5, 10, 11, 14],
    streetOrPlaceKeywords: [
      "tigard",
      "bonita",
      "bridgeport",
      "hall blvd",
      "72nd",
      "bangy",
      "sequoia",
      "durham",
    ],
  },
  {
    id: "or-97209-portland",
    zip5: "97209",
    areaSummary: "Portland, OR (ZIP 97209)",
    jurisdictionIds: [1, 2, 5, 6, 7, 12],
    streetOrPlaceKeywords: [
      "97209",
      "flanders",
      "glisan",
      "lovejoy",
      "kearney",
      "pearl",
      "slabtown",
      "nw 10th",
      "nw 11th",
      "nw 13th",
      "naito",
    ],
  },
  {
    id: "il-60602-chicago",
    zip5: "60602",
    areaSummary: "Chicago, IL (ZIP 60602)",
    jurisdictionIds: [15, 16, 17, 18, 19, 20],
    streetOrPlaceKeywords: [
      "60602",
      "chicago",
      "lasalle",
      "la salle",
      "randolph",
      "washington st",
      "dearborn",
      "clark st",
      "state st",
      "michigan ave",
      "loop",
    ],
  },
];

export function extractZip5(input: string): string | null {
  const match = input.match(/\b(\d{5})(?:-\d{4})?\b/);
  return match ? match[1] : null;
}

export function isPureZipInput(input: string): boolean {
  return /^\s*\d{5}(?:-\d{4})?\s*$/.test(input);
}

export function isCensusGeocoderEnabled(): boolean {
  if (process.env.ENABLE_CENSUS_GEOCODER === "true") return true;
  if (process.env.ENABLE_CENSUS_GEOCODER === "false") return false;
  // Auto-enable when connected to a real PostgreSQL instance for nationwide pre-alpha
  return getDbMode() === "postgres";
}

export function slugifyOcdSegment(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\b(city|town|village|borough|municipality|cdp)\b$/i, "")
    .trim()
    .replace(/['’.]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function normalizeDistrictCode(raw: string): string {
  const trimmed = raw.trim();
  if (/^\d+$/.test(trimmed)) {
    const num = Number.parseInt(trimmed, 10);
    if (num === 0 || num === 98) return "at-large";
    return String(num);
  }
  return slugifyOcdSegment(trimmed);
}

export interface CensusGeographiesPayload {
  States?: Array<{ STUSAB?: string; NAME?: string }>;
  Counties?: Array<{ GEOID?: string; NAME?: string; BASENAME?: string }>;
  "Incorporated Places"?: Array<{ NAME?: string; BASENAME?: string }>;
  [key: string]: Array<Record<string, string | undefined>> | undefined;
}

export function extractOcdIdsFromCensusGeographies(
  geographies: CensusGeographiesPayload
): { ocdIds: string[]; stateAbbr: string | null; placeName: string | null } {
  const stateObj = geographies.States?.[0];
  const stateAbbr = stateObj?.STUSAB?.trim().toUpperCase() ?? null;
  if (!stateAbbr) {
    return { ocdIds: [], stateAbbr: null, placeName: null };
  }

  const stLower = stateAbbr.toLowerCase();
  const statePrefix =
    stLower === "dc"
      ? "ocd-division/country:us/district:dc"
      : `ocd-division/country:us/state:${stLower}`;

  const ocdIds = new Set<string>(["ocd-division/country:us", statePrefix]);

  // Congressional Districts (matches "119th Congressional Districts", "118th...", etc.)
  const cdKey = Object.keys(geographies).find((k) =>
    /congressional districts/i.test(k)
  );
  const cdObj = cdKey ? geographies[cdKey]?.[0] : undefined;
  if (cdObj) {
    const rawCd =
      cdObj.CD119 ?? cdObj.CD118 ?? cdObj.CD117 ?? cdObj.BASENAME ?? "";
    if (rawCd) {
      const code = normalizeDistrictCode(rawCd);
      ocdIds.add(`${statePrefix}/cd:${code}`);
    }
  }

  // State Legislative Upper (Senate)
  const slduKey = Object.keys(geographies).find((k) =>
    /state legislative districts.*upper/i.test(k)
  );
  const slduObj = slduKey ? geographies[slduKey]?.[0] : undefined;
  if (slduObj) {
    const rawUpper = slduObj.SLDU ?? slduObj.BASENAME ?? "";
    if (rawUpper && rawUpper !== "ZZZ") {
      ocdIds.add(`${statePrefix}/sldu:${normalizeDistrictCode(rawUpper)}`);
    }
  }

  // State Legislative Lower (House / Assembly)
  const sldlKey = Object.keys(geographies).find((k) =>
    /state legislative districts.*lower/i.test(k)
  );
  const sldlObj = sldlKey ? geographies[sldlKey]?.[0] : undefined;
  if (sldlObj) {
    const rawLower = sldlObj.SLDL ?? sldlObj.BASENAME ?? "";
    if (rawLower && rawLower !== "ZZZ") {
      ocdIds.add(`${statePrefix}/sldl:${normalizeDistrictCode(rawLower)}`);
    }
  }

  // County (County Executive, Sheriff, District Attorney) via 5-digit Census County FIPS
  const countyObj = geographies.Counties?.[0];
  if (countyObj?.GEOID && /^\d{5}$/.test(countyObj.GEOID.trim())) {
    ocdIds.add(`county-fips:${countyObj.GEOID.trim()}`);
  }

  // Incorporated Places (Municipal Mayor)
  const placeObj = geographies["Incorporated Places"]?.[0];
  let placeName: string | null = null;
  if (placeObj) {
    const rawPlace = placeObj.BASENAME ?? placeObj.NAME ?? "";
    const slug = slugifyOcdSegment(rawPlace);
    if (slug) {
      placeName = placeObj.BASENAME ?? rawPlace;
      ocdIds.add(`${statePrefix}/place:${slug}`);
    }
  }

  return {
    ocdIds: Array.from(ocdIds),
    stateAbbr,
    placeName,
  };
}

/**
 * Local deterministic dry-run matcher (used when PGlite dry-run mode is active).
 */
export function resolveDryRunAddressInMemory(
  rawAddress: string,
  scopedZip?: string
): TransientAddressMatch | null {
  const normalized = rawAddress.trim().toLowerCase();
  if (!normalized) return null;

  const detectedZip = extractZip5(normalized) ?? scopedZip ?? null;

  if (detectedZip) {
    const zipRules = DRY_RUN_ADDRESS_RULES.filter((r) => r.zip5 === detectedZip);
    for (const rule of zipRules) {
      if (rule.streetOrPlaceKeywords.some((kw) => normalized.includes(kw))) {
        return {
          jurisdictionIds: [...rule.jurisdictionIds],
          areaSummary: rule.areaSummary,
        };
      }
    }

    if (zipRules.length === 1) {
      return {
        jurisdictionIds: [...zipRules[0].jurisdictionIds],
        areaSummary: zipRules[0].areaSummary,
      };
    }

    if (detectedZip === "97035" && /\d+\s+[a-z]/.test(normalized)) {
      if (/\bsw\b|\bnw\b/.test(normalized)) {
        return {
          jurisdictionIds: [1, 2, 5, 8, 9, 12],
          areaSummary: "Southwest Portland border, OR (ZIP 97035)",
        };
      }
      return {
        jurisdictionIds: [1, 3, 5, 8, 9, 13],
        areaSummary: "Lake Oswego, OR (ZIP 97035)",
      };
    }
  }

  for (const rule of DRY_RUN_ADDRESS_RULES) {
    if (rule.streetOrPlaceKeywords.some((kw) => normalized.includes(kw))) {
      return {
        jurisdictionIds: [...rule.jurisdictionIds],
        areaSummary: rule.areaSummary,
      };
    }
  }

  return null;
}

/**
 * Resolves a nationwide street address transiently via the U.S. Census Geocoder API,
 * mapping only public OCD IDs to PostgreSQL `jurisdiction_id` integers and discarding the address.
 */
async function resolveViaCensusGeocoder(
  rawAddress: string,
  scopedZip?: string
): Promise<TransientAddressMatch | null> {
  const queryAddress =
    scopedZip && !extractZip5(rawAddress)
      ? `${rawAddress.trim()}, ${scopedZip}`
      : rawAddress.trim();

  const url = new URL(
    "https://geocoding.geo.census.gov/geocoder/geographies/onelineaddress"
  );
  url.searchParams.set("address", queryAddress);
  url.searchParams.set("benchmark", "Public_AR_Current");
  url.searchParams.set("vintage", "Current_Current");
  url.searchParams.set("format", "json");

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6500);

  try {
    const res = await fetch(url.toString(), {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: controller.signal,
    });
    if (!res.ok) return null;

    const json = (await res.json()) as {
      result?: {
        addressMatches?: Array<{
          geographies?: CensusGeographiesPayload;
        }>;
      };
    };

    const geographies = json.result?.addressMatches?.[0]?.geographies;
    if (!geographies) return null;

    const { ocdIds, stateAbbr, placeName } =
      extractOcdIdsFromCensusGeographies(geographies);
    if (ocdIds.length === 0) return null;

    const rows = await query<{
      id: number;
      level: string;
      name: string;
      state_code: string;
    }>(
      `SELECT id, level, name, TRIM(state_code) AS state_code
       FROM jurisdictions
       WHERE external_ocd_id = ANY($1::text[])
       ORDER BY id`,
      [ocdIds]
    );

    if (rows.length === 0) return null;

    const jurisdictionIds = Array.from(
      new Set(rows.map((r) => Number(r.id)))
    ).sort((a, b) => a - b);

    const detectedZip = extractZip5(rawAddress) ?? scopedZip;
    const areaSummary =
      placeName && stateAbbr
        ? detectedZip
          ? `${placeName}, ${stateAbbr} (ZIP ${detectedZip})`
          : `${placeName}, ${stateAbbr}`
        : stateAbbr
          ? detectedZip
            ? `${stateAbbr} (ZIP ${detectedZip})`
            : `Matched Districts (${stateAbbr})`
          : "Matched Public Districts";

    return { jurisdictionIds, areaSummary };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function resolveTransientAddressInMemory(
  rawAddress: string,
  scopedZip?: string
): Promise<TransientAddressMatch | null> {
  if (getDbMode() === "pglite-dry-run") {
    return resolveDryRunAddressInMemory(rawAddress, scopedZip);
  }

  if (isCensusGeocoderEnabled()) {
    return await resolveViaCensusGeocoder(rawAddress, scopedZip);
  }

  return null;
}
