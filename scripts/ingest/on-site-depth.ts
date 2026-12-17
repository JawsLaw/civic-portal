import { inflateRawSync } from "node:zlib";
import type { Client } from "pg";
import { matchesPersonName } from "./incumbency";

const USER_AGENT =
  "CivicLookupPortal/0.1 (https://civic-portal-eta.vercel.app; nonpartisan civic lookup)";

export interface CommitteeEntry {
  name: string;
  role: string | null;
  chamber: string | null;
  url: string | null;
}

/**
 * #5a: Ingest Congressional Committee Assignments for all 535 U.S. Senators & Representatives
 * from the official unitedstates/congress-legislators JSON datasets (free, zero API key).
 */
export async function ingestCongressCommittees(
  client: Client
): Promise<{ membersUpdated: number }> {
  const [commRes, memRes] = await Promise.all([
    fetch("https://unitedstates.github.io/congress-legislators/committees-current.json", {
      headers: { "User-Agent": USER_AGENT },
    }),
    fetch(
      "https://unitedstates.github.io/congress-legislators/committee-membership-current.json",
      { headers: { "User-Agent": USER_AGENT } }
    ),
  ]);
  if (!commRes.ok || !memRes.ok) {
    throw new Error(`Committee dataset fetch failed: ${commRes.status}/${memRes.status}`);
  }

  const committees = (await commRes.json()) as Array<{
    type: string;
    name: string;
    url?: string;
    thomas_id: string;
  }>;
  const memberships = (await memRes.json()) as Record<
    string,
    Array<{ name: string; title?: string; bioguide?: string; rank?: number }>
  >;

  const commById = new Map(committees.map((c) => [c.thomas_id, c]));
  const byBioguide = new Map<string, CommitteeEntry[]>();
  const byName = new Map<string, CommitteeEntry[]>();

  for (const [commId, members] of Object.entries(memberships)) {
    const meta = commById.get(commId);
    if (!meta) continue; // Full standing/select/joint committees only (skip subcommittee sub-IDs)
    const chamber =
      meta.type === "senate"
        ? "U.S. Senate"
        : meta.type === "house"
          ? "U.S. House"
          : "Joint Committee";

    for (const m of members) {
      const entry: CommitteeEntry = {
        name: meta.name,
        role: m.title?.trim() || null,
        chamber,
        url: meta.url?.trim() || null,
      };
      if (m.bioguide) {
        const list = byBioguide.get(m.bioguide) ?? [];
        if (!list.some((x) => x.name === entry.name)) list.push(entry);
        byBioguide.set(m.bioguide, list);
      }
      const normName = m.name.trim().toLowerCase();
      const nList = byName.get(normName) ?? [];
      if (!nList.some((x) => x.name === entry.name)) nList.push(entry);
      byName.set(normName, nList);
    }
  }

  const congressRows = await client.query<{
    id: number;
    full_name: string;
    bioguide: string | null;
  }>(
    `SELECT o.id, o.full_name, o.external_ids->>'bioguide' AS bioguide
     FROM officials o
     JOIN jurisdictions j ON j.id = o.jurisdiction_id
     WHERE j.category IN ('us_senate', 'us_house')
       AND (o.term_start IS NULL OR o.term_start <= CURRENT_DATE)`
  );

  let membersUpdated = 0;
  for (const row of congressRows.rows) {
    let list = row.bioguide ? byBioguide.get(row.bioguide) : undefined;
    if (!list) {
      list = byName.get(row.full_name.trim().toLowerCase());
    }
    if (!list || list.length === 0) continue;

    // Sort Chair / Ranking Member first, then alphabetical
    const sorted = [...list].sort((a, b) => {
      const score = (r: string | null) =>
        !r ? 2 : /chair|ranking/i.test(r) ? 0 : 1;
      return score(a.role) - score(b.role) || a.name.localeCompare(b.name);
    });

    await client.query(
      `UPDATE officials SET committees = $1::jsonb, last_synced_at = NOW() WHERE id = $2`,
      [JSON.stringify(sorted), Number(row.id)]
    );
    membersUpdated++;
  }

  console.log(`✓ #5a Congressional Committees synced: ${membersUpdated} members updated`);
  return { membersUpdated };
}

