import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";

const STATE_FIPS: Record<string, string> = {
  AL: "01", AK: "02", AZ: "04", AR: "05", CA: "06", CO: "08", CT: "09",
  DE: "10", DC: "11", FL: "12", GA: "13", HI: "15", ID: "16", IL: "17",
  IN: "18", IA: "19", KS: "20", KY: "21", LA: "22", ME: "23", MD: "24",
  MA: "25", MI: "26", MN: "27", MS: "28", MO: "29", MT: "30", NE: "31",
  NV: "32", NH: "33", NJ: "34", NM: "35", NY: "36", NC: "37", ND: "38",
  OH: "39", OK: "40", OR: "41", PA: "42", RI: "44", SC: "45", SD: "46",
  TN: "47", TX: "48", UT: "49", VT: "50", VA: "51", WA: "53", WV: "54",
  WI: "55", WY: "56",
};

const STATEWIDE_CATEGORIES = new Set([
  "us_senate",
  "governor",
  "lieutenant_governor",
  "attorney_general",
  "secretary_of_state",
  "state_treasurer",
  "state_auditor",
  "state_supreme_court",
]);

const TIGER_BASE =
  "https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb";

type Ring = number[][];
type GeoGeometry =
  | { type: "Polygon"; coordinates: Ring[] }
  | { type: "MultiPolygon"; coordinates: Ring[][] };

interface GeoFeature {
  properties?: Record<string, unknown>;
  geometry?: GeoGeometry | null;
}

interface BBox {
  minLon: number;
  maxLon: number;
  minLat: number;
  maxLat: number;
}

function escapeSqlLiteral(val: string): string {
  return val.replace(/'/g, "''");
}

function normalizeLon(lon: number, stateCode: string): number {
  // Handle Alaska Aleutian Islands crossing the 180° antimeridian
  if (stateCode === "AK" && lon > 0) return lon - 360;
  return lon;
}

function extractRings(geom: GeoGeometry | null | undefined, stateCode: string): Ring[] {
  if (!geom) return [];
  const rawRings: Ring[] =
    geom.type === "Polygon"
      ? geom.coordinates
      : geom.type === "MultiPolygon"
        ? geom.coordinates.flat()
        : [];
  return rawRings.map((ring) =>
    ring.map(([lon, lat]) => [normalizeLon(lon, stateCode), lat])
  );
}

function computeBBox(rings: Ring[]): BBox | null {
  let minLon = Infinity;
  let maxLon = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;

  for (const ring of rings) {
    for (const [lon, lat] of ring) {
      if (!Number.isFinite(lon) || !Number.isFinite(lat)) continue;
      if (lon < minLon) minLon = lon;
      if (lon > maxLon) maxLon = lon;
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
    }
  }
  if (!Number.isFinite(minLon) || !Number.isFinite(maxLon)) return null;
  return { minLon, maxLon, minLat, maxLat };
}

function ringsToSvgPath(
  rings: Ring[],
  bbox: BBox,
  width: number,
  height: number,
  padding = 14
): { path: string; centroid: { x: number; y: number } | null; areaFraction: number } {
  const midLat = (bbox.minLat + bbox.maxLat) / 2;
  const cosLat = Math.max(0.25, Math.cos((midLat * Math.PI) / 180));

  const spanX = Math.max(0.001, (bbox.maxLon - bbox.minLon) * cosLat);
  const spanY = Math.max(0.001, bbox.maxLat - bbox.minLat);

  const availW = width - padding * 2;
  const availH = height - padding * 2;
  const scale = Math.min(availW / spanX, availH / spanY);

  const drawnW = spanX * scale;
  const drawnH = spanY * scale;
  const offsetX = (width - drawnW) / 2;
  const offsetY = (height - drawnH) / 2;

  const project = (lon: number, lat: number): [number, number] => {
    const x = offsetX + (lon - bbox.minLon) * cosLat * scale;
    const y = offsetY + (bbox.maxLat - lat) * scale;
    return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
  };

  const parts: string[] = [];
  let sumX = 0;
  let sumY = 0;
  let count = 0;
  let subMinX = Infinity;
  let subMaxX = -Infinity;
  let subMinY = Infinity;
  let subMaxY = -Infinity;

  for (const ring of rings) {
    if (ring.length < 3) continue;
    const cmds: string[] = [];
    for (let i = 0; i < ring.length; i++) {
      const [px, py] = project(ring[i][0], ring[i][1]);
      cmds.push(`${i === 0 ? "M" : "L"}${px} ${py}`);
      sumX += px;
      sumY += py;
      count++;
      if (px < subMinX) subMinX = px;
      if (px > subMaxX) subMaxX = px;
      if (py < subMinY) subMinY = py;
      if (py > subMaxY) subMaxY = py;
    }
    cmds.push("Z");
    parts.push(cmds.join(""));
  }

  const centroid =
    count > 0
      ? {
          x: Math.round((sumX / count) * 10) / 10,
          y: Math.round((sumY / count) * 10) / 10,
        }
      : null;

  const subArea =
    Number.isFinite(subMinX) && Number.isFinite(subMaxX)
      ? Math.max(0, subMaxX - subMinX) * Math.max(0, subMaxY - subMinY)
      : 0;
  const areaFraction = drawnW * drawnH > 0 ? subArea / (drawnW * drawnH) : 1;

  return { path: parts.join(" "), centroid, areaFraction };
}

async function fetchTigerGeoJson(
  service: string,
  layerId: number,
  where: string,
  offset: number,
  outFields = "NAME,BASENAME,AREALAND,POP100"
): Promise<GeoFeature | null> {
  const params = new URLSearchParams({
    where,
    outFields,
    returnGeometry: "true",
    maxAllowableOffset: String(offset),
    outSR: "4326",
    f: "geojson",
  });
  const url = `${TIGER_BASE}/${service}/MapServer/${layerId}/query?${params.toString()}`;
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": "CivicLookupPortal/0.1 (nonpartisan civic lookup)",
        Accept: "application/json",
      },
      next: { revalidate: 86400 },
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { features?: GeoFeature[] };
    return json.features?.[0] ?? null;
  } catch {
    return null;
  }
}

