import type { Client } from "pg";
import { US_STATES, parseCsvRecords } from "./state-fips";

interface CongressBioEntry {
  bio?: {
    birthday?: string;
  };
  name?: {
    first?: string;
    last?: string;
    official_full?: string;
  };
  terms?: Array<{
    type?: "sen" | "rep";
    state?: string;
  }>;
}

function isValidIsoBirthDate(raw: string | null | undefined): string | null {
  const s = (raw ?? "").trim().slice(0, 10);
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (year < 1915 || year > 2008 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  return s;
}

function normalizeName(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\b(jr|sr|ii|iii|iv|v|mr|mrs|ms|dr|hon|sen|rep)\b\.?/g, " ")
    .replace(/[^a-z\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function getLastName(norm: string): string {
  const parts = norm.split(" ").filter(Boolean);
  return parts[parts.length - 1] ?? "";
}

async function applyBirthDateUpdates(
  client: Client,
  updates: Array<{ id: number; birthDate: string }>
): Promise<number> {
  if (updates.length === 0) return 0;

  let updated = 0;
  const BATCH_SIZE = 250;
  for (let i = 0; i < updates.length; i += BATCH_SIZE) {
    const batch = updates.slice(i, i + BATCH_SIZE);
    const valuesSql: string[] = [];
    const params: unknown[] = [];
    batch.forEach((item, idx) => {
      const p1 = idx * 2 + 1;
      const p2 = idx * 2 + 2;
      valuesSql.push(`($${p1}::int, $${p2}::date)`);
      params.push(item.id, item.birthDate);
    });

    const res = await client.query(
      `UPDATE officials AS o
       SET birth_date = v.birth_date
       FROM (VALUES ${valuesSql.join(", ")}) AS v(id, birth_date)
       WHERE o.id = v.id`,
      params
    );
    updated += res.rowCount ?? 0;
  }
  return updated;
}

async function fetchWikidataBirthDatesByLabels(
  names: string[]
): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const uniqueNames = Array.from(new Set(names.filter((n) => n.trim().length > 2)));

  const BATCH = 35;
  for (let i = 0; i < uniqueNames.length; i += BATCH) {
    const chunk = uniqueNames.slice(i, i + BATCH);
    const valuesClause = chunk
      .map((n) => `"${n.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"@en`)
      .join(" ");

    const sparql = `
      SELECT ?label (SAMPLE(?dob) AS ?birth) WHERE {
        VALUES ?label { ${valuesClause} }
        ?person rdfs:label ?label ;
                wdt:P31 wd:Q5 ;
                wdt:P27 wd:Q30 ;
                wdt:P106 wd:Q82955 ;
                wdt:P569 ?dob .
      }
      GROUP BY ?label
    `;

    try {
      const res = await fetch(
        `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(sparql)}`,
        {
          headers: {
            Accept: "application/sparql-results+json",
            "User-Agent": "civic-portal-prealpha-ingest/0.1 (public civic lookup)",
          },
          signal: AbortSignal.timeout(15_000),
        }
      );
      if (!res.ok) continue;
      const json = (await res.json()) as {
        results?: {
          bindings?: Array<{
            label?: { value?: string };
            birth?: { value?: string };
          }>;
        };
      };
      for (const b of json.results?.bindings ?? []) {
        const label = b.label?.value;
        const dob = isValidIsoBirthDate(b.birth?.value);
        if (label && dob) {
          map.set(normalizeName(label), dob);
        }
      }
    } catch {
      // Skip batch gracefully on Wikidata timeout/throttle
    }
  }

  return map;
}

export async function ingestOfficialBirthDates(
  client: Client,
  allowedStates: Set<string> | null = null
): Promise<{
  congressUpdated: number;
  stateLegislatorsUpdated: number;
  executivesAndIncomingUpdated: number;
}> {
  await client.query(
    `ALTER TABLE officials ADD COLUMN IF NOT EXISTS birth_date DATE;`
  );

  // Load all officials once
  const allOff = await client.query<{
    id: number;
    full_name: string;
    level: string;
    category: string;
    state_code: string;
    birth_date: string | null;
  }>(
    `SELECT
       o.id,
       o.full_name,
       j.level,
       j.category,
       TRIM(j.state_code) AS state_code,
       TO_CHAR(o.birth_date, 'YYYY-MM-DD') AS birth_date
     FROM officials o
     INNER JOIN jurisdictions j ON j.id = o.jurisdiction_id`
  );

  const updatesById = new Map<number, string>();

  // -------------------------------------------------------------------------
  // 1. Sitting U.S. Congress (legislators-current.json -> 100% coverage)
  // -------------------------------------------------------------------------
  console.log("Fetching birth dates for sitting U.S. Congress...");
  const congRes = await fetch(
    "https://unitedstates.github.io/congress-legislators/legislators-current.json",
    { headers: { "User-Agent": "civic-portal-prealpha-ingest/0.1" } }
  );
  let congressUpdated = 0;
  if (congRes.ok) {
    const entries = (await congRes.json()) as CongressBioEntry[];
    const byFull = new Map<string, string>();
    const byLast = new Map<string, string[]>();

    for (const entry of entries) {
      const dob = isValidIsoBirthDate(entry.bio?.birthday);
      const latest = entry.terms?.[entry.terms.length - 1];
      if (!dob || !latest?.state || !latest?.type) continue;

      const st = latest.state.toUpperCase();
      const cat = latest.type === "sen" ? "us_senate" : "us_house";
      const full =
        entry.name?.official_full?.trim() ||
        `${entry.name?.first ?? ""} ${entry.name?.last ?? ""}`.trim();
      const normFull = normalizeName(full);
      const normLast = normalizeName(entry.name?.last ?? getLastName(normFull));

      if (normFull) byFull.set(`${st}|${cat}|${normFull}`, dob);
      if (normLast) {
        const k = `${st}|${cat}|${normLast}`;
        const list = byLast.get(k) ?? [];
        list.push(dob);
        byLast.set(k, list);
      }
    }

    const congUpdates: Array<{ id: number; birthDate: string }> = [];
    for (const o of allOff.rows) {
      if (o.level !== "federal") continue;
      if (allowedStates && !allowedStates.has(o.state_code)) continue;
      const normFull = normalizeName(o.full_name);
      const exact = byFull.get(`${o.state_code}|${o.category}|${normFull}`);
      let dob = exact ?? null;
      if (!dob) {
        const lastCandidates = byLast.get(
          `${o.state_code}|${o.category}|${getLastName(normFull)}`
        );
        if (lastCandidates && lastCandidates.length === 1) {
          dob = lastCandidates[0];
        }
      }
      if (dob) {
        updatesById.set(o.id, dob);
        congUpdates.push({ id: o.id, birthDate: dob });
      }
    }
    congressUpdated = await applyBirthDateUpdates(client, congUpdates);
  }

  // -------------------------------------------------------------------------
  // 2. State Legislators (OpenStates bulk CSVs)
  // -------------------------------------------------------------------------
  console.log("Fetching birth dates for State Legislators from OpenStates CSVs...");
  const targetStates = US_STATES.filter(
    (s) => !allowedStates || allowedStates.has(s.abbr)
  );
  const stateLegByKey = new Map<string, string>();

  for (let i = 0; i < targetStates.length; i += 12) {
    const batch = targetStates.slice(i, i + 12);
    const results = await Promise.all(
      batch.map(async (state) => {
        try {
          const res = await fetch(
            `https://data.openstates.org/people/current/${state.abbr.toLowerCase()}.csv`,
            {
              headers: { "User-Agent": "civic-portal-prealpha-ingest/0.1" },
              signal: AbortSignal.timeout(15_000),
            }
          );
          if (!res.ok) return { abbr: state.abbr, rows: [] as Record<string, string>[] };
          return { abbr: state.abbr, rows: parseCsvRecords(await res.text()) };
        } catch {
          return { abbr: state.abbr, rows: [] as Record<string, string>[] };
        }
      })
    );

    for (const { abbr, rows } of results) {
      for (const r of rows) {
        const dob = isValidIsoBirthDate(r.birth_date);
        const name = r.name?.trim();
        if (!dob || !name) continue;
        stateLegByKey.set(`${abbr}|${normalizeName(name)}`, dob);
      }
    }
  }

  const stateUpdates: Array<{ id: number; birthDate: string }> = [];
  for (const o of allOff.rows) {
    if (o.category !== "state_senate" && o.category !== "state_house") continue;
    if (allowedStates && !allowedStates.has(o.state_code)) continue;
    const dob = stateLegByKey.get(`${o.state_code}|${normalizeName(o.full_name)}`);
    if (dob) {
      updatesById.set(o.id, dob);
      stateUpdates.push({ id: o.id, birthDate: dob });
    }
  }
  const stateLegislatorsUpdated = await applyBirthDateUpdates(client, stateUpdates);

  // -------------------------------------------------------------------------
  // 3. Governors, Major City Mayors, & Remaining Federal (Incoming 120th Congress) via Wikidata
  // -------------------------------------------------------------------------
  const wikidataTargets = allOff.rows.filter((o) => {
    if (allowedStates && !allowedStates.has(o.state_code)) return false;
    if (updatesById.has(o.id) || o.birth_date) return false;
    return (
      o.level === "federal" ||
      o.category === "governor" ||
      o.level === "municipal"
    );
  });

  let executivesAndIncomingUpdated = 0;
  if (wikidataTargets.length > 0) {
    console.log(
      `Querying Wikidata for birth dates of ${wikidataTargets.length} governors, mayors, and incoming federal officials...`
    );
    const wdMap = await fetchWikidataBirthDatesByLabels(
      wikidataTargets.map((o) => o.full_name)
    );
    const wdUpdates: Array<{ id: number; birthDate: string }> = [];
    for (const o of wikidataTargets) {
      const dob = wdMap.get(normalizeName(o.full_name));
      if (dob) {
        updatesById.set(o.id, dob);
        wdUpdates.push({ id: o.id, birthDate: dob });
      }
    }
    executivesAndIncomingUpdated = await applyBirthDateUpdates(client, wdUpdates);
  }

  console.log(
    `✓ Birth dates synced: Congress=${congressUpdated}, State Legislators=${stateLegislatorsUpdated}, Governors/Mayors/Incoming=${executivesAndIncomingUpdated}`
  );

  return {
    congressUpdated,
    stateLegislatorsUpdated,
    executivesAndIncomingUpdated,
  };
}