/**
 * #5b: Sync Sponsored Legislation on-page:
 * - For Congress: uses Congress.gov API (`/v3/member/{bioguide}/sponsored-legislation?limit=8`)
 *   when CONGRESS_API_KEY is available.
 * - For State Legislators: links existing `active_bills` rows matched by `sponsor_name` + state.
 */
export async function ingestSponsoredBills(
  client: Client,
  congressApiKey?: string | null,
  maxFederalMembers = 540
): Promise<{ federalBills: number; stateBills: number }> {
  let federalBills = 0;
  let stateBills = 0;

  // 1. State legislators: match active_bills by sponsor_name within same state
  const stateBillsRows = await client.query<{
    state_code: string;
    bill_number: string;
    title: string;
    latest_action: string | null;
    latest_action_date: Date | string;
    stage: string;
    sponsor_name: string;
    source_url: string | null;
  }>(
    `SELECT TRIM(state_code) AS state_code, bill_number, title, latest_action,
            latest_action_date, stage, sponsor_name, source_url
     FROM active_bills
     WHERE level = 'state' AND sponsor_name IS NOT NULL AND TRIM(sponsor_name) <> ''`
  );

  if (stateBillsRows.rows.length > 0) {
    const stateLegs = await client.query<{
      id: number;
      full_name: string;
      state_code: string;
    }>(
      `SELECT o.id, o.full_name, TRIM(j.state_code) AS state_code
       FROM officials o
       JOIN jurisdictions j ON j.id = o.jurisdiction_id
       WHERE j.category IN ('state_senate', 'state_house')`
    );

    const legsByState = new Map<string, Array<{ id: number; fullName: string }>>();
    for (const l of stateLegs.rows) {
      const list = legsByState.get(l.state_code) ?? [];
      list.push({ id: Number(l.id), fullName: l.full_name });
      legsByState.set(l.state_code, list);
    }

    for (const b of stateBillsRows.rows) {
      const candidates = legsByState.get(b.state_code) ?? [];
      const sponsor = candidates.find((c) => matchesPersonName(c.fullName, b.sponsor_name));
      if (!sponsor) continue;

      const latestDate =
        b.latest_action_date instanceof Date
          ? b.latest_action_date.toISOString().slice(0, 10)
          : String(b.latest_action_date).slice(0, 10);

      await client.query(
        `INSERT INTO sponsored_bills (
           official_id, bill_number, title, latest_action, latest_action_date,
           policy_area, source_url, last_synced_at
         ) VALUES ($1,$2,$3,$4,$5::date,$6,$7,NOW())
         ON CONFLICT (official_id, bill_number) DO UPDATE SET
           title = EXCLUDED.title,
           latest_action = COALESCE(EXCLUDED.latest_action, sponsored_bills.latest_action),
           latest_action_date = COALESCE(EXCLUDED.latest_action_date, sponsored_bills.latest_action_date),
           source_url = COALESCE(EXCLUDED.source_url, sponsored_bills.source_url),
           last_synced_at = NOW()`,
        [
          sponsor.id,
          b.bill_number,
          b.title.slice(0, 320),
          b.latest_action?.slice(0, 240) ?? b.stage,
          latestDate,
          b.stage,
          b.source_url,
        ]
      );
      stateBills++;
    }
  }

  // 2. Federal Congress: Official Congress.gov API (/v3/member/{bioguide}/sponsored-legislation)
  if (congressApiKey) {
    const members = await client.query<{
      id: number;
      bioguide: string;
    }>(
      `SELECT o.id, o.external_ids->>'bioguide' AS bioguide
       FROM officials o
       JOIN jurisdictions j ON j.id = o.jurisdiction_id
       WHERE j.category IN ('us_senate', 'us_house')
         AND o.external_ids->>'bioguide' IS NOT NULL
         AND (o.term_start IS NULL OR o.term_start <= CURRENT_DATE)
         AND NOT EXISTS (
           SELECT 1 FROM sponsored_bills sb WHERE sb.official_id = o.id
         )
       ORDER BY o.id
       LIMIT $1`,
      [maxFederalMembers]
    );

    console.log(
      `Fetching Congress.gov sponsored legislation for ${members.rows.length} federal legislators...`
    );

    for (let i = 0; i < members.rows.length; i += 8) {
      const batch = members.rows.slice(i, i + 8);
      const results = await Promise.all(
        batch.map(async (m) => {
          try {
            const url = `https://api.congress.gov/v3/member/${encodeURIComponent(
              m.bioguide
            )}/sponsored-legislation?limit=8&format=json&api_key=${encodeURIComponent(
              congressApiKey
            )}`;
            const res = await fetch(url, {
              headers: { "User-Agent": USER_AGENT },
              signal: AbortSignal.timeout(12000),
            });
            if (!res.ok) return { officialId: Number(m.id), bills: [] };
            const json = (await res.json()) as {
              sponsoredLegislation?: Array<{
                congress?: number;
                type?: string;
                number?: string;
                title?: string;
                introducedDate?: string;
                latestAction?: { actionDate?: string; text?: string };
                policyArea?: { name?: string };
              }>;
            };
            return {
              officialId: Number(m.id),
              bills: (json.sponsoredLegislation ?? []).filter(
                (b) => b.type && b.number && b.title
              ),
            };
          } catch {
            return { officialId: Number(m.id), bills: [] };
          }
        })
      );

      for (const r of results) {
        for (const b of r.bills.slice(0, 6)) {
          const billNum = `${b.type} ${b.number}`;
          const congress = b.congress ?? 119;
          const slugType =
            b.type === "HR"
              ? "house-bill"
              : b.type === "S"
                ? "senate-bill"
                : b.type === "HRES"
                  ? "house-resolution"
                  : b.type === "SRES"
                    ? "senate-resolution"
                    : b.type === "HJRES"
                      ? "house-joint-resolution"
                      : "senate-joint-resolution";
          const sourceUrl = `https://www.congress.gov/bill/${congress}th-congress/${slugType}/${b.number}`;
          await client.query(
            `INSERT INTO sponsored_bills (
               official_id, bill_number, title, introduced_date,
               latest_action, latest_action_date, policy_area, source_url, last_synced_at
             ) VALUES ($1,$2,$3,$4::date,$5,$6::date,$7,$8,NOW())
             ON CONFLICT (official_id, bill_number) DO UPDATE SET
               title = EXCLUDED.title,
               latest_action = COALESCE(EXCLUDED.latest_action, sponsored_bills.latest_action),
               latest_action_date = COALESCE(EXCLUDED.latest_action_date, sponsored_bills.latest_action_date),
               policy_area = COALESCE(EXCLUDED.policy_area, sponsored_bills.policy_area),
               last_synced_at = NOW()`,
            [
              r.officialId,
              billNum,
              (b.title ?? billNum).slice(0, 320),
              b.introducedDate?.slice(0, 10) ?? null,
              b.latestAction?.text?.slice(0, 240) ?? null,
              b.latestAction?.actionDate?.slice(0, 10) ?? null,
              b.policyArea?.name ?? null,
              sourceUrl,
            ]
          );
          federalBills++;
        }
      }
    }
  }

  console.log(
    `✓ #5b Sponsored Bills synced: ${federalBills} federal bills, ${stateBills} state bills`
  );
  return { federalBills, stateBills };
}

