import { inflateRawSync } from "node:zlib";
import type { Client } from "pg";

export const AIPAC_FEC_COMMITTEE_IDS = new Set([
  "C00797670", // American Israel Public Affairs Committee Political Action Committee (AIPAC PAC)
  "C00799031", // United Democracy Project (AIPAC-affiliated Super PAC)
]);

// Supporting committee-to-candidate FEC transaction types only.
// Explicitly EXCLUDES 24A (opposing IE) and 24N (communication cost against).
const SUPPORTING_TX_TYPES = new Set(["24K", "24E", "24F", "24C", "24Z"]);

const ACRONYMS = new Set([
  "PAC",
  "AIPAC",
  "USA",
  "US",
  "U.S.",
  "AFL-CIO",
  "SEIU",
  "IBEW",
  "UAW",
  "NEA",
  "AFT",
  "NRA",
  "AFSCME",
  "UFCW",
  "LIUNA",
  "CWA",
  "NAHB",
  "NAR",
  "AMA",
  "AHA",
  "ABA",
  "NFIB",
  "AARP",
  "LLC",
  "LLP",
  "INC",
  "CORP",
  "CO",
  "DCCC",
  "NRCC",
  "DSCC",
  "NRSC",
  "DNC",
  "RNC",
  "GOP",
  "UDP",
  "LCV",
  "EMILY",
  "UPS",
  "AT&T",
  "CVS",
  "UPSPAC",
]);

const LOWER_WORDS = new Set(["of", "the", "and", "for", "in", "to", "a", "an", "on", "at", "by"]);

function formatCommitteeName(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, " ");
  if (!cleaned) return "Registered Federal Committee";
  return cleaned
    .split(" ")
    .map((word, idx) => {
      const bare = word.replace(/[^A-Za-z0-9&.-]/g, "").toUpperCase();
      if (ACRONYMS.has(bare) || (bare.length <= 4 && bare.endsWith("PAC"))) {
        return word.toUpperCase();
      }
      const lower = word.toLowerCase();
      if (idx > 0 && LOWER_WORDS.has(lower)) {
        return lower;
      }
      return lower.replace(/(^|[-/(])([a-z])/g, (_, sep, ch) => `${sep}${ch.toUpperCase()}`);
    })
    .join(" ");
}

function unzipSingleText(buf: Buffer): string {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (
      buf[i] === 0x50 &&
      buf[i + 1] === 0x4b &&
      buf[i + 2] === 0x05 &&
      buf[i + 3] === 0x06
    ) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("Invalid FEC ZIP archive: EOCD not found");

  const cdOff = buf.readUInt32LE(eocd + 16);
  if (buf.readUInt32LE(cdOff) !== 0x02014b50) {
    throw new Error("Invalid FEC ZIP archive: Central Directory header mismatch");
  }
  const method = buf.readUInt16LE(cdOff + 10);
  const compSize = buf.readUInt32LE(cdOff + 20);
  const localOff = buf.readUInt32LE(cdOff + 42);
  const nameLen = buf.readUInt16LE(localOff + 26);
  const extraLen = buf.readUInt16LE(localOff + 28);
  const start = localOff + 30 + nameLen + extraLen;
  const comp = buf.subarray(start, start + compSize);

  if (method === 0) return comp.toString("utf8");
  if (method === 8) return inflateRawSync(comp).toString("utf8");
  throw new Error(`Unsupported ZIP compression method: ${method}`);
}

