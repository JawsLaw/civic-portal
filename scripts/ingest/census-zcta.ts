import type { Client } from "pg";
import {
  STATE_BY_FIPS,
  slugifyDistrict,
  slugifyPlace,
  stateOcdPrefix,
} from "./state-fips";

/**
 * Ingests official U.S. Census Bureau 2020 ZCTA5 relationship files (2024/119th Congress boundaries)
 * into `zip_jurisdiction_map`, filtering out sub-1% land slivers to avoid false split-ZIP prompts
 * and enriching `refinement_hint` with plain-English place/city names.
 */

interface ZipMappingCandidate {
  zip5: string;
  jurisdictionId: number;
  category: string;
  hint: string;
  landShare: number;
}

function parsePipeDelimited(text: string): Array<Record<string, string>> {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];
  const headers = lines[0]
    .replace(/^\uFEFF/, "")
    .split("|")
    .map((h) => h.trim());
  const out: Array<Record<string, string>> = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split("|");
    const rec: Record<string, string> = {};
    for (let c = 0; c < headers.length; c++) {
      rec[headers[c]] = (cols[c] ?? "").trim();
    }
    out.push(rec);
  }
  return out;
}

function computeLandShare(partStr: string | undefined, totalStr: string | undefined): number {
  const part = Number(partStr || 0);
  const total = Number(totalStr || 0);
  if (!Number.isFinite(part) || !Number.isFinite(total) || total <= 0) return 1;
  return part / total;
}

async function fetchTextSafe(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "civic-portal-prealpha-ingest/0.1" },
    });
    if (!res.ok) {
      console.warn(`  Skipping ${url} (HTTP ${res.status})`);
      return null;
    }
    return await res.text();
  } catch (err) {
    console.warn(
      `  Warning: failed to download ${url}:`,
      err instanceof Error ? err.message : err
    );
    return null;
  }
}