async function fetchDistrictFeature(row: {
  category: string;
  state_code: string;
  name: string;
  external_ocd_id: string | null;
  fips: string;
}): Promise<GeoFeature | null> {
  const ocd = row.external_ocd_id ?? "";
  const fips = row.fips;

  if (row.category === "us_house") {
    const cdMatch =
      ocd.match(/\/cd:(\d+|at-large)$/i) ??
      row.name.match(/District\s+(\d+|At-Large)/i);
    const rawCd = cdMatch?.[1]?.toLowerCase() ?? "";
    const cdCode =
      rawCd === "at-large"
        ? row.state_code === "DC"
          ? "98"
          : "00"
        : rawCd.padStart(2, "0");
    if (!cdCode) return null;

    const f120 = await fetchTigerGeoJson(
      "Legislative",
      0,
      `STATE='${fips}' AND CD120='${escapeSqlLiteral(cdCode)}'`,
      0.008
    );
    if (f120) return f120;

    return fetchTigerGeoJson(
      "Legislative",
      8,
      `STATE='${fips}' AND CD119='${escapeSqlLiteral(cdCode)}'`,
      0.008
    );
  }

  if (row.category === "state_senate" || row.category === "state_house") {
    const isUpper = row.category === "state_senate";
    const layer2026 = isUpper ? 1 : 2;
    const layer2024 = isUpper ? 9 : 10;
    const col = isUpper ? "SLDU" : "SLDL";

    const codeMatch =
      ocd.match(/\/sld[ul]:([^/]+)$/i) ??
      row.name.match(/District\s+([A-Za-z0-9\- ]+)$/i);
    const rawCode = (codeMatch?.[1] ?? "").trim();
    if (!rawCode) return null;

    const padded = /^\d+$/.test(rawCode) ? rawCode.padStart(3, "0") : rawCode.toUpperCase();
    const cleanBase = rawCode.replace(/_/g, " ").toUpperCase();
    const where = `STATE='${fips}' AND (${col}='${escapeSqlLiteral(padded)}' OR UPPER(BASENAME)='${escapeSqlLiteral(cleanBase)}')`;

    const f26 = await fetchTigerGeoJson("Legislative", layer2026, where, 0.005);
    if (f26) return f26;
    return fetchTigerGeoJson("Legislative", layer2024, where, 0.005);
  }

  if (
    row.category === "county_executive" ||
    row.category === "county_sheriff" ||
    row.category === "district_attorney"
  ) {
    const cleanedName = row.name
      .replace(/\s+(?:County|Parish|Borough|Census Area|Municipality)$/i, "")
      .replace(/\s*—.*$/, "")
      .trim();
    if (!cleanedName) return null;
    const where = `STATE='${fips}' AND (UPPER(BASENAME)='${escapeSqlLiteral(
      cleanedName.toUpperCase()
    )}' OR UPPER(NAME)='${escapeSqlLiteral(row.name.toUpperCase())}')`;
    return fetchTigerGeoJson(
      "State_County",
      1,
      where,
      0.006,
      "NAME,BASENAME,AREALAND"
    );
  }

  if (row.category === "mayor" || row.category === "police_chief") {
    const cleanedCity = row.name
      .replace(/^(?:City|Town|Village|Borough|Municipality)\s+of\s+/i, "")
      .replace(/\s*—.*$/, "")
      .trim();
    if (!cleanedCity) return null;
    const where = `STATE='${fips}' AND UPPER(BASENAME)='${escapeSqlLiteral(
      cleanedCity.toUpperCase()
    )}'`;
    const place = await fetchTigerGeoJson(
      "Places_CouSub_ConCity_SubMCD",
      4,
      where,
      0.003,
      "NAME,BASENAME,AREALAND"
    );
    if (place) return place;
    // Consolidated cities (e.g., Indianapolis, Nashville, Jacksonville, Honolulu)
    return fetchTigerGeoJson(
      "Places_CouSub_ConCity_SubMCD",
      3,
      where,
      0.003,
      "NAME,BASENAME,AREALAND"
    );
  }

  return null;
}