async function fetchCommitteeNameMap(cycles: number[]): Promise<Map<string, string>> {
  const names = new Map<string, string>();
  for (const cycle of cycles) {
    const yy = String(cycle).slice(-2);
    const url = `https://www.fec.gov/files/bulk-downloads/${cycle}/cm${yy}.zip`;
    console.log(`Fetching FEC Committee Master (${cycle}) from ${url}...`);
    const res = await fetch(url, {
      headers: { "User-Agent": "civic-portal-prealpha-ingest/0.1" },
    });
    if (!res.ok) {
      console.warn(`Warning: failed to fetch cm${yy}.zip (HTTP ${res.status})`);
      continue;
    }
    const text = unzipSingleText(Buffer.from(await res.arrayBuffer()));
    for (const line of text.split(/\r?\n/)) {
      if (!line) continue;
      const idx1 = line.indexOf("|");
      if (idx1 < 0) continue;
      const idx2 = line.indexOf("|", idx1 + 1);
      if (idx2 < 0) continue;
      const cmteId = line.slice(0, idx1).trim().toUpperCase();
      const cmteName = line.slice(idx1 + 1, idx2).trim();
      if (cmteId && cmteName && !names.has(cmteId)) {
        names.set(cmteId, formatCommitteeName(cmteName));
      }
    }
  }
  return names;
}

