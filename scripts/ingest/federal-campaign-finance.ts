import { inflateRawSync } from "node:zlib";
import type { Client } from "pg";

interface FecWeballRow {
  cycle: number;
  candId: string;
  candName: string;
  office: "H" | "S" | "P";
  stateCode: string;
  district: string;
  totalReceipts: number;
  totalDisbursements: number;
  cashOnHand: number;
  individualContributions: number;
  pacContributions: number;
  partyContributions: number;
  candidateSelfFunding: number;
  debtsOwed: number;
  coverageEndDate: string | null;
}

interface CongressLegislatorFecEntry {
  id?: {
    fec?: string[];
  };
  name?: {
    first?: string;
    last?: string;
    official_full?: string;
  };
  terms?: Array<{
    type?: "sen" | "rep";
    state?: string;
    district?: number;
  }>;
}

function extractSingleZipEntryText(buf: Buffer): string {
  let eocdOffset = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (
      buf[i] === 0x50 &&
      buf[i + 1] === 0x4b &&
      buf[i + 2] === 0x05 &&
      buf[i + 3] === 0x06
    ) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) {
    throw new Error("Invalid FEC ZIP archive: EOCD marker not found");
  }

  const cdOffset = buf.readUInt32LE(eocdOffset + 16);
  if (buf.readUInt32LE(cdOffset) !== 0x02014b50) {
    throw new Error("Invalid FEC ZIP archive: Central Directory header mismatch");
  }

  const compressionMethod = buf.readUInt16LE(cdOffset + 10);
  const compressedSize = buf.readUInt32LE(cdOffset + 20);
  const localHeaderOffset = buf.readUInt32LE(cdOffset + 42);

  const nameLen = buf.readUInt16LE(localHeaderOffset + 26);
  const extraLen = buf.readUInt16LE(localHeaderOffset + 28);
  const dataStart = localHeaderOffset + 30 + nameLen + extraLen;
  const compressed = buf.subarray(dataStart, dataStart + compressedSize);

  if (compressionMethod === 0) return compressed.toString("utf8");
  if (compressionMethod === 8) return inflateRawSync(compressed).toString("utf8");
  throw new Error(`Unsupported ZIP compression method: ${compressionMethod}`);
}

function parseMoney(raw: string | undefined): number {
  if (!raw) return 0;
  const n = Number.parseFloat(raw.trim());
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

function parseFecDate(raw: string | undefined): string | null {
  const s = (raw ?? "").trim();
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s);
  if (!match) return null;
  const [, mm, dd, yyyy] = match;
  const month = Number(mm);
  const day = Number(dd);
  const year = Number(yyyy);
  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 2000) return null;
  return `${yyyy}-${mm}-${dd}`;
}

