import { getDbMode, query } from "./db";
import { billNumberToSlug, normalizeBillKey } from "./format";
import type {
  BillChamberDetail,
  BillChamberRollCallSummary,
  BillDetailResponse,
  BillDirectoryItem,
  BillMemberVote,
  BillPartyBreakdown,
  ChecksAndBalancesFeed,
  ChecksBalancesSplitRulingItem,
  ChecksBalancesVetoItem,
  ComparableOfficialOption,
  ComparisonBillRow,
  ComparisonBillVoteCell,
  JurisdictionLevel,
  PairwiseAgreementStat,
  VoteComparisonResponse,
  VotePosition,
} from "./types";

const CHAMBER_SORT_ORDER: Record<string, number> = {
  "U.S. House": 0,
  "U.S. Senate": 1,
};

function compareChamberNames(a: string, b: string): number {
  const rankA = CHAMBER_SORT_ORDER[a] ?? 10;
  const rankB = CHAMBER_SORT_ORDER[b] ?? 10;
  if (rankA !== rankB) return rankA - rankB;
  return a.localeCompare(b);
}

const PARTY_SORT_ORDER: Record<string, number> = {
  Democratic: 0,
  Republican: 1,
  Independent: 2,
};

function comparePartyNames(a: string, b: string): number {
  const rankA = PARTY_SORT_ORDER[a] ?? 10;
  const rankB = PARTY_SORT_ORDER[b] ?? 10;
  if (rankA !== rankB) return rankA - rankB;
  return a.localeCompare(b);
}

function normalizePartyLabel(party: string | null | undefined): string {
  const trimmed = (party ?? "").trim();
  if (!trimmed) return "Other / Unaffiliated";
  const lower = trimmed.toLowerCase();
  if (lower.includes("democrat")) return "Democratic";
  if (lower.includes("republican") || lower === "gop") return "Republican";
  if (lower.includes("independent") || lower.includes("unaffiliated")) {
    return "Independent";
  }
  return trimmed;
}

function choosePrimaryTitle(titles: string[]): string {
  const cleaned = titles
    .map((t) => t.trim())
    .filter((t) => t.length > 0);
  if (cleaned.length === 0) return "Recorded Roll-Call Vote";
  // Prefer descriptive legislative titles over short procedural prefixes when both exist
  const descriptive = cleaned.filter(
    (t) =>
      !/^(on passage|on the bill|on agreeing to|motion to)/i.test(t) &&
      t.length >= 12
  );
  const pool = descriptive.length > 0 ? descriptive : cleaned;
  return pool.sort((a, b) => b.length - a.length)[0];
}

function choosePrimarySummary(summaries: Array<string | null>): string | null {
  const cleaned = summaries
    .map((s) => (s ?? "").trim())
    .filter((s) => s.length > 0);
  if (cleaned.length === 0) return null;
  return cleaned.sort((a, b) => b.length - a.length)[0];
}

export interface ListBillsOptions {
  q?: string;
  crossChamberOnly?: boolean;
  chamber?: string;
  limit?: number;
}