export async function ingestFederalPacContributions(
  client: Client
): Promise<{
  officialsWithPacs: number;
  pacRowsUpserted: number;
  officialsWithAipacFec: number;
}> {
  await client.query(`
    CREATE TABLE IF NOT EXISTS campaign_finance_pacs (
      id SERIAL PRIMARY KEY,
      official_id INT NOT NULL REFERENCES officials(id) ON DELETE CASCADE,
      committee_id TEXT NOT NULL,
      committee_name TEXT NOT NULL,
      total_amount NUMERIC(14,2) NOT NULL DEFAULT 0,
      cycle_range TEXT NOT NULL DEFAULT '2024–2026',
      source_url TEXT NOT NULL,
      last_synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (official_id, committee_id)
    );
    CREATE INDEX IF NOT EXISTS idx_campaign_finance_pacs_official
      ON campaign_finance_pacs(official_id, total_amount DESC);
  `);

  // Map every matched official's FEC candidate ID(s) -> official_id
  const cfRes = await client.query<{
    official_id: number;
    fec_candidate_id: string;
  }>(`SELECT DISTINCT official_id, UPPER(TRIM(fec_candidate_id)) AS fec_candidate_id FROM campaign_finance`);

  const officialByCandId = new Map<string, number>();
  for (const row of cfRes.rows) {
    officialByCandId.set(row.fec_candidate_id, Number(row.official_id));
  }

  if (officialByCandId.size === 0) {
    console.log("No FEC candidate IDs in campaign_finance yet; skipping PAC ingestion.");
    return { officialsWithPacs: 0, pacRowsUpserted: 0, officialsWithAipacFec: 0 };
  }

  // Fetch Committee Master names (2026 first so most recent official names take precedence)
  const committeeNames = await fetchCommitteeNameMap([2026, 2024]);

  // Accumulate net supporting contributions per (official_id -> committee_id -> amount)
  const totalsByOfficial = new Map<number, Map<string, number>>();

  for (const cycle of [2026, 2024]) {
    const yy = String(cycle).slice(-2);
    const url = `https://www.fec.gov/files/bulk-downloads/${cycle}/pas2${yy}.zip`;
    console.log(`Fetching FEC Committee-to-Candidate filings (${cycle}) from ${url}...`);
    const res = await fetch(url, {
      headers: { "User-Agent": "civic-portal-prealpha-ingest/0.1" },
    });
    if (!res.ok) {
      throw new Error(`Failed to fetch pas2${yy}.zip: HTTP ${res.status}`);
    }

    const text = unzipSingleText(Buffer.from(await res.arrayBuffer()));
    const lines = text.split(/\r?\n/);

    for (const line of lines) {
      if (!line) continue;
      const cols = line.split("|");
      if (cols.length < 17) continue;

      const txType = (cols[5] ?? "").trim().toUpperCase();
      if (!SUPPORTING_TX_TYPES.has(txType)) continue;

      // Skip memo entries that duplicate itemized amounts
      if ((cols[19] ?? "").trim().toUpperCase() === "X") continue;

      const candId = (cols[16] ?? "").trim().toUpperCase();
      if (!candId) continue;

      const officialId = officialByCandId.get(candId);
      if (officialId == null) continue;

      const cmteId = (cols[0] ?? "").trim().toUpperCase();
      if (!cmteId) continue;

      const amt = Number.parseFloat((cols[14] ?? "").trim());
      if (!Number.isFinite(amt) || amt === 0) continue;

      let byCmte = totalsByOfficial.get(officialId);
      if (!byCmte) {
        byCmte = new Map<string, number>();
        totalsByOfficial.set(officialId, byCmte);
      }
      byCmte.set(cmteId, (byCmte.get(cmteId) ?? 0) + amt);
    }
  }

  // Build top 8 PACs per official + any positive AIPAC/UDP row
  const rowsToInsert: Array<{
    officialId: number;
    committeeId: string;
    committeeName: string;
    totalAmount: number;
    sourceUrl: string;
  }> = [];

  const aipacOfficials = new Set<number>();

  for (const [officialId, byCmte] of totalsByOfficial.entries()) {
    const positive = Array.from(byCmte.entries())
      .map(([cmteId, rawSum]) => ({
        cmteId,
        amount: Math.round(rawSum * 100) / 100,
      }))
      .filter((x) => x.amount > 0)
      .sort((a, b) => b.amount - a.amount);

    const selectedIds = new Set<string>();
    const chosen: Array<{ cmteId: string; amount: number }> = [];

    for (const item of positive.slice(0, 8)) {
      selectedIds.add(item.cmteId);
      chosen.push(item);
    }

    for (const item of positive) {
      if (AIPAC_FEC_COMMITTEE_IDS.has(item.cmteId)) {
        aipacOfficials.add(officialId);
        if (!selectedIds.has(item.cmteId)) {
          selectedIds.add(item.cmteId);
          chosen.push(item);
        }
      }
    }

    for (const item of chosen) {
      const name =
        committeeNames.get(item.cmteId) ??
        (item.cmteId === "C00797670"
          ? "American Israel Public Affairs Committee PAC (AIPAC PAC)"
          : item.cmteId === "C00799031"
            ? "United Democracy Project"
            : `FEC Committee ${item.cmteId}`);
      rowsToInsert.push({
        officialId,
        committeeId: item.cmteId,
        committeeName: name,
        totalAmount: item.amount,
        sourceUrl: `https://www.fec.gov/data/committee/${encodeURIComponent(item.cmteId)}/`,
      });
    }
  }

  // Refresh table cleanly inside a transaction
  await client.query("BEGIN");
  try {
    await client.query("TRUNCATE TABLE campaign_finance_pacs RESTART IDENTITY");

    const BATCH = 200;
    for (let i = 0; i < rowsToInsert.length; i += BATCH) {
      const chunk = rowsToInsert.slice(i, i + BATCH);
      const valuesSql: string[] = [];
      const params: unknown[] = [];

      chunk.forEach((r, idx) => {
        const base = idx * 5;
        valuesSql.push(
          `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, '2024–2026', $${base + 5}, NOW())`
        );
        params.push(
          r.officialId,
          r.committeeId,
          r.committeeName,
          r.totalAmount,
          r.sourceUrl
        );
      });

      await client.query(
        `INSERT INTO campaign_finance_pacs (
           official_id, committee_id, committee_name, total_amount,
           cycle_range, source_url, last_synced_at
         ) VALUES ${valuesSql.join(", ")}`,
        params
      );
    }
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  }

  console.log(
    `✓ FEC PAC contributions synced: ${totalsByOfficial.size} officials with PAC filings, ${rowsToInsert.length} top PAC rows stored, ${aipacOfficials.size} officials with 2024–2026 AIPAC PAC / UDP filings`
  );

  return {
    officialsWithPacs: totalsByOfficial.size,
    pacRowsUpserted: rowsToInsert.length,
    officialsWithAipacFec: aipacOfficials.size,
  };
}