/**
 * #6: Ingest Presidential Executive Orders & Proclamations directly from the official
 * National Archives Federal Register API (free, zero API key).
 */
export async function ingestPresidentialExecutiveOrders(
  client: Client
): Promise<{ ordersUpserted: number }> {
  const presRes = await client.query<{ id: number }>(
    `SELECT o.id
     FROM officials o
     JOIN jurisdictions j ON j.id = o.jurisdiction_id
     WHERE j.category = 'us_president'
     ORDER BY o.id ASC LIMIT 1`
  );
  if (!presRes.rows[0]) {
    console.warn("No us_president official found; skipping Executive Orders sync.");
    return { ordersUpserted: 0 };
  }
  const presidentId = Number(presRes.rows[0].id);

  const url =
    "https://www.federalregister.gov/api/v1/documents.json?conditions[type][]=PRESDOCU&conditions[presidential_document_type][]=executive_order&conditions[publication_date][gte]=2025-01-20&per_page=40&order=newest";
  const res = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) {
    throw new Error(`Federal Register API returned HTTP ${res.status}`);
  }
  const json = (await res.json()) as {
    results?: Array<{
      document_number: string;
      executive_order_number?: string | number | null;
      subtype?: string | null;
      title: string;
      signing_date?: string | null;
      publication_date: string;
      abstract?: string | null;
      html_url: string;
    }>;
  };

  let ordersUpserted = 0;
  for (const doc of json.results ?? []) {
    if (!doc.document_number || !doc.title || !doc.publication_date) continue;
    await client.query(
      `INSERT INTO executive_orders (
         official_id, document_number, executive_order_number, document_type,
         title, signing_date, publication_date, abstract, source_url, last_synced_at
       ) VALUES ($1,$2,$3,$4,$5,$6::date,$7::date,$8,$9,NOW())
       ON CONFLICT (official_id, document_number) DO UPDATE SET
         executive_order_number = COALESCE(EXCLUDED.executive_order_number, executive_orders.executive_order_number),
         title = EXCLUDED.title,
         signing_date = COALESCE(EXCLUDED.signing_date, executive_orders.signing_date),
         abstract = COALESCE(EXCLUDED.abstract, executive_orders.abstract),
         source_url = EXCLUDED.source_url,
         last_synced_at = NOW()`,
      [
        presidentId,
        doc.document_number,
        doc.executive_order_number != null ? String(doc.executive_order_number) : null,
        doc.subtype || "Executive Order",
        doc.title.slice(0, 320),
        doc.signing_date?.slice(0, 10) ?? null,
        doc.publication_date.slice(0, 10),
        doc.abstract?.slice(0, 400) ?? null,
        doc.html_url,
      ]
    );
    ordersUpserted++;
  }

  console.log(`✓ #6 Federal Register Executive Orders synced: ${ordersUpserted}`);
  return { ordersUpserted };
}