export async function listRecentBills(
  options: ListBillsOptions = {}
): Promise<{
  bills: BillDirectoryItem[];
  totalBills: number;
  crossChamberCount: number;
  dbMode: "postgres" | "pglite-dry-run";
}> {
  const rows = await query<{
    roll_call_id: number;
    bill_number: string;
    title: string;
    summary: string | null;
    policy_area: string | null;
    subjects: string[] | null;
    crs_summary: string | null;
    vote_date: string;
    chamber: string;
    result: string | null;
    source_url: string | null;
    yea_count: number;
    nay_count: number;
    present_count: number;
    not_voting_count: number;
    total_votes: number;
    dem_yea: number;
    dem_nay: number;
    rep_yea: number;
    rep_nay: number;
  }>(
    `SELECT
       bv.id AS roll_call_id,
       bv.bill_number,
       bv.title,
       bv.summary,
       bv.policy_area,
       bv.subjects,
       bv.crs_summary,
       TO_CHAR(bv.vote_date, 'YYYY-MM-DD') AS vote_date,
       bv.chamber,
       bv.result,
       bv.source_url,
       COUNT(ov.id) FILTER (WHERE ov.position = 'yea')::int AS yea_count,
       COUNT(ov.id) FILTER (WHERE ov.position = 'nay')::int AS nay_count,
       COUNT(ov.id) FILTER (WHERE ov.position = 'present')::int AS present_count,
       COUNT(ov.id) FILTER (WHERE ov.position = 'not_voting')::int AS not_voting_count,
       COUNT(ov.id)::int AS total_votes,
       COUNT(ov.id) FILTER (WHERE ov.position = 'yea' AND o.party ILIKE '%democrat%')::int AS dem_yea,
       COUNT(ov.id) FILTER (WHERE ov.position = 'nay' AND o.party ILIKE '%democrat%')::int AS dem_nay,
       COUNT(ov.id) FILTER (WHERE ov.position = 'yea' AND o.party ILIKE '%republican%')::int AS rep_yea,
       COUNT(ov.id) FILTER (WHERE ov.position = 'nay' AND o.party ILIKE '%republican%')::int AS rep_nay
     FROM bills_and_votes bv
     LEFT JOIN official_votes ov ON ov.roll_call_id = bv.id
     LEFT JOIN officials o ON o.id = ov.official_id
     GROUP BY bv.id
     ORDER BY bv.vote_date DESC, bv.id DESC`
  );

  type GroupAcc = {
    bill_key: string;
    bill_number: string;
    titles: string[];
    summaries: Array<string | null>;
    policy_area: string | null;
    subjects: Set<string>;
    crs_summary: string | null;
    latest_vote_date: string;
    byChamber: Map<string, BillChamberRollCallSummary>;
  };

  const grouped = new Map<string, GroupAcc>();

  for (const row of rows) {
    const key = normalizeBillKey(row.bill_number);
    if (!key) continue;

    let acc = grouped.get(key);
    if (!acc) {
      acc = {
        bill_key: key,
        bill_number: row.bill_number.trim(),
        titles: [],
        summaries: [],
        policy_area: row.policy_area ?? null,
        subjects: new Set<string>(),
        crs_summary: row.crs_summary ?? null,
        latest_vote_date: row.vote_date,
        byChamber: new Map(),
      };
      grouped.set(key, acc);
    }

    acc.titles.push(row.title);
    acc.summaries.push(row.summary);
    if (!acc.policy_area && row.policy_area) acc.policy_area = row.policy_area;
    if (!acc.crs_summary && row.crs_summary) acc.crs_summary = row.crs_summary;
    if (Array.isArray(row.subjects)) {
      for (const s of row.subjects) {
        if (s && s.trim()) acc.subjects.add(s.trim());
      }
    }
    if (row.vote_date > acc.latest_vote_date) {
      acc.latest_vote_date = row.vote_date;
    }

    // Keep the most recent roll call per chamber (rows are already sorted DESC)
    if (!acc.byChamber.has(row.chamber)) {
      const yea = Number(row.yea_count) || 0;
      const nay = Number(row.nay_count) || 0;
      const decided = yea + nay;
      const margin = Math.abs(yea - nay);
      const marginPct =
        decided > 0 ? Math.round((margin / decided) * 1000) / 10 : null;
      const isClose =
        decided >= 20 &&
        (margin <= 12 || (marginPct != null && marginPct <= 6.0));
      const demYea = Number(row.dem_yea) || 0;
      const demNay = Number(row.dem_nay) || 0;
      const repYea = Number(row.rep_yea) || 0;
      const repNay = Number(row.rep_nay) || 0;
      const demCross = demYea > 0 && demNay > 0 ? Math.min(demYea, demNay) : 0;
      const repCross = repYea > 0 && repNay > 0 ? Math.min(repYea, repNay) : 0;
      const crossoverCount = demCross + repCross;
      const isVetoOverride =
        /\b(?:veto|overrid)/i.test(row.title) ||
        /\b(?:veto|overrid)/i.test(row.result ?? "");

      acc.byChamber.set(row.chamber, {
        roll_call_id: row.roll_call_id,
        chamber: row.chamber,
        vote_date: row.vote_date,
        result: row.result,
        source_url: row.source_url,
        yea_count: yea,
        nay_count: nay,
        present_count: Number(row.present_count) || 0,
        not_voting_count: Number(row.not_voting_count) || 0,
        total_votes: Number(row.total_votes) || 0,
        margin,
        margin_pct: marginPct,
        is_close_margin: isClose,
        crossover_count: crossoverCount,
        is_veto_override: isVetoOverride,
      });
    }
  }

  let items: BillDirectoryItem[] = Array.from(grouped.values()).map((acc) => {
    const rollCalls = Array.from(acc.byChamber.values()).sort((a, b) =>
      compareChamberNames(a.chamber, b.chamber)
    );
    const chambers = rollCalls.map((r) => r.chamber);
    const marginPcts = rollCalls
      .map((r) => r.margin_pct)
      .filter((m): m is number => m != null);
    const minMarginPct =
      marginPcts.length > 0 ? Math.min(...marginPcts) : null;
    const totalCrossovers = rollCalls.reduce(
      (sum, r) => sum + (r.crossover_count ?? 0),
      0
    );
    return {
      bill_key: acc.bill_key,
      bill_number: acc.bill_number,
      slug: billNumberToSlug(acc.bill_number),
      title: choosePrimaryTitle(acc.titles),
      summary: choosePrimarySummary(acc.summaries),
      policy_area: acc.policy_area,
      subjects: Array.from(acc.subjects),
      crs_summary: acc.crs_summary,
      latest_vote_date: acc.latest_vote_date,
      chambers,
      is_cross_chamber: chambers.length >= 2,
      is_close_margin: rollCalls.some((r) => r.is_close_margin),
      min_margin_pct: minMarginPct,
      crossover_count: totalCrossovers,
      is_veto_override: rollCalls.some((r) => r.is_veto_override),
      roll_calls: rollCalls,
    };
  });

  const totalBills = items.length;
  const crossChamberCount = items.filter((b) => b.is_cross_chamber).length;

  // Sort by latest vote date DESC, prioritizing cross-chamber bills on tie
  items.sort((a, b) => {
    if (b.latest_vote_date !== a.latest_vote_date) {
      return b.latest_vote_date.localeCompare(a.latest_vote_date);
    }
    if (a.is_cross_chamber !== b.is_cross_chamber) {
      return a.is_cross_chamber ? -1 : 1;
    }
    return a.bill_number.localeCompare(b.bill_number);
  });

  const q = (options.q ?? "").trim().toLowerCase();
  const qCompact = normalizeBillKey(q);
  if (q) {
    items = items.filter(
      (b) =>
        b.bill_number.toLowerCase().includes(q) ||
        (qCompact.length >= 2 && b.bill_key.includes(qCompact)) ||
        b.title.toLowerCase().includes(q) ||
        (b.summary ?? "").toLowerCase().includes(q) ||
        (b.policy_area ?? "").toLowerCase().includes(q) ||
        (b.crs_summary ?? "").toLowerCase().includes(q) ||
        (b.subjects ?? []).some((s) => s.toLowerCase().includes(q))
    );
  }

  if (options.crossChamberOnly) {
    items = items.filter((b) => b.is_cross_chamber);
  }

  if (options.chamber && options.chamber !== "all") {
    items = items.filter((b) => b.chambers.includes(options.chamber!));
  }

  if (options.limit && options.limit > 0) {
    items = items.slice(0, options.limit);
  }

  return {
    bills: items,
    totalBills,
    crossChamberCount,
    dbMode: getDbMode(),
  };
}