function normalizeNameToken(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\b(jr|sr|ii|iii|iv|v|mr|mrs|ms|dr|hon|sen|rep)\b\.?/g, " ")
    .replace(/[^a-z\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function splitOfficialName(fullName: string): { first: string; last: string } {
  const norm = normalizeNameToken(fullName);
  const parts = norm.split(" ").filter(Boolean);
  if (parts.length === 0) return { first: "", last: "" };
  if (parts.length === 1) return { first: parts[0], last: parts[0] };
  return {
    first: parts[0],
    last: parts[parts.length - 1],
  };
}

function splitFecName(fecName: string): { first: string; last: string } {
  const [rawLast, rawRest] = fecName.split(",");
  const lastParts = normalizeNameToken(rawLast ?? "").split(" ").filter(Boolean);
  const restParts = normalizeNameToken(rawRest ?? "").split(" ").filter(Boolean);
  return {
    last: lastParts[lastParts.length - 1] ?? "",
    first: restParts[0] ?? "",
  };
}

function extractDistrictFromOcdId(ocdId: string | null): string {
  if (!ocdId) return "00";
  const m = /\/cd:(\d+|at-large)$/i.exec(ocdId);
  if (!m) return "00";
  if (m[1].toLowerCase() === "at-large") return "00";
  return m[1].padStart(2, "0");
}

async function fetchFecWeballCycle(cycle: number): Promise<FecWeballRow[]> {
  const yy = String(cycle).slice(-2);
  const url = `https://www.fec.gov/files/bulk-downloads/${cycle}/weball${yy}.zip`;
  console.log(`Fetching official FEC All-Candidates Summary (${cycle}) from ${url}...`);

  const res = await fetch(url, {
    headers: { "User-Agent": "civic-portal-prealpha-ingest/0.1" },
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch FEC weball${yy}.zip: HTTP ${res.status}`);
  }

  const buf = Buffer.from(await res.arrayBuffer());
  const text = extractSingleZipEntryText(buf);
  const lines = text.split(/\r?\n/);

  const rows: FecWeballRow[] = [];
  for (const line of lines) {
    if (!line.trim()) continue;
    const cols = line.split("|");
    if (cols.length < 28) continue;

    const candId = (cols[0] ?? "").trim().toUpperCase();
    const officeChar = candId.charAt(0);
    if (officeChar !== "H" && officeChar !== "S") continue;

    const stateCode = (cols[18] ?? "").trim().toUpperCase();
    if (!/^[A-Z]{2}$/.test(stateCode)) continue;

    const districtRaw = (cols[19] ?? "").trim();
    const district = districtRaw ? districtRaw.padStart(2, "0") : "00";

    const candContrib = parseMoney(cols[11]);
    const candLoans = parseMoney(cols[12]);

    rows.push({
      cycle,
      candId,
      candName: (cols[1] ?? "").trim(),
      office: officeChar,
      stateCode,
      district,
      totalReceipts: parseMoney(cols[5]),
      totalDisbursements: parseMoney(cols[7]),
      cashOnHand: parseMoney(cols[10]),
      individualContributions: parseMoney(cols[17]),
      pacContributions: parseMoney(cols[25]),
      partyContributions: parseMoney(cols[26]),
      candidateSelfFunding: Math.round((candContrib + candLoans) * 100) / 100,
      debtsOwed: parseMoney(cols[16]),
      coverageEndDate: parseFecDate(cols[27]),
    });
  }

  return rows;
}

async function fetchCongressFecIdMap(): Promise<Map<string, string[]>> {
  const url =
    "https://unitedstates.github.io/congress-legislators/legislators-current.json";
  const res = await fetch(url, {
    headers: { "User-Agent": "civic-portal-prealpha-ingest/0.1" },
  });
  if (!res.ok) {
    console.warn(`Warning: could not fetch legislators-current.json (HTTP ${res.status}); falling back to name/district match.`);
    return new Map();
  }

  const entries = (await res.json()) as CongressLegislatorFecEntry[];
  const fecByKey = new Map<string, string[]>();

  for (const entry of entries) {
    const fecIds = (entry.id?.fec ?? [])
      .map((id) => id.trim().toUpperCase())
      .filter(Boolean);
    if (fecIds.length === 0) continue;

    const latest = entry.terms?.[entry.terms.length - 1];
    if (!latest?.state || !latest?.type) continue;

    const state = latest.state.toUpperCase();
    const office = latest.type === "sen" ? "S" : "H";
    const full =
      entry.name?.official_full?.trim() ||
      `${entry.name?.first ?? ""} ${entry.name?.last ?? ""}`.trim();
    const normFull = normalizeNameToken(full);
    const normLast = normalizeNameToken(entry.name?.last ?? "");

    if (normFull) {
      fecByKey.set(`${state}|${office}|full:${normFull}`, fecIds);
    }
    if (normLast) {
      const k = `${state}|${office}|last:${normLast}`;
      const existing = fecByKey.get(k);
      fecByKey.set(k, existing ? Array.from(new Set([...existing, ...fecIds])) : fecIds);
    }
  }

  return fecByKey;
}

function matchBestFecRow(
  official: {
    full_name: string;
    state_code: string;
    office: "H" | "S";
    district: string;
  },
  knownFecIds: string[],
  byCandId: Map<string, FecWeballRow>,
  byStateOffice: Map<string, FecWeballRow[]>
): FecWeballRow | null {
  // 1. Exact official FEC Candidate ID match (preferred — zero ambiguity)
  if (knownFecIds.length > 0) {
    const exactMatches: FecWeballRow[] = [];
    for (const id of knownFecIds) {
      const hit = byCandId.get(id);
      if (hit && hit.office === official.office) {
        exactMatches.push(hit);
      }
    }
    if (exactMatches.length > 0) {
      exactMatches.sort((a, b) => b.totalReceipts - a.totalReceipts);
      return exactMatches[0];
    }
  }

  // 2. Deterministic fallback by (state, office, district) + name (covers incoming 120th Congress)
  const pool = byStateOffice.get(`${official.state_code}|${official.office}`) ?? [];
  if (pool.length === 0) return null;

  const { first: offFirst, last: offLast } = splitOfficialName(official.full_name);
  if (!offLast) return null;

  const candidates = pool.filter((row) => {
    if (official.office === "H" && row.district !== official.district) {
      return false;
    }
    const { first: fecFirst, last: fecLast } = splitFecName(row.candName);
    if (!fecLast) return false;

    const lastMatches =
      fecLast === offLast ||
      (offLast.length >= 4 &&
        normalizeNameToken(row.candName.split(",")[0] ?? "").includes(offLast));
    if (!lastMatches) return false;

    if (!offFirst || !fecFirst) return true;
    return (
      fecFirst === offFirst ||
      (offFirst.length >= 3 && fecFirst.startsWith(offFirst.slice(0, 3))) ||
      (fecFirst.length >= 3 && offFirst.startsWith(fecFirst.slice(0, 3))) ||
      fecFirst[0] === offFirst[0]
    );
  });

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.totalReceipts - a.totalReceipts);
  return candidates[0];
}

export async function ingestFederalCampaignFinance(
  client: Client,
  allowedStates: Set<string> | null = null
): Promise<{ matchedOfficials: number; cycleRowsUpserted: number }> {
  // Ensure public campaign_finance table exists
  await client.query(`
    CREATE TABLE IF NOT EXISTS campaign_finance (
      id SERIAL PRIMARY KEY,
      official_id INT NOT NULL REFERENCES officials(id) ON DELETE CASCADE,
      cycle INT NOT NULL,
      fec_candidate_id TEXT NOT NULL,
      total_receipts NUMERIC(14,2) NOT NULL DEFAULT 0,
      total_disbursements NUMERIC(14,2) NOT NULL DEFAULT 0,
      cash_on_hand NUMERIC(14,2) NOT NULL DEFAULT 0,
      individual_contributions NUMERIC(14,2) NOT NULL DEFAULT 0,
      pac_contributions NUMERIC(14,2) NOT NULL DEFAULT 0,
      party_contributions NUMERIC(14,2) NOT NULL DEFAULT 0,
      candidate_self_funding NUMERIC(14,2) NOT NULL DEFAULT 0,
      debts_owed NUMERIC(14,2) NOT NULL DEFAULT 0,
      coverage_end_date DATE,
      source_url TEXT NOT NULL,
      last_synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (official_id, cycle)
    );
    CREATE INDEX IF NOT EXISTS idx_campaign_finance_official_id
      ON campaign_finance(official_id, cycle DESC);
  `);

  const [fecIdMap, rows2026, rows2024] = await Promise.all([
    fetchCongressFecIdMap(),
    fetchFecWeballCycle(2026),
    fetchFecWeballCycle(2024),
  ]);

  const cycleIndexes = [
    { cycle: 2026, rows: rows2026 },
    { cycle: 2024, rows: rows2024 },
  ].map(({ cycle, rows }) => {
    const byCandId = new Map<string, FecWeballRow>();
    const byStateOffice = new Map<string, FecWeballRow[]>();
    for (const r of rows) {
      byCandId.set(r.candId, r);
      const key = `${r.stateCode}|${r.office}`;
      const list = byStateOffice.get(key) ?? [];
      list.push(r);
      byStateOffice.set(key, list);
    }
    return { cycle, byCandId, byStateOffice };
  });

  const officialsRes = await client.query<{
    id: number;
    full_name: string;
    category: string;
    state_code: string;
    external_ocd_id: string | null;
  }>(
    `SELECT
       o.id,
       o.full_name,
       j.category,
       TRIM(j.state_code) AS state_code,
       j.external_ocd_id
     FROM officials o
     INNER JOIN jurisdictions j ON j.id = o.jurisdiction_id
     WHERE j.level = 'federal'
       AND j.category IN ('us_senate', 'us_house')
     ORDER BY o.id`
  );

  const matchedOfficialIds = new Set<number>();
  let cycleRowsUpserted = 0;

  for (const off of officialsRes.rows) {
    if (allowedStates && !allowedStates.has(off.state_code)) continue;

    const office: "H" | "S" = off.category === "us_senate" ? "S" : "H";
    const district =
      office === "S" ? "00" : extractDistrictFromOcdId(off.external_ocd_id);
    const normFull = normalizeNameToken(off.full_name);
    const { last: normLast } = splitOfficialName(off.full_name);

    const knownFecIds =
      fecIdMap.get(`${off.state_code}|${office}|full:${normFull}`) ??
      fecIdMap.get(`${off.state_code}|${office}|last:${normLast}`) ??
      [];

    for (const idx of cycleIndexes) {
      const match = matchBestFecRow(
        {
          full_name: off.full_name,
          state_code: off.state_code,
          office,
          district,
        },
        knownFecIds,
        idx.byCandId,
        idx.byStateOffice
      );
      if (!match) continue;

      // Skip totally empty zero-activity stub filings unless no other cycle exists
      const hasActivity =
        match.totalReceipts > 0 ||
        match.totalDisbursements > 0 ||
        match.cashOnHand > 0;
      if (!hasActivity && idx.cycle === 2024 && matchedOfficialIds.has(off.id)) {
        continue;
      }

      const sourceUrl = `https://www.fec.gov/data/candidate/${encodeURIComponent(
        match.candId
      )}/?cycle=${idx.cycle}`;

      await client.query(
        `INSERT INTO campaign_finance (
           official_id, cycle, fec_candidate_id,
           total_receipts, total_disbursements, cash_on_hand,
           individual_contributions, pac_contributions, party_contributions,
           candidate_self_funding, debts_owed, coverage_end_date,
           source_url, last_synced_at
         ) VALUES (
           $1, $2, $3,
           $4, $5, $6,
           $7, $8, $9,
           $10, $11, $12,
           $13, NOW()
         )
         ON CONFLICT (official_id, cycle) DO UPDATE SET
           fec_candidate_id = EXCLUDED.fec_candidate_id,
           total_receipts = EXCLUDED.total_receipts,
           total_disbursements = EXCLUDED.total_disbursements,
           cash_on_hand = EXCLUDED.cash_on_hand,
           individual_contributions = EXCLUDED.individual_contributions,
           pac_contributions = EXCLUDED.pac_contributions,
           party_contributions = EXCLUDED.party_contributions,
           candidate_self_funding = EXCLUDED.candidate_self_funding,
           debts_owed = EXCLUDED.debts_owed,
           coverage_end_date = EXCLUDED.coverage_end_date,
           source_url = EXCLUDED.source_url,
           last_synced_at = NOW()`,
        [
          off.id,
          idx.cycle,
          match.candId,
          match.totalReceipts,
          match.totalDisbursements,
          match.cashOnHand,
          match.individualContributions,
          match.pacContributions,
          match.partyContributions,
          match.candidateSelfFunding,
          match.debtsOwed,
          match.coverageEndDate,
          sourceUrl,
        ]
      );

      matchedOfficialIds.add(off.id);
      cycleRowsUpserted++;
    }
  }

  console.log(
    `✓ FEC campaign finance synced: ${matchedOfficialIds.size} federal officials matched, ${cycleRowsUpserted} cycle summary rows upserted`
  );

  return {
    matchedOfficials: matchedOfficialIds.size,
    cycleRowsUpserted,
  };
}