/**
 * Minimal zero-dependency ZIP text extractor for single/multi-file Clerk FD archives.
 */
function extractTxtFromZipBuffer(buf: Buffer): string | null {
  let offset = 0;
  while (offset + 30 <= buf.length) {
    if (buf.readUInt32LE(offset) !== 0x04034b50) break;
    const method = buf.readUInt16LE(offset + 8);
    const compSize = buf.readUInt32LE(offset + 18);
    const nameLen = buf.readUInt16LE(offset + 26);
    const extraLen = buf.readUInt16LE(offset + 28);
    const fileName = buf.toString("utf8", offset + 30, offset + 30 + nameLen);
    const dataStart = offset + 30 + nameLen + extraLen;
    // Handle data descriptor (flag bit 3) if compSize is 0 by searching for next PK header
    let actualCompSize = compSize;
    if (actualCompSize === 0) {
      const nextSig = buf.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]), dataStart);
      const nextLocal = buf.indexOf(Buffer.from([0x50, 0x4b, 0x03, 0x04]), dataStart);
      const endPos =
        nextLocal !== -1 && (nextSig === -1 || nextLocal < nextSig)
          ? nextLocal
          : nextSig;
      if (endPos > dataStart) actualCompSize = endPos - dataStart;
    }
    const compData = buf.subarray(dataStart, dataStart + actualCompSize);

    if (/\.txt$/i.test(fileName)) {
      if (method === 0) return compData.toString("utf8");
      if (method === 8) return inflateRawSync(compData).toString("utf8");
    }
    offset = dataStart + actualCompSize;
  }
  return null;
}

function parseUsSlashDate(raw: string): string | null {
  const m = raw.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  return `${m[3]}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`;
}

/**
 * #7: Ingest Official U.S. House Clerk STOCK Act Periodic Transaction Reports (PTRs)
 * directly from `disclosures-clerk.house.gov/public_disc/financial-pdfs/{2025,2026}FD.zip`
 * (primary official government XML/TSV filings with direct PDF links).
 */