export async function getBillDetailBySlug(
  slug: string
): Promise<BillDetailResponse | null> {
  const targetKey = normalizeBillKey(slug);
  if (!targetKey || targetKey.length > 40) return null;

  const billRows = await query<{
    roll_call_id: number;
    bill_number: string;
    title: string;
    summary: string | null;
    policy_area: string | null;
    subjects: string[] | null;
    crs_summary: string | null;
    vote_date: string;
    chamber: string;
    result: string | null;
    source_url: string | null;
  }>(
    `SELECT
       bv.id AS roll_call_id,
       bv.bill_number,
       bv.title,
       bv.summary,
       bv.policy_area,
       bv.subjects,
       bv.crs_summary,
       TO_CHAR(bv.vote_date, 'YYYY-MM-DD') AS vote_date,
       bv.chamber,
       bv.result,
       bv.source_url
     FROM bills_and_votes bv
     WHERE LOWER(REGEXP_REPLACE(bv.bill_number, '[^a-zA-Z0-9]+', '', 'g')) = $1
     ORDER BY bv.vote_date DESC, bv.id DESC`,
    [targetKey]
  );

  if (billRows.length === 0) {
    return null;
  }

  // Keep the latest roll call per chamber (sorted U.S. House -> U.S. Senate)
  const latestByChamber = new Map<string, (typeof billRows)[number]>();
  for (const row of billRows) {
    if (!latestByChamber.has(row.chamber)) {
      latestByChamber.set(row.chamber, row);
    }
  }

  const selectedRollCalls = Array.from(latestByChamber.values()).sort((a, b) =>
    compareChamberNames(a.chamber, b.chamber)
  );
  const rollCallIds = selectedRollCalls.map((r) => r.roll_call_id);

  const voteRows = await query<{
    roll_call_id: number;
    position: VotePosition;
    official_id: number;
    jurisdiction_id: number;
    full_name: string;
    role_title: string;
    party: string | null;
    last_synced_at: string;
    state_code: string;
    jurisdiction_name: string;
  }>(
    `SELECT
       ov.roll_call_id,
       ov.position,
       o.id AS official_id,
       o.jurisdiction_id,
       o.full_name,
       o.role_title,
       o.party,
       o.last_synced_at::text AS last_synced_at,
       j.state_code,
       j.name AS jurisdiction_name
     FROM official_votes ov
     INNER JOIN officials o ON o.id = ov.official_id
     INNER JOIN jurisdictions j ON j.id = o.jurisdiction_id
     WHERE ov.roll_call_id = ANY($1::int[])
     ORDER BY j.state_code ASC, o.full_name ASC`,
    [rollCallIds]
  );

  const votesByRollCall = new Map<number, BillMemberVote[]>();
  let latestSyncedAt: string | null = null;

  for (const row of voteRows) {
    if (!latestSyncedAt || row.last_synced_at > latestSyncedAt) {
      latestSyncedAt = row.last_synced_at;
    }
    const rc = selectedRollCalls.find((r) => r.roll_call_id === row.roll_call_id);
    const list = votesByRollCall.get(row.roll_call_id) ?? [];
    list.push({
      official_id: row.official_id,
      jurisdiction_id: row.jurisdiction_id,
      full_name: row.full_name,
      role_title: row.role_title,
      state_code: row.state_code,
      jurisdiction_name: row.jurisdiction_name,
      party: row.party,
      chamber: rc?.chamber ?? "",
      position: row.position,
    });
    votesByRollCall.set(row.roll_call_id, list);
  }

  const chambers: BillChamberDetail[] = selectedRollCalls.map((rc) => {
    const memberVotes = votesByRollCall.get(rc.roll_call_id) ?? [];
    let yea = 0;
    let nay = 0;
    let present = 0;
    let abstain = 0;
    let notVoting = 0;

    const partyMap = new Map<string, BillPartyBreakdown>();

    for (const mv of memberVotes) {
      if (mv.position === "yea") yea++;
      else if (mv.position === "nay") nay++;
      else if (mv.position === "present") present++;
      else if (mv.position === "abstain") abstain++;
      else notVoting++;

      const partyLabel = normalizePartyLabel(mv.party);
      let pb = partyMap.get(partyLabel);
      if (!pb) {
        pb = {
          party: partyLabel,
          yea: 0,
          nay: 0,
          present: 0,
          abstain: 0,
          not_voting: 0,
          total: 0,
        };
        partyMap.set(partyLabel, pb);
      }
      pb.total++;
      if (mv.position === "yea") pb.yea++;
      else if (mv.position === "nay") pb.nay++;
      else if (mv.position === "present") pb.present++;
      else if (mv.position === "abstain") pb.abstain++;
      else pb.not_voting++;
    }

    const partyBreakdown = Array.from(partyMap.values()).sort((a, b) =>
      comparePartyNames(a.party, b.party)
    );

    return {
      roll_call_id: rc.roll_call_id,
      chamber: rc.chamber,
      vote_date: rc.vote_date,
      result: rc.result,
      source_url: rc.source_url,
      title: rc.title,
      summary: rc.summary,
      yea_count: yea,
      nay_count: nay,
      present_count: present,
      abstain_count: abstain,
      not_voting_count: notVoting,
      total_votes: memberVotes.length,
      party_breakdown: partyBreakdown,
      votes: memberVotes,
    };
  });

  const primaryBillNumber = selectedRollCalls[0].bill_number.trim();
  const detailSubjects = new Set<string>();
  let detailPolicyArea: string | null = null;
  let detailCrsSummary: string | null = null;
  for (const r of selectedRollCalls) {
    if (!detailPolicyArea && r.policy_area) detailPolicyArea = r.policy_area;
    if (!detailCrsSummary && r.crs_summary) detailCrsSummary = r.crs_summary;
    if (Array.isArray(r.subjects)) {
      for (const s of r.subjects) {
        if (s && s.trim()) detailSubjects.add(s.trim());
      }
    }
  }

  return {
    bill_key: targetKey,
    bill_number: primaryBillNumber,
    slug: billNumberToSlug(primaryBillNumber),
    title: choosePrimaryTitle(selectedRollCalls.map((r) => r.title)),
    summary: choosePrimarySummary(selectedRollCalls.map((r) => r.summary)),
    policy_area: detailPolicyArea,
    subjects: Array.from(detailSubjects),
    crs_summary: detailCrsSummary,
    is_cross_chamber: chambers.length >= 2,
    last_synced_at: latestSyncedAt,
    chambers,
    dbMode: getDbMode(),
  };
}

