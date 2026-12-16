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

const STATEWIDE_CATEGORIES = new Set([
  "us_president",
  "us_vice_president",
  "us_supreme_court",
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
  "county_sheriff",
  "district_attorney",
]);

function cleanCountyLabel(rawName: string): string {
  return rawName
    .replace(/\s*[—–-]\s*(?:County Executive|Board Chair|Sheriff|District Attorney|State's Attorney|County Prosecutor|Prosecutor).*$/i, "")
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
      [rawState]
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
