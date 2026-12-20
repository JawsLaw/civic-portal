import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";
import { recordDailyTrafficMetric } from "@/lib/traffic-stats";

export const dynamic = "force-dynamic";

const VALID_STATE_CODES = new Set([
  "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "DC", "FL",
  "GA", "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME",
  "MD", "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH",
  "NJ", "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI",
  "SC", "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY",
]);

const STATE_TO_CIRCUIT_OCD: Record<string, string> = {
  ME: "ocd-division/country:us/circuit:1st",
  MA: "ocd-division/country:us/circuit:1st",
  NH: "ocd-division/country:us/circuit:1st",
  RI: "ocd-division/country:us/circuit:1st",
  CT: "ocd-division/country:us/circuit:2nd",
  NY: "ocd-division/country:us/circuit:2nd",
  VT: "ocd-division/country:us/circuit:2nd",
  DE: "ocd-division/country:us/circuit:3rd",
  NJ: "ocd-division/country:us/circuit:3rd",
  PA: "ocd-division/country:us/circuit:3rd",
  MD: "ocd-division/country:us/circuit:4th",
  NC: "ocd-division/country:us/circuit:4th",
  SC: "ocd-division/country:us/circuit:4th",
  VA: "ocd-division/country:us/circuit:4th",
  WV: "ocd-division/country:us/circuit:4th",
  LA: "ocd-division/country:us/circuit:5th",
  MS: "ocd-division/country:us/circuit:5th",
  TX: "ocd-division/country:us/circuit:5th",
  KY: "ocd-division/country:us/circuit:6th",
  MI: "ocd-division/country:us/circuit:6th",
  OH: "ocd-division/country:us/circuit:6th",
  TN: "ocd-division/country:us/circuit:6th",
  IL: "ocd-division/country:us/circuit:7th",
  IN: "ocd-division/country:us/circuit:7th",
  WI: "ocd-division/country:us/circuit:7th",
  AR: "ocd-division/country:us/circuit:8th",
  IA: "ocd-division/country:us/circuit:8th",
  MN: "ocd-division/country:us/circuit:8th",
  MO: "ocd-division/country:us/circuit:8th",
  NE: "ocd-division/country:us/circuit:8th",
  ND: "ocd-division/country:us/circuit:8th",
  SD: "ocd-division/country:us/circuit:8th",
  AK: "ocd-division/country:us/circuit:9th",
  AZ: "ocd-division/country:us/circuit:9th",
  CA: "ocd-division/country:us/circuit:9th",
  HI: "ocd-division/country:us/circuit:9th",
  ID: "ocd-division/country:us/circuit:9th",
  MT: "ocd-division/country:us/circuit:9th",
  NV: "ocd-division/country:us/circuit:9th",
  OR: "ocd-division/country:us/circuit:9th",
  WA: "ocd-division/country:us/circuit:9th",
  CO: "ocd-division/country:us/circuit:10th",
  KS: "ocd-division/country:us/circuit:10th",
  NM: "ocd-division/country:us/circuit:10th",
  OK: "ocd-division/country:us/circuit:10th",
  UT: "ocd-division/country:us/circuit:10th",
  WY: "ocd-division/country:us/circuit:10th",
  AL: "ocd-division/country:us/circuit:11th",
  FL: "ocd-division/country:us/circuit:11th",
  GA: "ocd-division/country:us/circuit:11th",
  DC: "ocd-division/country:us/circuit:dc",
};

const STATEWIDE_CATEGORIES = new Set([
  "us_president",
  "us_vice_president",
  "us_supreme_court",
  "us_circuit_court",
  "us_senate",
  "governor",
  "lieutenant_governor",
  "attorney_general",
  "secretary_of_state",
  "state_treasurer",
  "state_auditor",
  "state_supreme_court",
]);

const COUNTY_CATEGORIES = new Set([
  "county_executive",
  "county_commission",
  "county_sheriff",
  "district_attorney",
]);