function chamberLabelFromCategory(category: string, roleTitle: string): string {
  if (category === "us_senate") return "U.S. Senate";
  if (category === "us_house") return "U.S. House";
  if (category === "state_upper") return "State Senate";
  if (category === "state_lower") return "State House";
  return roleTitle;
}

export async function listComparableLegislators(): Promise<{
  officials: ComparableOfficialOption[];
  dbMode: "postgres" | "pglite-dry-run";
}> {
  const rows = await query<{
    id: number;
    jurisdiction_id: number;
    full_name: string;
    role_title: string;
    party: string | null;
    state_code: string;
    jurisdiction_name: string;
    category: string;
    vote_count: number;
  }>(
    `SELECT
       o.id,
       o.jurisdiction_id,
       o.full_name,
       o.role_title,
       o.party,
       j.state_code,
       j.name AS jurisdiction_name,
       j.category,
       COUNT(ov.id)::int AS vote_count
     FROM officials o
     INNER JOIN jurisdictions j ON j.id = o.jurisdiction_id
     INNER JOIN official_votes ov ON ov.official_id = o.id
     GROUP BY o.id, j.id
     ORDER BY
       j.state_code ASC,
       CASE
         WHEN j.category = 'us_senate' THEN 0
         WHEN j.category = 'us_house' THEN 1
         ELSE 2
       END,
       o.full_name ASC`
  );

  return {
    officials: rows.map((r) => ({
      id: r.id,
      jurisdiction_id: r.jurisdiction_id,
      full_name: r.full_name,
      role_title: r.role_title,
      state_code: r.state_code,
      jurisdiction_name: r.jurisdiction_name,
      party: r.party,
      chamber: chamberLabelFromCategory(r.category, r.role_title),
      vote_count: Number(r.vote_count) || 0,
    })),
    dbMode: getDbMode(),
  };
}

