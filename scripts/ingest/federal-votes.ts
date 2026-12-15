import type { Client } from "pg";

/**
 * Ingests substantive 119th Congress (2025–2026) legislative roll-call votes
 * directly from official U.S. Senate XML (`senate.gov`) and U.S. House Clerk XML (`clerk.house.gov`).
 * Prioritizes final-passage votes and cross-chamber bills (voted on in BOTH House and Senate)
 * so voters can cross-reference and compare representatives across chambers.
 */

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/\s+/g, " ")
    .trim();
}

function xmlTag(xml: string, tag: string): string {
  const m = xml.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "i"));
  return m ? decodeXmlEntities(m[1]) : "";
}

export function normalizeBillNumber(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, " ");
  return cleaned
    .replace(/^H\.?\s*R\.?\s+/i, "H.R. ")
    .replace(/^S\.?\s+(\d)/i, "S. $1")
    .replace(/^H\.?\s*J\.?\s*RES\.?\s+/i, "H.J.Res. ")
    .replace(/^S\.?\s*J\.?\s*RES\.?\s+/i, "S.J.Res. ")
    .replace(/^H\.?\s*CON\.?\s*RES\.?\s+/i, "H.Con.Res. ")
    .replace(/^S\.?\s*CON\.?\s*RES\.?\s+/i, "S.Con.Res. ")
    .replace(/^H\.?\s*RES\.?\s+/i, "H.Res. ")
    .replace(/^S\.?\s*RES\.?\s+/i, "S.Res. ");
}

function normalizePosition(
  raw: string
): "yea" | "nay" | "present" | "not_voting" | "abstain" {
  const v = raw.trim().toLowerCase();
  if (v === "yea" || v === "aye") return "yea";
  if (v === "nay" || v === "no") return "nay";
  if (v === "present") return "present";
  if (v === "abstain") return "abstain";
  return "not_voting";
}

function parseMonthNameDate(raw: string): string | null {
  const months: Record<string, string> = {
    jan: "01", january: "01",
    feb: "02", february: "02",
    mar: "03", march: "03",
    apr: "04", april: "04",
    may: "05",
    jun: "06", june: "06",
    jul: "07", july: "07",
    aug: "08", august: "08",
    sep: "09", sept: "09", september: "09",
    oct: "10", october: "10",
    nov: "11", november: "11",
    dec: "12", december: "12",
  };

  const m1 = raw.match(/([A-Za-z]+)\s+(\d{1,2}),\s*(\d{4})/);
  if (m1) {
    const mon = months[m1[1].toLowerCase()];
    if (mon) return `${m1[3]}-${mon}-${m1[2].padStart(2, "0")}`;
  }

  const m2 = raw.match(/(\d{1,2})-([A-Za-z]+)-(\d{4})/);
  if (m2) {
    const mon = months[m2[2].toLowerCase()];
    if (mon) return `${m2[3]}-${mon}-${m2[1].padStart(2, "0")}`;
  }

  return null;
}