function cleanCountyLabel(rawName: string): string {
  return rawName
    .replace(/\s*[—–-]\s*(?:County Executive|Board Chair|Sheriff|District Attorney|State's Attorney|County Prosecutor|Prosecutor).*$/i, "")
    .replace(/\s+(?:Board of (?:County )?Commissioners|County Board of (?:Commissioners|Supervisors)|Board of Supervisors|County Council|County Board).*$/i, "")
    .replace(/,\s*[A-Z]{2}$/i, "")
    .trim();
}

export interface BrowseMapCounty {
  name: string;
  jurisdictionIds: number[];
  officeCount: number;
}

export interface BrowseMapStateResponse {
  stateCode: string;
  statewideJurisdictionIds: number[];
  counties: BrowseMapCounty[];
}

/**
 * GET /api/browse-map?state=OR
 * Returns public statewide jurisdiction IDs and a sorted list of counties
 * (each with its public county jurisdiction IDs) for the interactive state/county map.
 */
export async function GET(request: NextRequest) {
  const rawState = request.nextUrl.searchParams.get("state")?.trim().toUpperCase() ?? "";
  if (!VALID_STATE_CODES.has(rawState)) {
    return NextResponse.json(
      { error: "Provide a valid 2-letter U.S. state or DC code." },
      { status: 400 }
    );
  }

  const circuitOcdId = STATE_TO_CIRCUIT_OCD[rawState] ?? "";

  try {
    const rows = await query<{
      id: number;
      category: string;
      name: string;
      external_ocd_id: string | null;
      state_code: string;
    }>(
      `SELECT j.id, j.category, j.name, j.external_ocd_id, TRIM(j.state_code) AS state_code
       FROM jurisdictions j
       WHERE (
         (TRIM(j.state_code) = 'US' AND j.category IN ('us_president', 'us_vice_president', 'us_supreme_court'))
         OR (
           j.category = 'us_circuit_court'
           AND $2 <> ''
           AND j.external_ocd_id = $2
         )
         OR (
           TRIM(j.state_code) = $1
           AND j.category IN (
             'us_senate',
             'governor',
             'lieutenant_governor',
             'attorney_general',
             'secretary_of_state',
             'state_treasurer',
             'state_auditor',
             'state_supreme_court',
             'county_executive',
             'county_commission',
             'county_sheriff',
             'district_attorney'
           )
         )
         OR (
           $1 = 'DC'
           AND TRIM(j.state_code) = 'DC'
           AND j.category IN ('mayor', 'us_house', 'attorney_general')
         )
       )
       AND EXISTS (SELECT 1 FROM officials o WHERE o.jurisdiction_id = j.id)
       ORDER BY j.id`,
      [rawState, circuitOcdId]
    );

    const statewideIds: number[] = [];
    const countyMap = new Map<
      string,
      { name: string; jurisdictionIds: Set<number> }
    >();

    for (const row of rows) {
      const id = Number(row.id);
      if (COUNTY_CATEGORIES.has(row.category)) {
        const cleanedName = cleanCountyLabel(row.name);
        const key = row.external_ocd_id?.startsWith("county-fips:")
          ? row.external_ocd_id
          : cleanedName.toLowerCase();
        const existing = countyMap.get(key);
        if (existing) {
          existing.jurisdictionIds.add(id);
          // Prefer concise county name (e.g. "Cook County")
          if (cleanedName.length < existing.name.length) {
            existing.name = cleanedName;
          }
        } else {
          countyMap.set(key, {
            name: cleanedName,
            jurisdictionIds: new Set([id]),
          });
        }
      } else if (
        STATEWIDE_CATEGORIES.has(row.category) ||
        (rawState === "DC" &&
          (row.category === "mayor" || row.category === "us_house"))
      ) {
        statewideIds.push(id);
      }
    }

    const counties: BrowseMapCounty[] = Array.from(countyMap.values())
      .map((entry) => {
        const ids = Array.from(entry.jurisdictionIds).sort((a, b) => a - b);
        return {
          name: entry.name,
          jurisdictionIds: ids,
          officeCount: ids.length,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));

    const payload: BrowseMapStateResponse = {
      stateCode: rawState,
      statewideJurisdictionIds: Array.from(new Set(statewideIds)).sort(
        (a, b) => a - b
      ),
      counties,
    };

    recordDailyTrafficMetric("map_browse");

    return NextResponse.json(payload, {
      status: 200,
      headers: {
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to load state and county map data right now." },
      { status: 500 }
    );
  }
}