export async function compareOfficialsVotes(
  rawOfficialIds: number[]
): Promise<VoteComparisonResponse> {
  const dbMode = getDbMode();

  const officialIds: number[] = [];
  const seen = new Set<number>();
  for (const id of rawOfficialIds) {
    if (Number.isInteger(id) && id > 0 && !seen.has(id)) {
      seen.add(id);
      officialIds.push(id);
      if (officialIds.length >= 6) break;
    }
  }

  if (officialIds.length === 0) {
    return {
      officials: [],
      bills: [],
      total_bills: 0,
      shared_bills_count: 0,
      cross_chamber_bills_count: 0,
      pairwise_agreement: [],
      dbMode,
    };
  }

  const officialRows = await query<{
    id: number;
    jurisdiction_id: number;
    full_name: string;
    role_title: string;
    party: string | null;
    state_code: string;
    jurisdiction_name: string;
    category: string;
    vote_count: number;
  }>(
    `SELECT
       o.id,
       o.jurisdiction_id,
       o.full_name,
       o.role_title,
       o.party,
       j.state_code,
       j.name AS jurisdiction_name,
       j.category,
       (SELECT COUNT(*)::int FROM official_votes ov WHERE ov.official_id = o.id) AS vote_count
     FROM officials o
     INNER JOIN jurisdictions j ON j.id = o.jurisdiction_id
     WHERE o.id = ANY($1::int[])`,
    [officialIds]
  );

  const officialMap = new Map<number, ComparableOfficialOption>();
  for (const r of officialRows) {
    officialMap.set(r.id, {
      id: r.id,
      jurisdiction_id: r.jurisdiction_id,
      full_name: r.full_name,
      role_title: r.role_title,
      state_code: r.state_code,
      jurisdiction_name: r.jurisdiction_name,
      party: r.party,
      chamber: chamberLabelFromCategory(r.category, r.role_title),
      vote_count: Number(r.vote_count) || 0,
    });
  }

  // Preserve the caller's chosen column ordering
  const officials = officialIds
    .map((id) => officialMap.get(id))
    .filter((o): o is ComparableOfficialOption => Boolean(o));

  if (officials.length === 0) {
    return {
      officials: [],
      bills: [],
      total_bills: 0,
      shared_bills_count: 0,
      cross_chamber_bills_count: 0,
      pairwise_agreement: [],
      dbMode,
    };
  }

  const validIds = officials.map((o) => o.id);

  const voteRows = await query<{
    official_id: number;
    position: VotePosition;
    bill_number: string;
    title: string;
    summary: string | null;
    policy_area: string | null;
    subjects: string[] | null;
    crs_summary: string | null;
    vote_date: string;
    chamber: string;
    result: string | null;
    source_url: string | null;
  }>(
    `SELECT
       ov.official_id,
       ov.position,
       bv.bill_number,
       bv.title,
       bv.summary,
       bv.policy_area,
       bv.subjects,
       bv.crs_summary,
       TO_CHAR(bv.vote_date, 'YYYY-MM-DD') AS vote_date,
       bv.chamber,
       bv.result,
       bv.source_url
     FROM official_votes ov
     INNER JOIN bills_and_votes bv ON bv.id = ov.roll_call_id
     WHERE ov.official_id = ANY($1::int[])
     ORDER BY bv.vote_date DESC, bv.id DESC`,
    [validIds]
  );

  // Also check all chambers in bills_and_votes so cross-chamber badge is accurate
  const allChambersRows = await query<{
    bill_number: string;
    chamber: string;
  }>(`SELECT DISTINCT bill_number, chamber FROM bills_and_votes`);

  const allChambersByKey = new Map<string, Set<string>>();
  for (const row of allChambersRows) {
    const key = normalizeBillKey(row.bill_number);
    if (!key) continue;
    let set = allChambersByKey.get(key);
    if (!set) {
      set = new Set<string>();
      allChambersByKey.set(key, set);
    }
    set.add(row.chamber);
  }

  type Acc = {
    bill_key: string;
    bill_number: string;
    titles: string[];
    summaries: Array<string | null>;
    policy_area: string | null;
    subjects: Set<string>;
    crs_summary: string | null;
    latest_vote_date: string;
    votes_by_official: Record<number, ComparisonBillVoteCell | null>;
  };

  const billMap = new Map<string, Acc>();

  for (const row of voteRows) {
    const key = normalizeBillKey(row.bill_number);
    if (!key) continue;

    let acc = billMap.get(key);
    if (!acc) {
      const emptyVotes: Record<number, ComparisonBillVoteCell | null> = {};
      for (const id of validIds) {
        emptyVotes[id] = null;
      }
      acc = {
        bill_key: key,
        bill_number: row.bill_number.trim(),
        titles: [],
        summaries: [],
        policy_area: row.policy_area ?? null,
        subjects: new Set<string>(),
        crs_summary: row.crs_summary ?? null,
        latest_vote_date: row.vote_date,
        votes_by_official: emptyVotes,
      };
      billMap.set(key, acc);
    }

    acc.titles.push(row.title);
    acc.summaries.push(row.summary);
    if (!acc.policy_area && row.policy_area) acc.policy_area = row.policy_area;
    if (!acc.crs_summary && row.crs_summary) acc.crs_summary = row.crs_summary;
    if (Array.isArray(row.subjects)) {
      for (const s of row.subjects) {
        if (s && s.trim()) acc.subjects.add(s.trim());
      }
    }
    if (row.vote_date > acc.latest_vote_date) {
      acc.latest_vote_date = row.vote_date;
    }

    // Keep the most recent recorded vote for this official on this bill
    if (!acc.votes_by_official[row.official_id]) {
      acc.votes_by_official[row.official_id] = {
        position: row.position,
        chamber: row.chamber,
        vote_date: row.vote_date,
        result: row.result,
        source_url: row.source_url,
      };
    }
  }

  const bills: ComparisonBillRow[] = Array.from(billMap.values()).map((acc) => {
    const chambers = Array.from(allChambersByKey.get(acc.bill_key) ?? []).sort(
      compareChamberNames
    );
    const sharedByCount = validIds.reduce(
      (sum, id) => sum + (acc.votes_by_official[id] ? 1 : 0),
      0
    );
    return {
      bill_key: acc.bill_key,
      bill_number: acc.bill_number,
      slug: billNumberToSlug(acc.bill_number),
      title: choosePrimaryTitle(acc.titles),
      summary: choosePrimarySummary(acc.summaries),
      policy_area: acc.policy_area,
      subjects: Array.from(acc.subjects),
      crs_summary: acc.crs_summary,
      latest_vote_date: acc.latest_vote_date,
      chambers,
      is_cross_chamber: chambers.length >= 2,
      shared_by_count: sharedByCount,
      votes_by_official: acc.votes_by_official,
    };
  });

  // Sort shared bills first (highest overlap), then cross-chamber, then newest vote date
  bills.sort((a, b) => {
    const aShared = a.shared_by_count >= Math.min(2, validIds.length) ? 1 : 0;
    const bShared = b.shared_by_count >= Math.min(2, validIds.length) ? 1 : 0;
    if (bShared !== aShared) return bShared - aShared;
    if (b.shared_by_count !== a.shared_by_count) {
      return b.shared_by_count - a.shared_by_count;
    }
    if (b.latest_vote_date !== a.latest_vote_date) {
      return b.latest_vote_date.localeCompare(a.latest_vote_date);
    }
    return a.bill_number.localeCompare(b.bill_number);
  });

  // Pairwise factual voting alignment (Yea/Nay only)
  const pairwiseAgreement: PairwiseAgreementStat[] = [];
  for (let i = 0; i < validIds.length; i++) {
    for (let j = i + 1; j < validIds.length; j++) {
      const aId = validIds[i];
      const bId = validIds[j];
      let agreed = 0;
      let disagreed = 0;

      for (const bill of bills) {
        const va = bill.votes_by_official[aId]?.position;
        const vb = bill.votes_by_official[bId]?.position;
        if ((va === "yea" || va === "nay") && (vb === "yea" || vb === "nay")) {
          if (va === vb) agreed++;
          else disagreed++;
        }
      }

      const totalBothVoted = agreed + disagreed;
      pairwiseAgreement.push({
        official_a_id: aId,
        official_b_id: bId,
        agreed,
        disagreed,
        total_both_voted: totalBothVoted,
        agreement_pct:
          totalBothVoted > 0
            ? Math.round((agreed / totalBothVoted) * 1000) / 10
            : null,
      });
    }
  }

  return {
    officials,
    bills,
    total_bills: bills.length,
    shared_bills_count: bills.filter(
      (b) => b.shared_by_count >= Math.min(2, validIds.length)
    ).length,
    cross_chamber_bills_count: bills.filter((b) => b.is_cross_chamber).length,
    pairwise_agreement: pairwiseAgreement,
    dbMode,
  };
}