function normalizeToken(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z\s]/g, " ")
    .replace(/\b(jr|sr|ii|iii|iv)\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function getLastName(fullName: string): string {
  const parts = normalizeToken(fullName).split(" ").filter(Boolean);
  return parts[parts.length - 1] ?? "";
}

function getFirstName(fullName: string): string {
  const parts = normalizeToken(fullName).split(" ").filter(Boolean);
  return parts[0] ?? "";
}

interface OfficialLookupEntry {
  officialId: number;
  jurisdictionId: number;
  stateCode: string;
  fullName: string;
  lastName: string;
  firstName: string;
}

function matchMember(
  byState: Map<string, OfficialLookupEntry[]>,
  stateCode: string,
  lastNameRaw: string,
  firstNameRaw?: string
): OfficialLookupEntry | null {
  const candidates = byState.get(stateCode.toUpperCase());
  if (!candidates || candidates.length === 0) return null;

  const cleanedLast = normalizeToken(
    lastNameRaw.replace(/\([A-Z]{2}\)/g, "").split(",")[0]
  );
  const lastParts = cleanedLast.split(" ").filter(Boolean);
  const targetLast = lastParts[lastParts.length - 1] ?? "";

  const matches = candidates.filter(
    (c) =>
      c.lastName === targetLast ||
      normalizeToken(c.fullName).endsWith(cleanedLast)
  );
  if (matches.length === 1) return matches[0];
  if (matches.length > 1) {
    const hintFirst = normalizeToken(
      firstNameRaw ||
        (lastNameRaw.includes(",") ? lastNameRaw.split(",")[1] : "")
    );
    if (hintFirst) {
      const firstPrefix = hintFirst.slice(0, 3);
      const exact = matches.find(
        (m) =>
          m.firstName === hintFirst ||
          m.firstName.startsWith(firstPrefix) ||
          hintFirst.startsWith(m.firstName.slice(0, 3))
      );
      if (exact) return exact;
    }
    return matches[0];
  }
  return null;
}

async function findLatestHouseRollNumber(year: number): Promise<number> {
  const exists = async (num: number): Promise<boolean> => {
    const padded = String(num).padStart(3, "0");
    try {
      const res = await fetch(
        `https://clerk.house.gov/evs/${year}/roll${padded}.xml`,
        {
          method: "GET",
          headers: { "User-Agent": "civic-portal-prealpha-ingest/0.1" },
        }
      );
      if (!res.ok) return false;
      const text = await res.text();
      return text.includes("<rollcall-vote>");
    } catch {
      return false;
    }
  };

  if (!(await exists(1))) return 0;

  let lo = 1;
  let hi = 2;
  while (hi <= 1024 && (await exists(hi))) {
    lo = hi;
    hi *= 2;
  }
  while (lo + 1 < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (await exists(mid)) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return lo;
}

function isFinalPassageQuestion(question: string): boolean {
  return /on passage|on the joint resolution|on the concurrent resolution|on agreeing to the resolution|suspend the rules and pass|on the conference report|concur in the senate/i.test(
    question
  );
}

export async function ingestFederalRollCallVotes(
  client: Client,
  limitPerChamber = 60
): Promise<{ billsInserted: number; votesInserted: number; crossChamberBills: number }> {
  // Ensure performance indexes exist on Neon
  await client.query(`
    CREATE INDEX IF NOT EXISTS idx_bills_and_votes_bill_number ON bills_and_votes(bill_number);
    CREATE INDEX IF NOT EXISTS idx_official_votes_roll_call_id ON official_votes(roll_call_id);
  `);

  const rows = await client.query<{
    official_id: number;
    jurisdiction_id: number;
    category: string;
    state_code: string;
    full_name: string;
  }>(
    `SELECT o.id AS official_id, o.jurisdiction_id, j.category, TRIM(j.state_code) AS state_code, o.full_name
     FROM officials o
     JOIN jurisdictions j ON j.id = o.jurisdiction_id
     WHERE j.level = 'federal'
       AND j.category IN ('us_senate', 'us_house')
       AND (o.term_start IS NULL OR o.term_start <= CURRENT_DATE)`
  );

  const senateByState = new Map<string, OfficialLookupEntry[]>();
  const houseByState = new Map<string, OfficialLookupEntry[]>();
  let fallbackSenateJurisdictionId: number | null = null;
  let fallbackHouseJurisdictionId: number | null = null;

  for (const r of rows.rows) {
    const entry: OfficialLookupEntry = {
      officialId: Number(r.official_id),
      jurisdictionId: Number(r.jurisdiction_id),
      stateCode: r.state_code,
      fullName: r.full_name,
      lastName: getLastName(r.full_name),
      firstName: getFirstName(r.full_name),
    };
    if (r.category === "us_senate") {
      if (!fallbackSenateJurisdictionId) fallbackSenateJurisdictionId = entry.jurisdictionId;
      const list = senateByState.get(entry.stateCode) ?? [];
      list.push(entry);
      senateByState.set(entry.stateCode, list);
    } else {
      if (!fallbackHouseJurisdictionId) fallbackHouseJurisdictionId = entry.jurisdictionId;
      const list = houseByState.get(entry.stateCode) ?? [];
      list.push(entry);
      houseByState.set(entry.stateCode, list);
    }
  }

  // Dedupe by (chamber|bill_number) so each bill has one clean decisive roll call per chamber
  const existingBills = await client.query<{
    id: number;
    chamber: string;
    bill_number: string;
  }>(`SELECT id, chamber, bill_number FROM bills_and_votes`);
  const existingChamberBill = new Set<string>();
  const senateBillSet = new Set<string>();
  for (const b of existingBills.rows) {
    const norm = normalizeBillNumber(b.bill_number);
    existingChamberBill.add(`${b.chamber}|${norm}`);
    if (b.chamber === "U.S. Senate") senateBillSet.add(norm);
  }

  let billsInserted = 0;
  let votesInserted = 0;

  // ==========================================================================
  // 1. U.S. SENATE ROLL CALLS (119th Congress, Sessions 2 & 1 — 2026 & 2025)
  // ==========================================================================
  if (fallbackSenateJurisdictionId) {
    console.log("Fetching 119th Congress (2025–2026) U.S. Senate legislative roll calls...");
    const senateCandidates: Array<{
      session: number;
      voteNumber: string;
      billNum: string;
      isFinal: boolean;
    }> = [];
    const pickedSenateBills = new Set<string>(senateBillSet);

    for (const session of [2, 1]) {
      try {
        const menuRes = await fetch(
          `https://www.senate.gov/legislative/LIS/roll_call_lists/vote_menu_119_${session}.xml`,
          { headers: { "User-Agent": "civic-portal-prealpha-ingest/0.1" } }
        );
        if (!menuRes.ok) continue;
        const menuXml = await menuRes.text();
        const voteBlocks = menuXml.match(/<vote>[\s\S]*?<\/vote>/g) ?? [];

        // Pass 1: decisive passage/resolution votes first (highest cross-chamber value)
        // Pass 2: other substantive bills (H.R., S., H.J.Res., S.J.Res.)
        const parsedMenu = voteBlocks
          .map((block) => ({
            session,
            voteNumber: xmlTag(block, "vote_number"),
            issue: xmlTag(block, "issue"),
            question: xmlTag(block, "question"),
          }))
          .filter(
            (v) =>
              v.voteNumber &&
              /^(H\.?R\.?|S\.|H\.?J\.?Res\.?|S\.?J\.?Res\.?)\s*\d+/i.test(v.issue)
          )
          .map((v) => ({
            session: v.session,
            voteNumber: v.voteNumber,
            billNum: normalizeBillNumber(v.issue),
            isFinal: isFinalPassageQuestion(v.question),
          }));

        // Prioritize H.R./H.J.Res. bills (which by definition also had House votes!) and final-passage votes
        parsedMenu.sort((a, b) => {
          const aScore = (a.isFinal ? 2 : 0) + (a.billNum.startsWith("H.") ? 2 : 0);
          const bScore = (b.isFinal ? 2 : 0) + (b.billNum.startsWith("H.") ? 2 : 0);
          return bScore - aScore;
        });

        for (const item of parsedMenu) {
          if (senateCandidates.length >= limitPerChamber) break;
          if (pickedSenateBills.has(item.billNum)) continue;
          pickedSenateBills.add(item.billNum);
          senateBillSet.add(item.billNum);
          senateCandidates.push(item);
        }
      } catch (err) {
        console.warn(`  Warning: Senate session ${session} menu fetch skipped:`, err);
      }
    }

    // Fetch selected Senate roll-call XMLs in parallel batches of 12
    for (let i = 0; i < senateCandidates.length; i += 12) {
      const batch = senateCandidates.slice(i, i + 12);
      const xmlItems = await Promise.all(
        batch.map(async (v) => {
          const num = v.voteNumber.padStart(5, "0");
          const xmlUrl = `https://www.senate.gov/legislative/LIS/roll_call_votes/vote119${v.session}/vote_119_${v.session}_${num}.xml`;
          const htmUrl = `https://www.senate.gov/legislative/LIS/roll_call_votes/vote119${v.session}/vote_119_${v.session}_${num}.htm`;
          try {
            const r = await fetch(xmlUrl, {
              headers: { "User-Agent": "civic-portal-prealpha-ingest/0.1" },
            });
            if (!r.ok) return null;
            return { ...v, xml: await r.text(), htmUrl };
          } catch {
            return null;
          }
        })
      );

      for (const item of xmlItems) {
        if (!item) continue;
        const billNum = normalizeBillNumber(
          xmlTag(item.xml, "document_name") || item.billNum
        );
        const key = `U.S. Senate|${billNum}`;
        if (existingChamberBill.has(key)) continue;

        const voteDate =
          parseMonthNameDate(xmlTag(item.xml, "vote_date")) ?? "2026-01-01";
        const title =
          xmlTag(item.xml, "vote_title") ||
          xmlTag(item.xml, "vote_question_text") ||
          billNum;
        const summary =
          xmlTag(item.xml, "document_title") ||
          xmlTag(item.xml, "vote_document_text") ||
          xmlTag(item.xml, "vote_question_text") ||
          null;
        const result =
          xmlTag(item.xml, "vote_result_text") ||
          xmlTag(item.xml, "vote_result") ||
          "Recorded";

        const memberBlocks = item.xml.match(/<member>[\s\S]*?<\/member>/g) ?? [];
        const matchedVotes: Array<{ officialId: number; position: string }> = [];
        const seenOff = new Set<number>();

        for (const mb of memberBlocks) {
          const st = xmlTag(mb, "state");
          const last = xmlTag(mb, "last_name");
          const first = xmlTag(mb, "first_name");
          const cast = xmlTag(mb, "vote_cast");
          const off = matchMember(senateByState, st, last, first);
          if (!off || seenOff.has(off.officialId)) continue;
          seenOff.add(off.officialId);
          matchedVotes.push({
            officialId: off.officialId,
            position: normalizePosition(cast),
          });
        }
        if (matchedVotes.length === 0) continue;

        const insBill = await client.query<{ id: number }>(
          `INSERT INTO bills_and_votes (
             jurisdiction_id, bill_number, title, summary, vote_date, chamber, result, source_url
           ) VALUES ($1, $2, $3, $4, $5, 'U.S. Senate', $6, $7)
           RETURNING id`,
          [
            fallbackSenateJurisdictionId,
            billNum,
            title.slice(0, 240),
            summary ? summary.slice(0, 500) : null,
            voteDate,
            result.slice(0, 120),
            item.htmUrl,
          ]
        );
        const rollCallId = Number(insBill.rows[0].id);
        existingChamberBill.add(key);
        senateBillSet.add(billNum);
        billsInserted++;

        const values: unknown[] = [];
        const ph: string[] = [];
        matchedVotes.forEach((mv, idx) => {
          const b = idx * 3;
          ph.push(`($${b + 1}, $${b + 2}, $${b + 3})`);
          values.push(rollCallId, mv.officialId, mv.position);
        });
        await client.query(
          `INSERT INTO official_votes (roll_call_id, official_id, position)
           VALUES ${ph.join(", ")}`,
          values
        );
        votesInserted += matchedVotes.length;
      }
    }
  }

  // ==========================================================================
  // 2. U.S. HOUSE ROLL CALLS (119th Congress — 2026 & 2025, prioritizing overlap!)
  // ==========================================================================
  if (fallbackHouseJurisdictionId) {
    console.log("Fetching 119th Congress (2025–2026) U.S. House legislative roll calls...");
    let houseNonOverlapKept = 0;

    for (const year of [2026, 2025]) {
      const latestRoll = await findLatestHouseRollNumber(year);
      if (latestRoll <= 0) continue;

      // Scan up to 140 most recent rolls per year in parallel batches of 20
      const scanDepth = year === 2026 ? Math.min(latestRoll, 160) : Math.min(latestRoll, 140);
      const rollNumbers: number[] = [];
      for (let n = latestRoll; n >= Math.max(1, latestRoll - scanDepth + 1); n--) {
        rollNumbers.push(n);
      }

      for (let i = 0; i < rollNumbers.length; i += 20) {
        const batch = rollNumbers.slice(i, i + 20);
        const houseXmls = await Promise.all(
          batch.map(async (num) => {
            const padded = String(num).padStart(3, "0");
            const xmlUrl = `https://clerk.house.gov/evs/${year}/roll${padded}.xml`;
            const htmUrl = `https://clerk.house.gov/Votes/${year}${num}`;
            try {
              const r = await fetch(xmlUrl, {
                headers: { "User-Agent": "civic-portal-prealpha-ingest/0.1" },
              });
              if (!r.ok) return null;
              const xml = await r.text();
              if (!xml.includes("<rollcall-vote>")) return null;
              return { num, xml, htmUrl };
            } catch {
              return null;
            }
          })
        );

        for (const item of houseXmls) {
          if (!item) continue;
          const legisNumRaw = xmlTag(item.xml, "legis-num");
          if (
            !legisNumRaw ||
            !/^(H\s*R|S\s|H\s*J\s*RES|S\s*J\s*RES|H\s*CON\s*RES|S\s*CON\s*RES)\s*\d+/i.test(
              legisNumRaw
            )
          ) {
            continue;
          }

          const billNum = normalizeBillNumber(legisNumRaw);
          const key = `U.S. House|${billNum}`;
          if (existingChamberBill.has(key)) continue;

          const voteQuestion = xmlTag(item.xml, "vote-question");
          const isOverlap = senateBillSet.has(billNum);
          const isFinal = isFinalPassageQuestion(voteQuestion);

          // Always keep cross-chamber overlapping bills; otherwise prefer final-passage votes up to limit
          if (!isOverlap) {
            if (!isFinal || houseNonOverlapKept >= limitPerChamber) continue;
          }

          const voteDate =
            parseMonthNameDate(xmlTag(item.xml, "action-date")) ?? `${year}-01-01`;
          const voteDesc = xmlTag(item.xml, "vote-desc");
          const title = voteDesc || voteQuestion || billNum;
          const summary =
            voteDesc && voteQuestion
              ? `${voteQuestion} — ${voteDesc}`
              : voteQuestion || voteDesc || null;

          const voteResult = xmlTag(item.xml, "vote-result") || "Recorded";
          const yeaTotal = xmlTag(item.xml, "yea-total");
          const nayTotal = xmlTag(item.xml, "nay-total");
          const resultText =
            yeaTotal && nayTotal
              ? `${voteResult} (${yeaTotal}–${nayTotal})`
              : voteResult;

          const recMatches = item.xml.matchAll(
            /<recorded-vote>\s*<legislator[^>]*state="([A-Z]{2})"[^>]*>([\s\S]*?)<\/legislator>\s*<vote>([\s\S]*?)<\/vote>\s*<\/recorded-vote>/g
          );

          const matchedVotes: Array<{ officialId: number; position: string }> = [];
          const seenOff = new Set<number>();

          for (const m of recMatches) {
            const st = m[1];
            const legName = decodeXmlEntities(m[2]);
            const cast = decodeXmlEntities(m[3]);
            const off = matchMember(houseByState, st, legName);
            if (!off || seenOff.has(off.officialId)) continue;
            seenOff.add(off.officialId);
            matchedVotes.push({
              officialId: off.officialId,
              position: normalizePosition(cast),
            });
          }
          if (matchedVotes.length === 0) continue;

          const insBill = await client.query<{ id: number }>(
            `INSERT INTO bills_and_votes (
               jurisdiction_id, bill_number, title, summary, vote_date, chamber, result, source_url
             ) VALUES ($1, $2, $3, $4, $5, 'U.S. House', $6, $7)
             RETURNING id`,
            [
              fallbackHouseJurisdictionId,
              billNum,
              title.slice(0, 240),
              summary ? summary.slice(0, 500) : null,
              voteDate,
              resultText.slice(0, 120),
              item.htmUrl,
            ]
          );
          const rollCallId = Number(insBill.rows[0].id);
          existingChamberBill.add(key);
          billsInserted++;
          if (!isOverlap) houseNonOverlapKept++;

          const values: unknown[] = [];
          const ph: string[] = [];
          matchedVotes.forEach((mv, idx) => {
            const b = idx * 3;
            ph.push(`($${b + 1}, $${b + 2}, $${b + 3})`);
            values.push(rollCallId, mv.officialId, mv.position);
          });
          await client.query(
            `INSERT INTO official_votes (roll_call_id, official_id, position)
             VALUES ${ph.join(", ")}`,
            values
          );
          votesInserted += matchedVotes.length;
        }
      }
    }
  }

  const overlapRes = await client.query<{ cnt: string }>(`
    SELECT COUNT(*) AS cnt FROM (
      SELECT bill_number
      FROM bills_and_votes
      GROUP BY bill_number
      HAVING COUNT(DISTINCT chamber) >= 2
    ) t
  `);
  const crossChamberBills = Number(overlapRes.rows[0]?.cnt ?? 0);

  console.log(
    `✓ 119th Congress votes synced: +${billsInserted} bills, +${votesInserted} member votes (${crossChamberBills} cross-chamber bills with BOTH House & Senate roll calls)`
  );
  return { billsInserted, votesInserted, crossChamberBills };
}