export async function GET(request: NextRequest) {
  const rawId = request.nextUrl.searchParams.get("jurisdictionId");
  const jurisdictionId = rawId ? Number.parseInt(rawId, 10) : NaN;
  if (!Number.isInteger(jurisdictionId) || jurisdictionId <= 0) {
    return NextResponse.json({ error: "Invalid jurisdictionId" }, { status: 400 });
  }

  try {
    const rows = await query<{
      id: number;
      level: string;
      category: string;
      state_code: string;
      name: string;
      external_ocd_id: string | null;
    }>(
      `SELECT id, level, category, TRIM(state_code) AS state_code, name, external_ocd_id
       FROM jurisdictions
       WHERE id = $1
       LIMIT 1`,
      [jurisdictionId]
    );

    const jur = rows[0];
    if (!jur) {
      return NextResponse.json({ error: "Jurisdiction not found" }, { status: 404 });
    }

    const stateCode = jur.state_code.trim().toUpperCase();
    const fips = STATE_FIPS[stateCode];
    if (!fips) {
      return NextResponse.json({ available: false }, { status: 200 });
    }

    const isStatewide =
      STATEWIDE_CATEGORIES.has(jur.category) ||
      (jur.category === "us_house" && /at-large/i.test(jur.name));

    const stateOffset = stateCode === "AK" ? 0.08 : 0.018;
    const [stateFeature, districtFeature] = await Promise.all([
      fetchTigerGeoJson(
        "State_County",
        0,
        `STATE='${fips}'`,
        stateOffset,
        "NAME,BASENAME,AREALAND"
      ),
      isStatewide
        ? Promise.resolve(null)
        : fetchDistrictFeature({
            category: jur.category,
            state_code: stateCode,
            name: jur.name,
            external_ocd_id: jur.external_ocd_id,
            fips,
          }),
    ]);

    const stateRings = extractRings(stateFeature?.geometry, stateCode);
    const stateBBox = computeBBox(stateRings);
    if (!stateBBox) {
      return NextResponse.json({ available: false }, { status: 200 });
    }

    const VIEW_W = 420;
    const VIEW_H = 260;

    const stateProjected = ringsToSvgPath(stateRings, stateBBox, VIEW_W, VIEW_H, 16);

    const districtRings = extractRings(districtFeature?.geometry, stateCode);
    const districtBBox = computeBBox(districtRings);

    let districtStateViewPath: string | null = null;
    let districtZoomPath: string | null = null;
    let stateContextZoomPath: string | null = null;
    let centroid: { x: number; y: number } | null = null;
    let isSmallInState = false;

    if (!isStatewide && districtRings.length > 0 && districtBBox) {
      const inState = ringsToSvgPath(districtRings, stateBBox, VIEW_W, VIEW_H, 16);
      districtStateViewPath = inState.path;
      centroid = inState.centroid;
      isSmallInState = inState.areaFraction < 0.025;

      // Build padded zoomed-in bounding box around the district with state border context
      const padLon = Math.max(0.05, (districtBBox.maxLon - districtBBox.minLon) * 0.45);
      const padLat = Math.max(0.04, (districtBBox.maxLat - districtBBox.minLat) * 0.45);
      const zoomBBox: BBox = {
        minLon: districtBBox.minLon - padLon,
        maxLon: districtBBox.maxLon + padLon,
        minLat: districtBBox.minLat - padLat,
        maxLat: districtBBox.maxLat + padLat,
      };
      districtZoomPath = ringsToSvgPath(districtRings, zoomBBox, VIEW_W, VIEW_H, 18).path;
      stateContextZoomPath = ringsToSvgPath(stateRings, zoomBBox, VIEW_W, VIEW_H, 18).path;
    }

    const props = (districtFeature ?? stateFeature)?.properties ?? {};
    const areaLandMeters = Number(props.AREALAND);
    const areaSqMiles =
      Number.isFinite(areaLandMeters) && areaLandMeters > 0
        ? Math.round(areaLandMeters / 2_589_988.11)
        : null;
    const popRaw = Number(props.POP100);
    const population =
      Number.isFinite(popRaw) && popRaw > 0 ? Math.round(popRaw) : null;

    return NextResponse.json(
      {
        available: true,
        viewBox: `0 0 ${VIEW_W} ${VIEW_H}`,
        isStatewide,
        label: String(props.NAME ?? jur.name),
        stateName: String(stateFeature?.properties?.NAME ?? stateCode),
        statePath: stateProjected.path,
        districtPath: districtStateViewPath,
        districtZoomPath,
        stateContextZoomPath,
        centroid,
        isSmallInState,
        areaSqMiles,
        population,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
        },
      }
    );
  } catch (err) {
    console.error("District map API error:", err);
    return NextResponse.json({ available: false }, { status: 200 });
  }
}