/**
 * Loads purely procedural Checks & Balances records across branches:
 * - State Governor Vetoes & Line-Item Vetoes (`governor_bill_actions`)
 * - Split Supreme Court Rulings with recorded dissents/concurrences (`judicial_opinions`)
 */
export async function getChecksAndBalancesFeed(): Promise<ChecksAndBalancesFeed> {
  const [vetoes, splitRulings] = await Promise.all([
    (async (): Promise<ChecksBalancesVetoItem[]> => {
      try {
        const rows = await query<{
          id: number;
          official_id: number;
          governor_name: string;
          party: string | null;
          state_code: string;
          level: JurisdictionLevel;
          bill_number: string;
          title: string;
          action_type: "vetoed" | "line_item_veto";
          action_date: string;
          action_description: string | null;
          source_url: string | null;
        }>(
          `WITH ranked_vetoes AS (
             SELECT g.id, g.official_id, o.full_name AS governor_name, o.party,
                    TRIM(j.state_code) AS state_code, j.level, g.bill_number, g.title,
                    g.action_type, g.action_date AS raw_action_date,
                    TO_CHAR(g.action_date, 'YYYY-MM-DD') AS action_date,
                    g.action_description, g.source_url,
                    ROW_NUMBER() OVER (
                      PARTITION BY j.level
                      ORDER BY g.action_date DESC, g.id DESC
                    ) AS level_rn
             FROM governor_bill_actions g
             JOIN officials o ON o.id = g.official_id
             JOIN jurisdictions j ON j.id = g.jurisdiction_id
             WHERE g.action_type IN ('vetoed', 'line_item_veto')
           )
           SELECT id, official_id, governor_name, party, state_code, level,
                  bill_number, title, action_type, action_date,
                  action_description, source_url
           FROM ranked_vetoes
           WHERE level_rn <= 90
           ORDER BY raw_action_date DESC, id DESC`
        );
        return rows.map((r) => ({
          id: Number(r.id),
          official_id: Number(r.official_id),
          governor_name: r.governor_name,
          party: r.party,
          state_code: r.state_code,
          level: r.level,
          bill_number: r.bill_number,
          title: r.title,
          action_type: r.action_type,
          action_date: r.action_date,
          action_description: r.action_description,
          source_url: r.source_url,
        }));
      } catch {
        return [];
      }
    })(),
    (async (): Promise<ChecksBalancesSplitRulingItem[]> => {
      try {
        const rows = await query<{
          id: number;
          official_id: number;
          justice_name: string;
          court_name: string;
          state_code: string;
          level: JurisdictionLevel;
          case_name: string;
          date_filed: string;
          citation: string | null;
          opinion_type: string;
          authors_count: number;
          all_authors: string;
          summary: string | null;
          source_url: string | null;
        }>(
          `WITH split_cases AS (
             SELECT jo.case_name, jo.date_filed, TRIM(j.state_code) AS state_code,
                    COUNT(DISTINCT jo.official_id)::int AS authors_count,
                    STRING_AGG(DISTINCT o.full_name, ', ' ORDER BY o.full_name) AS all_authors,
                    MIN(jo.id) AS rep_id
             FROM judicial_opinions jo
             JOIN officials o ON o.id = jo.official_id
             JOIN jurisdictions j ON j.id = o.jurisdiction_id
             WHERE j.category IN ('us_supreme_court', 'state_supreme_court')
             GROUP BY jo.case_name, jo.date_filed, TRIM(j.state_code)
             HAVING (
                COUNT(DISTINCT jo.official_id) >= 2
                OR BOOL_OR(jo.opinion_type IN ('dissent', 'concurrence'))
                OR BOOL_OR(jo.summary ~* 'dissent|concur|5-4|5–4|6-3|6–3|4-3|4–3')
             )
             AND NOT BOOL_OR(jo.summary ~* 'Petition for Leave to Appeal Denied|took no part')
           ),
           ranked_cases AS (
             SELECT jo.id, jo.official_id, o.full_name AS justice_name,
                    j.name AS court_name, TRIM(j.state_code) AS state_code, j.level,
                    jo.case_name, jo.date_filed AS raw_date_filed,
                    TO_CHAR(jo.date_filed, 'YYYY-MM-DD') AS date_filed,
                    jo.citation, jo.opinion_type,
                    sc.authors_count, sc.all_authors,
                    jo.summary, jo.source_url,
                    ROW_NUMBER() OVER (
                      PARTITION BY j.level
                      ORDER BY jo.date_filed DESC NULLS LAST, jo.id DESC
                    ) AS level_rn
             FROM split_cases sc
             JOIN judicial_opinions jo ON jo.id = sc.rep_id
             JOIN officials o ON o.id = jo.official_id
             JOIN jurisdictions j ON j.id = o.jurisdiction_id
           )
           SELECT id, official_id, justice_name, court_name, state_code, level,
                  case_name, date_filed, citation, opinion_type,
                  authors_count, all_authors, summary, source_url
           FROM ranked_cases
           WHERE level_rn <= 100
           ORDER BY raw_date_filed DESC NULLS LAST, id DESC`
        );
        return rows.map((r) => ({
          id: Number(r.id),
          official_id: Number(r.official_id),
          justice_name: r.all_authors || r.justice_name,
          court_name: r.court_name,
          state_code: r.state_code,
          level: r.level,
          case_name: r.case_name,
          date_filed: r.date_filed,
          citation: r.citation,
          opinion_type:
            r.opinion_type === "dissent" || r.opinion_type === "concurrence"
              ? r.opinion_type
              : "split",
          opinion_authors_count: Number(r.authors_count) || 1,
          summary: r.summary,
          source_url: r.source_url,
        }));
      } catch {
        return [];
      }
    })(),
  ]);

  return { vetoes, splitRulings };
}