export async function ingestCensusZctaCrosswalks(
  client: Client,
  allowedStates: Set<string> | null
): Promise<{ rowsInserted: number; splitZips: number }> {
  const jRows = await client.query<{
    id: number;
    level: string;
    category: string;
    state_code: string;
    name: string;
    external_ocd_id: string | null;
  }>(
    `SELECT id, level, category, TRIM(state_code) AS state_code, name, external_ocd_id FROM jurisdictions`
  );

  const byOcdAndCategory = new Map<
    string,
    { id: number; name: string; category: string }
  >();
  const statewideByState = new Map<
    string,
    Array<{ id: number; name: string; category: string }>
  >();

  for (const r of jRows.rows) {
    if (!r.external_ocd_id) continue;
    byOcdAndCategory.set(`${r.category}|${r.external_ocd_id}`, {
      id: Number(r.id),
      name: r.name,
      category: r.category,
    });
    if (r.category === "us_senate" || r.category === "governor") {
      const list = statewideByState.get(r.state_code) ?? [];
      list.push({ id: Number(r.id), name: r.name, category: r.category });
      statewideByState.set(r.state_code, list);
    }
  }

  const candidateMap = new Map<string, ZipMappingCandidate>();
  const statesPerZip = new Map<string, Set<string>>();
  const placeNamesPerZip = new Map<string, Set<string>>();

  const addCandidate = (
    zip5: string,
    jurisdictionId: number,
    category: string,
    hint: string,
    stateAbbr: string,
    landShare: number
  ) => {
    if (!/^\d{5}$/.test(zip5)) return;
    const key = `${zip5}|${jurisdictionId}`;
    const existing = candidateMap.get(key);
    if (!existing || landShare > existing.landShare) {
      candidateMap.set(key, { zip5, jurisdictionId, category, hint, landShare });
    }
    const stSet = statesPerZip.get(zip5) ?? new Set<string>();
    stSet.add(stateAbbr);
    statesPerZip.set(zip5, stSet);
  };

  // Download all 4 official Census ZCTA relationship files in parallel
  console.log("Fetching U.S. Census 2020/2024 ZCTA crosswalk files (CD119, SLDU, SLDL, Places)...");
  const [cdText, slduText, sldlText, placeText] = await Promise.all([
    fetchTextSafe(
      "https://www2.census.gov/geo/docs/maps-data/data/rel2020/cd-sld/tab20_cd11920_zcta520_natl.txt"
    ),
    fetchTextSafe(
      "https://www2.census.gov/geo/docs/maps-data/data/rel2020/cd-sld/tab20_sldu202420_zcta520_natl.txt"
    ),
    fetchTextSafe(
      "https://www2.census.gov/geo/docs/maps-data/data/rel2020/cd-sld/tab20_sldl202420_zcta520_natl.txt"
    ),
    fetchTextSafe(
      "https://www2.census.gov/geo/docs/maps-data/data/rel2020/zcta520/tab20_zcta520_place20_natl.txt"
    ),
  ]);

  // 1. Places first (so we collect plain-English city/town names for every ZIP!)
  if (placeText) {
    for (const row of parsePipeDelimited(placeText)) {
      const zip5 = row.GEOID_ZCTA5_20;
      const geoid = row.GEOID_PLACE_20;
      const placeName = row.NAMELSAD_PLACE_20;
      if (!zip5 || !geoid || !placeName || geoid.length < 4) continue;
      const stMeta = STATE_BY_FIPS.get(geoid.slice(0, 2));
      if (!stMeta) continue;
      if (allowedStates && !allowedStates.has(stMeta.abbr)) continue;
      const share = computeLandShare(row.AREALAND_PART, row.AREALAND_ZCTA5_20);
      if (share >= 0.02) {
        const pSet = placeNamesPerZip.get(zip5) ?? new Set<string>();
        pSet.add(placeName.replace(/\s+(city|town|village|borough|CDP)$/i, ""));
        placeNamesPerZip.set(zip5, pSet);
      }

      const slug = slugifyPlace(placeName);
      if (!slug) continue;
      const ocd = `${stateOcdPrefix(stMeta.abbr)}/place:${slug}`;
      const match = byOcdAndCategory.get(`mayor|${ocd}`);
      if (match) {
        addCandidate(
          zip5,
          match.id,
          "mayor",
          `${placeName}, ${stMeta.abbr}`,
          stMeta.abbr,
          share
        );
      }
    }
  }

  const shareHint = (zip5: string, share: number): string => {
    const pct = Math.round(share * 100);
    if (pct >= 1 && pct <= 99) {
      return `Covers roughly ${pct}% of ZIP ${zip5} land area`;
    }
    return "";
  };

  // 2. ZCTA -> 119th Congressional Districts
  if (cdText) {
    for (const row of parsePipeDelimited(cdText)) {
      const zip5 = row.GEOID_ZCTA5_20;
      const geoidCd = row.GEOID_CD119_20;
      if (!zip5 || !geoidCd || geoidCd.length < 4) continue;
      const stMeta = STATE_BY_FIPS.get(geoidCd.slice(0, 2));
      if (!stMeta) continue;
      if (allowedStates && !allowedStates.has(stMeta.abbr)) continue;
      const cdCode = slugifyDistrict(geoidCd.slice(2));
      const ocd = `${stateOcdPrefix(stMeta.abbr)}/cd:${cdCode}`;
      const match = byOcdAndCategory.get(`us_house|${ocd}`);
      if (match) {
        const share = computeLandShare(row.AREALAND_PART, row.AREALAND_ZCTA5_20);
        addCandidate(
          zip5,
          match.id,
          "us_house",
          shareHint(zip5, share),
          stMeta.abbr,
          share
        );
      }
    }
  }

  // 3. ZCTA -> State Senate (SLDU 2024)
  if (slduText) {
    for (const row of parsePipeDelimited(slduText)) {
      const zip5 = row.GEOID_ZCTA5_20;
      const geoid = row.GEOID_SLDU2024_20;
      if (!zip5 || !geoid || geoid.length < 5) continue;
      const stMeta = STATE_BY_FIPS.get(geoid.slice(0, 2));
      if (!stMeta) continue;
      if (allowedStates && !allowedStates.has(stMeta.abbr)) continue;
      const rawCode = geoid.slice(2);
      if (rawCode === "ZZZ") continue;
      const code = slugifyDistrict(rawCode);
      const ocd = `${stateOcdPrefix(stMeta.abbr)}/sldu:${code}`;
      const match = byOcdAndCategory.get(`state_senate|${ocd}`);
      if (match) {
        const share = computeLandShare(row.AREALAND_PART, row.AREALAND_ZCTA5_20);
        addCandidate(
          zip5,
          match.id,
          "state_senate",
          shareHint(zip5, share),
          stMeta.abbr,
          share
        );
      }
    }
  }

  // 4. ZCTA -> State House (SLDL 2024)
  if (sldlText) {
    for (const row of parsePipeDelimited(sldlText)) {
      const zip5 = row.GEOID_ZCTA5_20;
      const geoid = row.GEOID_SLDL2024_20;
      if (!zip5 || !geoid || geoid.length < 5) continue;
      const stMeta = STATE_BY_FIPS.get(geoid.slice(0, 2));
      if (!stMeta) continue;
      if (allowedStates && !allowedStates.has(stMeta.abbr)) continue;
      const rawCode = geoid.slice(2);
      if (rawCode === "ZZZ") continue;
      const code = slugifyDistrict(rawCode);
      const ocd = `${stateOcdPrefix(stMeta.abbr)}/sldl:${code}`;
      const match = byOcdAndCategory.get(`state_house|${ocd}`);
      if (match) {
        const share = computeLandShare(row.AREALAND_PART, row.AREALAND_ZCTA5_20);
        addCandidate(
          zip5,
          match.id,
          "state_house",
          shareHint(zip5, share),
          stMeta.abbr,
          share
        );
      }
    }
  }

  // Filter out microscopic (< 1.5%) boundary slivers when a (zip5, category) has multiple entries
  const groupedByZipCat = new Map<string, ZipMappingCandidate[]>();
  for (const item of candidateMap.values()) {
    const k = `${item.zip5}|${item.category}`;
    const list = groupedByZipCat.get(k) ?? [];
    list.push(item);
    groupedByZipCat.set(k, list);
  }

  const finalRows: Array<{
    zip5: string;
    jurisdictionId: number;
    isAmbiguous: boolean;
    hint: string;
  }> = [];
  const splitZipSet = new Set<string>();
  const activeStatesByZip = new Map<string, Set<string>>();

  for (const [, list] of groupedByZipCat.entries()) {
    list.sort((a, b) => b.landShare - a.landShare);
    const filtered =
      list.length > 1
        ? list.filter((item, idx) => idx === 0 || item.landShare >= 0.015)
        : list;
    const isAmbiguous = filtered.length > 1;
    for (const item of filtered) {
      if (isAmbiguous) splitZipSet.add(item.zip5);
      finalRows.push({
        zip5: item.zip5,
        jurisdictionId: item.jurisdictionId,
        isAmbiguous,
        hint: item.hint,
      });
    }
  }

  // Add statewide U.S. Senate + Governor rows for each ZIP's state(s)
  for (const [zip5, stSet] of statesPerZip.entries()) {
    const multiState = stSet.size > 1;
    for (const stAbbr of stSet) {
      const statewide = statewideByState.get(stAbbr) ?? [];
      for (const sw of statewide) {
        finalRows.push({
          zip5,
          jurisdictionId: sw.id,
          isAmbiguous: multiState,
          hint: `Statewide (${stAbbr})`,
        });
      }
    }
    activeStatesByZip.set(zip5, stSet);
  }

  const zipList = Array.from(activeStatesByZip.keys());
  if (finalRows.length === 0) {
    console.warn("No Census ZCTA rows matched existing jurisdictions.");
    return { rowsInserted: 0, splitZips: 0 };
  }

  console.log(
    `Writing ${finalRows.length} ZIP-to-jurisdiction rows across ${zipList.length} ZIPs to PostgreSQL...`
  );

  await client.query("BEGIN");
  try {
    for (let i = 0; i < zipList.length; i += 3000) {
      const batch = zipList.slice(i, i + 3000);
      await client.query(
        `DELETE FROM zip_jurisdiction_map WHERE zip5 = ANY($1::char(5)[])`,
        [batch]
      );
    }

    const BATCH_SIZE = 1000;
    for (let i = 0; i < finalRows.length; i += BATCH_SIZE) {
      const batch = finalRows.slice(i, i + BATCH_SIZE);
      const values: unknown[] = [];
      const placeholders: string[] = [];

      batch.forEach((item, idx) => {
        const base = idx * 4;
        placeholders.push(
          `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4})`
        );
        values.push(item.zip5, item.jurisdictionId, item.isAmbiguous, item.hint);
      });

      await client.query(
        `INSERT INTO zip_jurisdiction_map (zip5, jurisdiction_id, is_ambiguous, refinement_hint)
         VALUES ${placeholders.join(", ")}`,
        values
      );
    }

    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  }

  console.log(
    `✓ Census ZCTA crosswalks synced: ${finalRows.length} mappings across ${zipList.length} ZIPs (${splitZipSet.size} split ZIPs flagged)`
  );
  return { rowsInserted: finalRows.length, splitZips: splitZipSet.size };
}