export async function ingestHouseStockDisclosures(
  client: Client
): Promise<{ filingsUpserted: number; membersMatched: number }> {
  const houseRows = await client.query<{
    id: number;
    full_name: string;
    state_code: string;
    external_ocd_id: string | null;
  }>(
    `SELECT o.id, o.full_name, TRIM(j.state_code) AS state_code, j.external_ocd_id
     FROM officials o
     JOIN jurisdictions j ON j.id = o.jurisdiction_id
     WHERE j.category = 'us_house'
       AND (o.term_start IS NULL OR o.term_start <= CURRENT_DATE)`
  );

  // Map by State + District (e.g. "CA11", "IL05", "AK00") AND by State for fuzzy name match
  const byStateDist = new Map<string, Array<{ id: number; fullName: string }>>();
  const byState = new Map<string, Array<{ id: number; fullName: string }>>();

  for (const r of houseRows.rows) {
    const cdMatch = r.external_ocd_id?.match(/\/cd:(\d+|at-large)$/i);
    const cdNum = cdMatch
      ? cdMatch[1].toLowerCase() === "at-large"
        ? "00"
        : cdMatch[1].padStart(2, "0")
      : "";
    if (cdNum) {
      const k = `${r.state_code}${cdNum}`;
      const list = byStateDist.get(k) ?? [];
      list.push({ id: Number(r.id), fullName: r.full_name });
      byStateDist.set(k, list);
    }
    const sList = byState.get(r.state_code) ?? [];
    sList.push({ id: Number(r.id), fullName: r.full_name });
    byState.set(r.state_code, sList);
  }

  let filingsUpserted = 0;
  const matchedMemberIds = new Set<number>();

  for (const year of [2026, 2025]) {
    const zipUrl = `https://disclosures-clerk.house.gov/public_disc/financial-pdfs/${year}FD.zip`;
    try {
      const res = await fetch(zipUrl, {
        headers: { "User-Agent": USER_AGENT },
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) continue;
      const buf = Buffer.from(await res.arrayBuffer());
      const txt = extractTxtFromZipBuffer(buf);
      if (!txt) continue;

      const lines = txt.split(/\r?\n/).filter((l) => l.trim().length > 0);
      if (lines.length < 2) continue;
      const headers = lines[0].replace(/^\uFEFF/, "").split("\t").map((h) => h.trim());
      const lastIdx = headers.indexOf("Last");
      const firstIdx = headers.indexOf("First");
      const typeIdx = headers.indexOf("FilingType");
      const stateDstIdx = headers.indexOf("StateDst");
      const dateIdx = headers.indexOf("FilingDate");
      const docIdx = headers.indexOf("DocID");

      if (lastIdx < 0 || typeIdx < 0 || docIdx < 0) continue;

      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i].split("\t");
        const filingType = (cols[typeIdx] ?? "").trim().toUpperCase();
        // 'P' = STOCK Act Periodic Transaction Report (securities trades)
        if (filingType !== "P") continue;

        const last = (cols[lastIdx] ?? "").trim();
        const first = (cols[firstIdx] ?? "").trim();
        const stateDst = (cols[stateDstIdx] ?? "").trim().toUpperCase();
        const filingDate = parseUsSlashDate(cols[dateIdx] ?? "");
        const docId = (cols[docIdx] ?? "").trim();
        if (!last || !filingDate || !docId) continue;

        const fullName = `${first} ${last}`.trim();
        const distCandidates = byStateDist.get(stateDst) ?? [];
        const stateCandidates = stateDst.length >= 2 ? (byState.get(stateDst.slice(0, 2)) ?? []) : [];

        const match =
          distCandidates.find((c) => matchesPersonName(c.fullName, fullName)) ??
          stateCandidates.find((c) => matchesPersonName(c.fullName, fullName));
        if (!match) continue;

        const sourceUrl = `https://disclosures-clerk.house.gov/public_disc/ptr-pdfs/${year}/${encodeURIComponent(
          docId
        )}.pdf`;

        await client.query(
          `INSERT INTO stock_disclosures (
             official_id, chamber, entry_key, filing_id, filing_date,
             asset_description, transaction_type, source_url, last_synced_at
           ) VALUES ($1, 'House', $2, $3, $4::date, $5, 'PTR Filing', $6, NOW())
           ON CONFLICT (official_id, entry_key) DO UPDATE SET
             filing_date = EXCLUDED.filing_date,
             source_url = EXCLUDED.source_url,
             last_synced_at = NOW()`,
          [
            match.id,
            `house-ptr-${year}-${docId}`,
            docId,
            filingDate,
            `STOCK Act Periodic Transaction Report (Filing #${docId})`,
            sourceUrl,
          ]
        );
        filingsUpserted++;
        matchedMemberIds.add(match.id);
      }
    } catch (err) {
      console.warn(`  Warning: House Clerk ${year}FD.zip skipped:`, (err as Error).message);
    }
  }

  console.log(
    `✓ #7 Official House STOCK Act PTRs synced: ${filingsUpserted} filings across ${matchedMemberIds.size} Representatives`
  );
  return { filingsUpserted, membersMatched: matchedMemberIds.size };
}
