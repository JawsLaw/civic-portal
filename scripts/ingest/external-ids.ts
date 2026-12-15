import type { Client } from "pg";

export interface OfficialExternalIds {
  bioguide?: string;
  opensecrets?: string;
  govtrack?: string;
  ballotpedia?: string;
}

interface CongressIdEntry {
  id?: {
    bioguide?: string;
    opensecrets?: string;
    govtrack?: string | number;
    ballotpedia?: string;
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

export async function ingestFederalExternalIds(
  client: Client,
  allowedStates: Set<string> | null = null
): Promise<{ updated: number }> {
  await client.query(
    `ALTER TABLE officials ADD COLUMN IF NOT EXISTS external_ids JSONB;`
  );

  console.log("Fetching official external IDs from legislators-current.json...");
  const res = await fetch(
    "https://unitedstates.github.io/congress-legislators/legislators-current.json",
    { headers: { "User-Agent": "civic-portal-prealpha-ingest/0.1" } }
  );
  if (!res.ok) {
    throw new Error(`Failed to fetch legislators-current.json: HTTP ${res.status}`);
  }
  const entries = (await res.json()) as CongressIdEntry[];

  const byFull = new Map<string, OfficialExternalIds>();
  const byLast = new Map<string, OfficialExternalIds[]>();

  for (const entry of entries) {
    const latest = entry.terms?.[entry.terms.length - 1];
    if (!latest?.state || !latest?.type) continue;

    const ids: OfficialExternalIds = {};
    if (entry.id?.bioguide) ids.bioguide = String(entry.id.bioguide).trim();
    if (entry.id?.opensecrets) ids.opensecrets = String(entry.id.opensecrets).trim();
    if (entry.id?.govtrack != null) ids.govtrack = String(entry.id.govtrack).trim();
    if (entry.id?.ballotpedia) ids.ballotpedia = String(entry.id.ballotpedia).trim();

    if (Object.keys(ids).length === 0) continue;

    const st = latest.state.toUpperCase();
    const cat = latest.type === "sen" ? "us_senate" : "us_house";
    const full =
      entry.name?.official_full?.trim() ||
      `${entry.name?.first ?? ""} ${entry.name?.last ?? ""}`.trim();
    const normFull = normalizeName(full);
    const normLast = normalizeName(entry.name?.last ?? getLastName(normFull));

    if (normFull) byFull.set(`${st}|${cat}|${normFull}`, ids);
    if (normLast) {
      const k = `${st}|${cat}|${normLast}`;
      const list = byLast.get(k) ?? [];
      list.push(ids);
      byLast.set(k, list);
    }
  }

  const federalRows = await client.query<{
    id: number;
    full_name: string;
    category: string;
    state_code: string;
  }>(
    `SELECT o.id, o.full_name, j.category, TRIM(j.state_code) AS state_code
     FROM officials o
     INNER JOIN jurisdictions j ON j.id = o.jurisdiction_id
     WHERE j.level = 'federal'
       AND j.category IN ('us_senate', 'us_house')`
  );

  const updates: Array<{ id: number; ids: OfficialExternalIds }> = [];
  for (const row of federalRows.rows) {
    if (allowedStates && !allowedStates.has(row.state_code)) continue;
    const normFull = normalizeName(row.full_name);
    let ids = byFull.get(`${row.state_code}|${row.category}|${normFull}`) ?? null;
    if (!ids) {
      const candidates = byLast.get(
        `${row.state_code}|${row.category}|${getLastName(normFull)}`
      );
      if (candidates && candidates.length === 1) {
        ids = candidates[0];
      }
    }
    if (ids) {
      updates.push({ id: row.id, ids });
    }
  }

  let updated = 0;
  const BATCH = 150;
  for (let i = 0; i < updates.length; i += BATCH) {
    const chunk = updates.slice(i, i + BATCH);
    const valuesSql: string[] = [];
    const params: unknown[] = [];
    chunk.forEach((item, idx) => {
      const base = idx * 2;
      valuesSql.push(`($${base + 1}::int, $${base + 2}::jsonb)`);
      params.push(item.id, JSON.stringify(item.ids));
    });
    const r = await client.query(
      `UPDATE officials AS o
       SET external_ids = v.external_ids
       FROM (VALUES ${valuesSql.join(", ")}) AS v(id, external_ids)
       WHERE o.id = v.id`,
      params
    );
    updated += r.rowCount ?? 0;
  }

  console.log(`✓ Federal external IDs synced: ${updated} officials updated`);
  return { updated };
}
