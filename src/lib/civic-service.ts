import { query, getDbMode } from "./db";
import { computeAgeYears } from "./format";
import {
  extractZip5,
  isPureZipInput,
  resolveTransientAddressInMemory,
} from "./address-resolver";
import { getCommunityLinksForJurisdiction } from "./community-links";
import {
  getPublicRecordLinksForOfficial,
  type OfficialExternalIds,
} from "./public-record-links";
import type {
  ActiveBillRecord,
  AreaPresetOption,
  CampaignFinanceSummary,
  CommitteeAssignment,
  DisambiguationGroup,
  DisambiguationOption,
  DojRecordMentionSummary,
  ElectionRecord,
  ExecutiveOrderRecord,
  GovernorBillActionRecord,
  GroupedOfficialsResponse,
  JudicialOpinionRecord,
  JurisdictionCoverageSummary,
  JurisdictionLevel,
  JurisdictionRecord,
  LookupResponse,
  NextElectionSummary,
  OfficialBioSummary,
  OfficialCardItem,
  OfficialDetailResponse,
  OfficialSearchResult,
  PacContributionItem,
  PastElectionRaceGroup,
  RollCallVoteRecord,
  SelectionMethod,
  SocialLinks,
  SponsoredBillRecord,
  StockDisclosureRecord,
} from "./types";

const CATEGORY_LABELS: Record<string, string> = {
  us_president: "President of the United States",
  us_vice_president: "Vice President of the United States",
  us_supreme_court: "U.S. Supreme Court",
  us_circuit_court: "U.S. Court of Appeals (Circuit Court)",
  us_senate: "U.S. Senate",
  us_house: "U.S. House of Representatives",
  governor: "State Governor",
  lieutenant_governor: "Lieutenant Governor",
  attorney_general: "State Attorney General",
  secretary_of_state: "Secretary of State",
  state_treasurer: "State Treasurer",
  state_auditor: "State Auditor / Comptroller",
  state_senate: "State Senate",
  state_house: "State House / Assembly",
  state_supreme_court: "State Supreme Court",
  mayor: "City / Town Mayor",
  city_council: "City Council / Alderperson",
  police_chief: "City Police Chief",
  county_executive: "County Executive / Board Chair",
  county_commission: "County Commission / Board",
  county_sheriff: "County Sheriff",
  district_attorney: "District Attorney / County Prosecutor",
};

const CATEGORY_ORDER: Record<string, number> = {
  mayor: 1,
  city_council: 1.5,
  police_chief: 2,
  county_executive: 3,
  county_commission: 3.5,
  county_sheriff: 4,
  district_attorney: 5,
  us_house: 6,
  state_senate: 7,
  state_house: 8,
  us_senate: 9,
  us_president: 10,
  us_vice_president: 11,
  us_supreme_court: 12,
  us_circuit_court: 12.5,
  governor: 13,
  lieutenant_governor: 14,
  attorney_general: 15,
  secretary_of_state: 16,
  state_treasurer: 17,
  state_auditor: 18,
  state_supreme_court: 19,
};

export const SAMPLE_DRY_RUN_ZIPS = [
  { zip: "97209", label: "Portland, OR (Unambiguous ZIP)" },
  { zip: "97035", label: "Lake Oswego / SW Portland / Tigard, OR (Split ZIP)" },
  { zip: "60602", label: "Chicago, IL (Unambiguous ZIP)" },
];

function formatDateValue(value: unknown): string | null {
  if (!value) return null;
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  const str = String(value);
  return str.length >= 10 ? str.slice(0, 10) : str;
}

function formatIsoTimestamp(value: unknown): string {
  if (!value) return new Date().toISOString();
  if (value instanceof Date) {
    return value.toISOString();
  }
  return new Date(String(value)).toISOString();
}

interface ZipMapJoinedRow {
  jurisdiction_id: number;
  is_ambiguous: boolean;
  refinement_hint: string | null;
  level: JurisdictionLevel;
  category: string;
  state_code: string;
  name: string;
  external_ocd_id: string | null;
}

interface OfficialPreviewRow {
  id: number;
  jurisdiction_id: number;
  full_name: string;
  role_title: string;
  party: string | null;
}

function buildAreaPresetsForZip(
  zip5: string,
  sharedIds: number[],
  options: DisambiguationOption[],
  ambiguousGroupCount: number
): AreaPresetOption[] {
  // Check if this is the deterministic PGlite dry-run 97035 dataset (matching its exact seeded IDs)
  const hasDryRun97035Ids =
    zip5 === "97035" &&
    options.some((o) => o.jurisdiction_id === 13 && o.name === "City of Lake Oswego") &&
    options.some((o) => o.jurisdiction_id === 12 && o.name === "City of Portland");

  if (hasDryRun97035Ids) {
    const findOfficials = (ids: number[]) =>
      options
        .filter((o) => ids.includes(o.jurisdiction_id))
        .flatMap((o) =>
          o.officials.map((off) => ({
            full_name: off.full_name,
            role_title: off.role_title,
            party: off.party,
          }))
        );

    return [
      {
        id: "lake-oswego",
        label: "Lake Oswego",
        neighborhoodClue:
          "Mountain Park, Kruse Way, Lake Grove, and neighborhoods south of Tryon Creek",
        jurisdictionIds: Array.from(new Set([...sharedIds, 13, 3, 8, 9])).sort(
          (a, b) => a - b
        ),
        officialsPreview: findOfficials([13, 3, 8, 9]),
      },
      {
        id: "sw-portland",
        label: "Southwest Portland (Tryon Creek border)",
        neighborhoodClue:
          "Neighborhoods north of Tryon Creek State Natural Area and along SW Terwilliger Blvd",
        jurisdictionIds: Array.from(new Set([...sharedIds, 12, 2, 8, 9])).sort(
          (a, b) => a - b
        ),
        officialsPreview: findOfficials([12, 2, 8, 9]),
      },
      {
        id: "tigard",
        label: "Tigard (I-5 / Bonita Rd corridor)",
        neighborhoodClue:
          "Western edge of ZIP 97035 near I-5, Bonita Rd, and Bridgeport Village corridor",
        jurisdictionIds: Array.from(new Set([...sharedIds, 14, 4, 10, 11])).sort(
          (a, b) => a - b
        ),
        officialsPreview: findOfficials([14, 4, 10, 11]),
      },
    ];
  }

  // For nationwide split ZIPs with a single ambiguous office category (e.g., split across 2 House
  // districts or 2 municipalities), generate 1-click plain-English cards with current officeholders.
  // When multiple categories split simultaneously, return [] so the UI opens the exact address
  // matcher + office-by-office selector directly without dropping any overlapping districts.
  if (ambiguousGroupCount !== 1) {
    return [];
  }

  return options.map((opt) => ({
    id: `jurisdiction-${opt.jurisdiction_id}`,
    label: opt.name,
    neighborhoodClue: opt.refinement_hint ?? "Select this district area",
    jurisdictionIds: Array.from(new Set([...sharedIds, opt.jurisdiction_id])).sort(
      (a, b) => a - b
    ),
    officialsPreview: opt.officials.map((off) => ({
      full_name: off.full_name,
      role_title: off.role_title,
      party: off.party,
    })),
  }));
}

/**
 * Resolves a user's ZIP code or transient street address into public jurisdiction IDs
 * or an inline split-ZIP disambiguation prompt.
 *
 * PRIVACY: Never persists, logs, or echoes back raw street addresses.
 */
export async function lookupJurisdictions(
  rawInput: string,
  scopedZip?: string
): Promise<LookupResponse> {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      status: "not_found",
      message: "Enter a 5-digit ZIP code or street address to look up your officials.",
      sampleZips: SAMPLE_DRY_RUN_ZIPS,
    };
  }

  // 1. If the user entered a street address (anything beyond a plain 5-digit ZIP)
  if (!isPureZipInput(trimmed)) {
    const matched = await resolveTransientAddressInMemory(trimmed, scopedZip);
    if (matched) {
      return {
        status: "resolved",
        jurisdictionIds: matched.jurisdictionIds.sort((a, b) => a - b),
        areaSummary: matched.areaSummary,
        resolvedVia: "transient_address",
      };
    }

    // If the address contained a known ZIP but no specific street clue, fall through to ZIP lookup
    // while immediately discarding the street string.
    const fallbackZip = extractZip5(trimmed) ?? scopedZip ?? null;
    if (!fallbackZip) {
      return {
        status: "not_found",
        message:
          "No dry-run records matched that address. Try one of the sample ZIP codes below or include a ZIP code (e.g., 97035, 97209, or 60602).",
        sampleZips: SAMPLE_DRY_RUN_ZIPS,
      };
    }
    return lookupByZip5(fallbackZip);
  }

  // 2. Pure 5-digit ZIP (or ZIP+4) lookup
  const zip5 = extractZip5(trimmed);
  if (!zip5) {
    return {
      status: "not_found",
      message: "Please enter a valid 5-digit ZIP code or street address.",
      sampleZips: SAMPLE_DRY_RUN_ZIPS,
    };
  }

  const strippedZipPlus4 = /^\s*\d{5}-\d{4}\s*$/.test(trimmed);
  return lookupByZip5(zip5, strippedZipPlus4);
}

async function lookupByZip5(
  zip5: string,
  strippedZipPlus4 = false
): Promise<LookupResponse> {
  const rows = await query<ZipMapJoinedRow>(
    `SELECT
       z.jurisdiction_id,
       z.is_ambiguous,
       z.refinement_hint,
       j.level,
       j.category,
       TRIM(j.state_code) AS state_code,
       j.name,
       j.external_ocd_id
     FROM zip_jurisdiction_map z
     JOIN jurisdictions j ON j.id = z.jurisdiction_id
     WHERE z.zip5 = $1
     ORDER BY j.level, j.category, j.id`,
    [zip5]
  );

  if (rows.length === 0) {
    return {
      status: "not_found",
      message: `ZIP code ${zip5} is not in this local dry-run dataset yet. Try one of the seeded sample ZIP codes below.`,
      sampleZips: SAMPLE_DRY_RUN_ZIPS,
    };
  }

  const hasAmbiguous = rows.some((r) => r.is_ambiguous);
  if (!hasAmbiguous) {
    const ids = Array.from(new Set(rows.map((r) => Number(r.jurisdiction_id)))).sort(
      (a, b) => a - b
    );
    const municipal = rows.find((r) => r.level === "municipal");
    const stateCode =
      rows.find((r) => r.state_code !== "US")?.state_code ?? rows[0].state_code;
    const areaSummary = municipal
      ? `${municipal.name}, ${stateCode} (ZIP ${zip5})`
      : `${stateCode} (ZIP ${zip5})`;

    return {
      status: "resolved",
      jurisdictionIds: ids,
      areaSummary,
      resolvedVia: "zip",
    };
  }

  // Split ZIP: fetch current officeholder names so voters never have to guess district numbers
  const ambiguousRows = rows.filter((r) => r.is_ambiguous);
  const sharedRows = rows.filter((r) => !r.is_ambiguous);
  const ambiguousIds = Array.from(
    new Set(ambiguousRows.map((r) => Number(r.jurisdiction_id)))
  );

  const officialPreviews = await query<OfficialPreviewRow>(
    `SELECT id, jurisdiction_id, full_name, role_title, party
     FROM officials
     WHERE jurisdiction_id = ANY($1::int[])
     ORDER BY id`,
    [ambiguousIds]
  );

  const officialsByJurisdiction = new Map<number, OfficialPreviewRow[]>();
  for (const off of officialPreviews) {
    const jid = Number(off.jurisdiction_id);
    const list = officialsByJurisdiction.get(jid) ?? [];
    list.push({
      id: Number(off.id),
      jurisdiction_id: jid,
      full_name: off.full_name,
      role_title: off.role_title,
      party: off.party,
    });
    officialsByJurisdiction.set(jid, list);
  }

  const allOptions: DisambiguationOption[] = ambiguousRows.map((r) => ({
    jurisdiction_id: Number(r.jurisdiction_id),
    level: r.level,
    category: r.category,
    name: r.name,
    refinement_hint: r.refinement_hint,
    officials: (officialsByJurisdiction.get(Number(r.jurisdiction_id)) ?? []).map(
      (o) => ({
        id: o.id,
        full_name: o.full_name,
        role_title: o.role_title,
        party: o.party,
      })
    ),
  }));

  const groupMap = new Map<string, DisambiguationGroup>();
  for (const opt of allOptions) {
    const existing = groupMap.get(opt.category);
    if (existing) {
      existing.options.push(opt);
    } else {
      groupMap.set(opt.category, {
        category: opt.category,
        label: CATEGORY_LABELS[opt.category] ?? opt.category,
        level: opt.level,
        options: [opt],
      });
    }
  }

  const ambiguousGroups = Array.from(groupMap.values()).sort(
    (a, b) => (CATEGORY_ORDER[a.category] ?? 99) - (CATEGORY_ORDER[b.category] ?? 99)
  );

  const sharedJurisdictions: JurisdictionRecord[] = sharedRows.map((r) => ({
    id: Number(r.jurisdiction_id),
    level: r.level,
    category: r.category,
    state_code: r.state_code,
    name: r.name,
    external_ocd_id: r.external_ocd_id,
  }));

  const sharedIds = sharedJurisdictions.map((j) => j.id);
  const areaPresets = buildAreaPresetsForZip(
    zip5,
    sharedIds,
    allOptions,
    ambiguousGroups.length
  );

  return {
    status: "ambiguous",
    zip5,
    ...(strippedZipPlus4 ? { strippedZipPlus4: true } : {}),
    sharedJurisdictions,
    areaPresets,
    ambiguousGroups,
  };
}

interface OfficialJoinedRow {
  id: number;
  jurisdiction_id: number;
  level: JurisdictionLevel;
  category: string;
  state_code: string;
  jurisdiction_name: string;
  external_ocd_id: string | null;
  full_name: string;
  role_title: string;
  party: string | null;
  term_start: unknown;
  term_end: unknown;
  office_phone: string | null;
  office_address?: string | null;
  website_url: string | null;
  email_or_form: string | null;
  social_links?: unknown;
  governance_note: string | null;
  birth_date: unknown;
  selection_method?: SelectionMethod | null;
  appointed_by?: string | null;
  external_ids?: unknown;
  last_synced_at: unknown;
}

interface UpcomingElectionRow {
  official_id: number | null;
  jurisdiction_id: number;
  election_date: unknown;
  election_type: "general" | "primary" | "runoff" | "special";
  status: "scheduled" | "projected";
}

function parseSocialLinks(raw: unknown): SocialLinks | null {
  if (!raw) return null;
  let obj: Record<string, unknown> | null = null;
  if (typeof raw === "object") {
    obj = raw as Record<string, unknown>;
  } else if (typeof raw === "string") {
    try {
      obj = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return null;
    }
  }
  if (!obj) return null;
  const cleaned: SocialLinks = {};
  if (typeof obj.twitter === "string" && obj.twitter.trim()) cleaned.twitter = obj.twitter.trim();
  if (typeof obj.facebook === "string" && obj.facebook.trim()) cleaned.facebook = obj.facebook.trim();
  if (typeof obj.instagram === "string" && obj.instagram.trim()) cleaned.instagram = obj.instagram.trim();
  if (typeof obj.youtube === "string" && obj.youtube.trim()) cleaned.youtube = obj.youtube.trim();
  return Object.keys(cleaned).length > 0 ? cleaned : null;
}

export async function getOfficialsByJurisdictionIds(
  rawIds: number[]
): Promise<GroupedOfficialsResponse> {
  const validIds = Array.from(
    new Set(rawIds.filter((n) => Number.isInteger(n) && n > 0))
  ).sort((a, b) => a - b);

  if (validIds.length === 0) {
    return {
      jurisdictionIds: [],
      areaSummary: "",
      lastSyncedAt: null,
      groups: { federal: [], state: [], municipal: [] },
      dbMode: getDbMode(),
    };
  }

  // Expand any selected municipal `mayor` jurisdiction to automatically include the matching `police_chief`
  // jurisdiction for the same city (so split-ZIP voters never have to pick their city twice).
  const expandedIdRows = await query<{ id: number }>(
    `SELECT id FROM jurisdictions WHERE id = ANY($1::int[])
     UNION
     SELECT pc.id
     FROM jurisdictions m
     JOIN jurisdictions pc
       ON pc.external_ocd_id = m.external_ocd_id
      AND pc.category = 'police_chief'
     WHERE m.id = ANY($1::int[])
       AND m.category = 'mayor'
       AND m.external_ocd_id IS NOT NULL`,
    [validIds]
  );
  const queryIds = Array.from(
    new Set([...validIds, ...expandedIdRows.map((r) => Number(r.id))])
  ).sort((a, b) => a - b);

  const [rows, upcomingRows] = await Promise.all([
    query<OfficialJoinedRow>(
      `SELECT
         o.id,
         o.jurisdiction_id,
         j.level,
         j.category,
         TRIM(j.state_code) AS state_code,
         j.name AS jurisdiction_name,
         j.external_ocd_id,
         o.full_name,
         o.role_title,
         o.party,
         o.term_start,
         o.term_end,
         o.office_phone,
         o.office_address,
         o.website_url,
         o.email_or_form,
         o.social_links,
         o.governance_note,
         o.birth_date,
         o.selection_method,
         o.appointed_by,
         o.last_synced_at
       FROM officials o
       JOIN jurisdictions j ON j.id = o.jurisdiction_id
       WHERE o.jurisdiction_id = ANY($1::int[])
       ORDER BY
         CASE j.level WHEN 'federal' THEN 1 WHEN 'state' THEN 2 ELSE 3 END,
         CASE j.category
           WHEN 'us_senate' THEN 1
           WHEN 'us_house' THEN 2
           WHEN 'us_president' THEN 3
           WHEN 'us_vice_president' THEN 4
           WHEN 'us_supreme_court' THEN 5
           WHEN 'us_circuit_court' THEN 6
           WHEN 'governor' THEN 7
           WHEN 'lieutenant_governor' THEN 8
           WHEN 'attorney_general' THEN 9
           WHEN 'secretary_of_state' THEN 10
           WHEN 'state_treasurer' THEN 11
           WHEN 'state_auditor' THEN 12
           WHEN 'state_senate' THEN 13
           WHEN 'state_house' THEN 14
           WHEN 'state_supreme_court' THEN 15
           WHEN 'mayor' THEN 16
           WHEN 'city_council' THEN 16.5
           WHEN 'police_chief' THEN 17
           WHEN 'county_executive' THEN 18
           WHEN 'county_commission' THEN 18.5
           WHEN 'county_sheriff' THEN 19
           WHEN 'district_attorney' THEN 20
           ELSE 21
         END,
         CASE WHEN j.category IN ('state_supreme_court', 'us_supreme_court', 'us_circuit_court') AND o.role_title ILIKE 'Chief %' THEN 0 ELSE 1 END,
         CASE WHEN j.category IN ('state_supreme_court', 'us_supreme_court', 'us_circuit_court') THEN o.term_start END ASC NULLS LAST,
         o.id`,
      [queryIds]
    ),
    query<UpcomingElectionRow>(
      `SELECT official_id, jurisdiction_id, election_date, election_type, status
       FROM elections
       WHERE jurisdiction_id = ANY($1::int[])
         AND status IN ('scheduled', 'projected')
       ORDER BY election_date ASC`,
      [queryIds]
    ),
  ]);

  const nextByOfficial = new Map<number, NextElectionSummary>();
  const nextByJurisdiction = new Map<number, NextElectionSummary>();
  for (const row of upcomingRows) {
    const summary: NextElectionSummary = {
      election_date: formatDateValue(row.election_date) ?? "",
      election_type: row.election_type,
      status: row.status,
    };
    if (row.official_id != null && !nextByOfficial.has(Number(row.official_id))) {
      nextByOfficial.set(Number(row.official_id), summary);
    }
    if (!nextByJurisdiction.has(Number(row.jurisdiction_id))) {
      nextByJurisdiction.set(Number(row.jurisdiction_id), summary);
    }
  }

  const federalOfficialIds = rows
    .filter(
      (r) =>
        r.level === "federal" &&
        r.category !== "us_supreme_court" &&
        r.category !== "us_circuit_court"
    )
    .map((r) => Number(r.id));

  const fecIdByOfficial = new Map<number, string>();
  const aipacTotalByOfficial = new Map<number, number>();

  if (federalOfficialIds.length > 0) {
    try {
      const [cfRows, pacRows] = await Promise.all([
        query<{
          official_id: number;
          fec_candidate_id: string;
        }>(
          `SELECT DISTINCT ON (official_id) official_id, fec_candidate_id
           FROM campaign_finance
           WHERE official_id = ANY($1::int[])
           ORDER BY official_id, cycle DESC`,
          [federalOfficialIds]
        ),
        query<{
          official_id: number;
          total_amount: string | number;
        }>(
          `SELECT official_id, COALESCE(SUM(total_amount), 0) AS total_amount
           FROM campaign_finance_pacs
           WHERE official_id = ANY($1::int[])
             AND committee_id IN ('C00797670', 'C00799031')
           GROUP BY official_id`,
          [federalOfficialIds]
        ),
      ]);
      for (const r of cfRows) {
        const oid = Number(r.official_id);
        fecIdByOfficial.set(oid, r.fec_candidate_id);
        aipacTotalByOfficial.set(oid, 0);
      }
      for (const r of pacRows) {
        aipacTotalByOfficial.set(Number(r.official_id), Number(r.total_amount) || 0);
      }
    } catch {
      // Gracefully degrade if finance tables are not yet provisioned
    }
  }

  const groups: GroupedOfficialsResponse["groups"] = {
    federal: [],
    state: [],
    municipal: [],
  };

  let latestSync: string | null = null;
  let municipalName: string | null = null;
  let stateCode: string | null = null;

  const todayIso = new Date().toISOString().slice(0, 10);

  // Detect jurisdictions that have an incoming successor taking office soon
  const incomingJurisdictions = new Set<number>();
  for (const row of rows) {
    const ts = formatDateValue(row.term_start);
    if (ts && ts > todayIso) {
      incomingJurisdictions.add(Number(row.jurisdiction_id));
    }
  }

  for (const row of rows) {
    const syncedIso = formatIsoTimestamp(row.last_synced_at);
    if (!latestSync || syncedIso > latestSync) {
      latestSync = syncedIso;
    }
    if (!stateCode && row.state_code !== "US") stateCode = row.state_code;
    if (row.level === "municipal" && !municipalName) {
      municipalName = row.jurisdiction_name;
    }

    const officialId = Number(row.id);
    const jurisdictionId = Number(row.jurisdiction_id);
    const termStart = formatDateValue(row.term_start);
    const termEnd = formatDateValue(row.term_end);
    const birthDate = formatDateValue(row.birth_date);
    const isIncoming = Boolean(termStart && termStart > todayIso);

    const hasOwnUpcoming = nextByOfficial.has(officialId);
    const termEndingSoon = Boolean(
      termEnd && termEnd >= todayIso && termEnd <= "2027-02-01"
    );
    const singleSeatHasSuccessor =
      !isIncoming &&
      row.category !== "us_senate" &&
      incomingJurisdictions.has(jurisdictionId);
    const senateSeatHasSuccessor =
      !isIncoming &&
      row.category === "us_senate" &&
      incomingJurisdictions.has(jurisdictionId) &&
      termEndingSoon;
    const termEndingWithoutReelection =
      !isIncoming && !hasOwnUpcoming && termEndingSoon;
    const selectionMethod: SelectionMethod = row.selection_method ?? "elected";
    const isOutgoing =
      selectionMethod !== "appointed" &&
      row.category !== "state_supreme_court" &&
      row.category !== "us_supreme_court" &&
      row.category !== "us_circuit_court" &&
      (singleSeatHasSuccessor ||
        senateSeatHasSuccessor ||
        termEndingWithoutReelection);

    const item: OfficialCardItem = {
      id: officialId,
      jurisdiction_id: jurisdictionId,
      level: row.level,
      category: row.category,
      state_code: row.state_code,
      jurisdiction_name: row.jurisdiction_name,
      full_name: row.full_name,
      role_title: row.role_title,
      party: row.party,
      term_start: termStart,
      term_end: termEnd,
      office_phone: row.office_phone,
      office_address: row.office_address ?? null,
      website_url: row.website_url,
      email_or_form: row.email_or_form,
      social_links: parseSocialLinks(row.social_links),
      governance_note: row.governance_note,
      birth_date: birthDate,
      age: computeAgeYears(birthDate),
      selection_method: selectionMethod,
      appointed_by: row.appointed_by ?? null,
      fec_candidate_id: fecIdByOfficial.get(officialId) ?? null,
      aipac_fec_total: aipacTotalByOfficial.has(officialId)
        ? aipacTotalByOfficial.get(officialId)!
        : null,
      last_synced_at: syncedIso,
      is_incoming: isIncoming,
      is_outgoing: isOutgoing,
      next_election:
        isOutgoing || selectionMethod === "appointed"
          ? null
          : row.category === "state_supreme_court" ||
              row.category === "us_supreme_court" ||
              row.category === "us_circuit_court"
            ? (nextByOfficial.get(officialId) ?? null)
            : (nextByOfficial.get(officialId) ??
              nextByJurisdiction.get(jurisdictionId) ??
              null),
    };

    groups[row.level].push(item);
  }

  // Deduplicate dual-hatted statewide officers (e.g., Secretary of State who also serves as State Auditor)
  const STATEWIDE_EXEC_SET = new Set([
    "governor",
    "lieutenant_governor",
    "attorney_general",
    "secretary_of_state",
    "state_treasurer",
    "state_auditor",
  ]);
  const dedupedState: OfficialCardItem[] = [];
  const stateExecByName = new Map<string, OfficialCardItem>();
  for (const item of groups.state) {
    if (STATEWIDE_EXEC_SET.has(item.category) && !item.is_incoming) {
      const nameKey = item.full_name.trim().toLowerCase();
      const existing = stateExecByName.get(nameKey);
      if (existing) {
        const secondaryShort = item.role_title
          .replace(/\s+of\s+.+$/i, "")
          .trim();
        if (
          secondaryShort &&
          !existing.role_title.toLowerCase().includes(secondaryShort.toLowerCase())
        ) {
          existing.role_title = existing.role_title.includes(" of ")
            ? existing.role_title.replace(
                /\s+of\s+/i,
                ` & ${secondaryShort} of `
              )
            : `${existing.role_title} & ${secondaryShort}`;
        }
        continue;
      }
      stateExecByName.set(nameKey, item);
    }
    dedupedState.push(item);
  }
  groups.state = dedupedState;

  // Keep sitting officials first, followed immediately by incoming officials-elect
  for (const level of ["federal", "state", "municipal"] as const) {
    groups[level].sort((a, b) => {
      if (a.is_incoming !== b.is_incoming) return a.is_incoming ? 1 : -1;
      return 0;
    });
  }

  const areaSummary =
    municipalName && stateCode
      ? `${municipalName}, ${stateCode}`
      : stateCode
        ? `Public Jurisdictions (${stateCode})`
        : "Selected Public Jurisdictions";

  return {
    jurisdictionIds: validIds,
    areaSummary,
    lastSyncedAt: latestSync,
    groups,
    dbMode: getDbMode(),
  };
}

export async function getOfficialDetail(
  officialId: number
): Promise<OfficialDetailResponse | null> {
  if (!Number.isInteger(officialId) || officialId <= 0) {
    return null;
  }

  const rows = await query<OfficialJoinedRow>(
    `SELECT
       o.id,
       o.jurisdiction_id,
       j.level,
       j.category,
       TRIM(j.state_code) AS state_code,
       j.name AS jurisdiction_name,
       j.external_ocd_id,
       o.full_name,
       o.role_title,
       o.party,
       o.term_start,
       o.term_end,
       o.office_phone,
       o.office_address,
       o.website_url,
       o.email_or_form,
       o.social_links,
       o.governance_note,
       o.birth_date,
       o.selection_method,
       o.appointed_by,
       o.external_ids,
       o.last_synced_at
     FROM officials o
     JOIN jurisdictions j ON j.id = o.jurisdiction_id
     WHERE o.id = $1
     LIMIT 1`,
    [officialId]
  );

  if (rows.length === 0) return null;
  const row = rows[0];

  const todayIso = new Date().toISOString().slice(0, 10);
  const termStart = formatDateValue(row.term_start);
  const termEnd = formatDateValue(row.term_end);
  const birthDate = formatDateValue(row.birth_date);
  const isIncoming = Boolean(termStart && termStart > todayIso);
  const termEndingSoon = Boolean(
    termEnd && termEnd >= todayIso && termEnd <= "2027-02-01"
  );
  const selectionMethod: SelectionMethod = row.selection_method ?? "elected";

  const STATEWIDE_CATEGORIES = new Set([
    "us_president",
    "us_vice_president",
    "us_supreme_court",
    "us_circuit_court",
    "us_senate",
    "governor",
    "lieutenant_governor",
    "attorney_general",
    "secretary_of_state",
    "state_treasurer",
    "state_auditor",
    "state_supreme_court",
  ]);
  const isStatewideOffice =
    STATEWIDE_CATEGORIES.has(row.category) ||
    (row.category === "us_house" && /at-large/i.test(row.jurisdiction_name));
  const isNationalOffice = row.state_code.trim().toUpperCase() === "US";
  const isLegislativeCategory =
    row.category === "us_house" ||
    row.category === "us_senate" ||
    row.category === "state_senate" ||
    row.category === "state_house" ||
    row.category === "city_council" ||
    row.category === "county_commission";
  const isJudicialCategory =
    row.category === "state_supreme_court" ||
    row.category === "us_supreme_court" ||
    row.category === "us_circuit_court";
  const hasFederalFinance =
    row.level === "federal" &&
    row.category !== "us_supreme_court" &&
    row.category !== "us_circuit_court";
  const needSuccessorCheck =
    !isIncoming &&
    selectionMethod !== "appointed" &&
    !isJudicialCategory &&
    (row.category !== "us_senate" || termEndingSoon);

  // Run all independent profile queries in parallel (cuts 8-14 sequential round-trips down to 1 batch)
  const [
    electionRows,
    voteRows,
    hasIncomingSuccessor,
    financeBundle,
    activeBills,
    governorActions,
    judicialOpinions,
    dojMentions,
    coverageSummary,
    bioBundle,
    sponsoredBills,
    executiveOrders,
    stockDisclosures,
  ] = await Promise.all([
    query<{
      id: number;
      jurisdiction_id: number;
      official_id: number | null;
      election_date: unknown;
      election_type: ElectionRecord["election_type"];
      status: ElectionRecord["status"];
      candidate_name: string | null;
      candidate_party: string | null;
      is_incumbent: boolean | null;
      vote_count: number | null;
      vote_share_pct: string | null;
      won_race: boolean | null;
    }>(
      `WITH target_races AS (
         SELECT DISTINCT election_date, election_type
         FROM elections
         WHERE status = 'completed'
           AND jurisdiction_id = $2
           AND official_id = $1
       ),
       fallback_race AS (
         SELECT election_date, election_type
         FROM elections
         WHERE status = 'completed'
           AND jurisdiction_id = $2
           AND NOT EXISTS (SELECT 1 FROM target_races)
         ORDER BY election_date DESC
         LIMIT 1
       ),
       selected_races AS (
         SELECT election_date, election_type FROM target_races
         UNION
         SELECT election_date, election_type FROM fallback_race
       )
       SELECT
         e.id, e.jurisdiction_id, e.official_id, e.election_date, e.election_type, e.status,
         e.candidate_name, e.candidate_party, e.is_incumbent,
         e.vote_count, e.vote_share_pct, e.won_race
       FROM elections e
       WHERE (
         e.status IN ('scheduled', 'projected')
         AND (e.official_id = $1 OR (e.official_id IS NULL AND e.jurisdiction_id = $2))
       ) OR (
         e.status = 'completed'
         AND e.jurisdiction_id = $2
         AND EXISTS (
           SELECT 1 FROM selected_races sr
           WHERE sr.election_date = e.election_date
             AND sr.election_type = e.election_type
         )
       )
       ORDER BY e.election_date DESC, e.vote_count DESC NULLS LAST, e.id ASC`,
      [officialId, Number(row.jurisdiction_id)]
    ),
    isLegislativeCategory
      ? query<{
          vote_id: number;
          roll_call_id: number;
          bill_number: string;
          title: string;
          summary: string | null;
          vote_date: unknown;
          chamber: string;
          result: string | null;
          source_url: string | null;
          position: RollCallVoteRecord["position"];
        }>(
          `SELECT
             ov.id AS vote_id,
             bv.id AS roll_call_id,
             bv.bill_number,
             bv.title,
             bv.summary,
             bv.vote_date,
             bv.chamber,
             bv.result,
             bv.source_url,
             ov.position
           FROM official_votes ov
           JOIN bills_and_votes bv ON bv.id = ov.roll_call_id
           WHERE ov.official_id = $1
           ORDER BY bv.vote_date DESC, bv.id DESC`,
          [officialId]
        )
      : Promise.resolve([]),
    needSuccessorCheck
      ? query<{ id: number }>(
          `SELECT id
           FROM officials
           WHERE jurisdiction_id = $1
             AND id <> $2
             AND term_start > $3::date
           LIMIT 1`,
          [Number(row.jurisdiction_id), officialId, todayIso]
        ).then((r) => r.length > 0)
      : Promise.resolve(false),
    hasFederalFinance
      ? (async () => {
          try {
            const [cfRows, pacRows] = await Promise.all([
              query<{
                cycle: number;
                fec_candidate_id: string;
                total_receipts: string | number;
                total_disbursements: string | number;
                cash_on_hand: string | number;
                individual_contributions: string | number;
                pac_contributions: string | number;
                party_contributions: string | number;
                candidate_self_funding: string | number;
                debts_owed: string | number;
                coverage_end_date: unknown;
                source_url: string;
                last_synced_at: unknown;
              }>(
                `SELECT
                   cycle,
                   fec_candidate_id,
                   total_receipts,
                   total_disbursements,
                   cash_on_hand,
                   individual_contributions,
                   pac_contributions,
                   party_contributions,
                   candidate_self_funding,
                   debts_owed,
                   coverage_end_date,
                   source_url,
                   last_synced_at
                 FROM campaign_finance
                 WHERE official_id = $1
                 ORDER BY cycle DESC`,
                [officialId]
              ),
              query<{
                committee_id: string;
                committee_name: string;
                total_amount: string | number;
                cycle_range: string;
                source_url: string;
              }>(
                `SELECT
                   committee_id,
                   committee_name,
                   total_amount,
                   cycle_range,
                   source_url
                 FROM campaign_finance_pacs
                 WHERE official_id = $1
                 ORDER BY total_amount DESC`,
                [officialId]
              ),
            ]);

            const cf: CampaignFinanceSummary[] = cfRows.map((c) => ({
              cycle: Number(c.cycle),
              fec_candidate_id: c.fec_candidate_id,
              total_receipts: Number(c.total_receipts) || 0,
              total_disbursements: Number(c.total_disbursements) || 0,
              cash_on_hand: Number(c.cash_on_hand) || 0,
              individual_contributions: Number(c.individual_contributions) || 0,
              pac_contributions: Number(c.pac_contributions) || 0,
              party_contributions: Number(c.party_contributions) || 0,
              candidate_self_funding: Number(c.candidate_self_funding) || 0,
              debts_owed: Number(c.debts_owed) || 0,
              coverage_end_date: formatDateValue(c.coverage_end_date),
              source_url: c.source_url,
              last_synced_at: formatIsoTimestamp(c.last_synced_at),
            }));

            const allPacs: PacContributionItem[] = pacRows.map((p) => ({
              committee_id: p.committee_id,
              committee_name: p.committee_name,
              total_amount: Number(p.total_amount) || 0,
              cycle_range: p.cycle_range,
              source_url: p.source_url,
            }));

            const aipacSum = allPacs
              .filter(
                (p) =>
                  p.committee_id === "C00797670" ||
                  p.committee_id === "C00799031"
              )
              .reduce((acc, p) => acc + p.total_amount, 0);

            const aipacTotal =
              aipacSum > 0 || cf.length > 0
                ? Math.round(aipacSum * 100) / 100
                : null;

            return {
              campaignFinance: cf,
              topPacContributions: allPacs.slice(0, 8),
              aipacFecTotal: aipacTotal,
            };
          } catch {
            return {
              campaignFinance: [] as CampaignFinanceSummary[],
              topPacContributions: [] as PacContributionItem[],
              aipacFecTotal: null as number | null,
            };
          }
        })()
      : Promise.resolve({
          campaignFinance: [] as CampaignFinanceSummary[],
          topPacContributions: [] as PacContributionItem[],
          aipacFecTotal: null as number | null,
        }),
    isLegislativeCategory
      ? (async (): Promise<ActiveBillRecord[]> => {
          try {
            const abRows =
              row.level === "federal"
                ? await query<{
                    id: number;
                    level: "federal" | "state" | "municipal";
                    state_code: string;
                    chamber: string;
                    session: string;
                    bill_number: string;
                    title: string;
                    stage: string;
                    latest_action: string | null;
                    latest_action_date: unknown;
                    sponsor_name: string | null;
                    source_url: string | null;
                  }>(
                    `SELECT id, level, TRIM(state_code) AS state_code, chamber, session,
                            bill_number, title, stage, latest_action, latest_action_date,
                            sponsor_name, source_url
                     FROM active_bills
                     WHERE level = 'federal'
                       AND chamber IN ($1, 'both')
                     ORDER BY
                       CASE
                         WHEN stage ILIKE 'Passed%' OR stage = 'Floor Calendar' OR stage = 'Sent to Executive' THEN 0
                         WHEN stage = 'Reported from Committee' THEN 1
                         ELSE 2
                       END,
                       latest_action_date DESC,
                       id DESC
                     LIMIT 20`,
                    [row.category]
                  )
                : row.level === "municipal"
                  ? await query<{
                      id: number;
                      level: "federal" | "state" | "municipal";
                      state_code: string;
                      chamber: string;
                      session: string;
                      bill_number: string;
                      title: string;
                      stage: string;
                      latest_action: string | null;
                      latest_action_date: unknown;
                      sponsor_name: string | null;
                      source_url: string | null;
                    }>(
                      `SELECT id, level, TRIM(state_code) AS state_code, chamber, session,
                              bill_number, title, stage, latest_action, latest_action_date,
                              sponsor_name, source_url
                       FROM active_bills
                       WHERE level = 'municipal'
                         AND chamber = $1
                       ORDER BY latest_action_date DESC, id DESC
                       LIMIT 15`,
                      [row.external_ocd_id ?? ""]
                    )
                  : await query<{
                      id: number;
                      level: "federal" | "state" | "municipal";
                      state_code: string;
                      chamber: string;
                      session: string;
                      bill_number: string;
                      title: string;
                      stage: string;
                      latest_action: string | null;
                      latest_action_date: unknown;
                      sponsor_name: string | null;
                      source_url: string | null;
                    }>(
                      `SELECT id, level, TRIM(state_code) AS state_code, chamber, session,
                              bill_number, title, stage, latest_action, latest_action_date,
                              sponsor_name, source_url
                       FROM active_bills
                       WHERE level = 'state'
                         AND TRIM(state_code) = $1
                       ORDER BY
                         CASE
                           WHEN chamber = $2 THEN 0
                           ELSE 1
                         END,
                         latest_action_date DESC,
                         id DESC
                       LIMIT 15`,
                      [
                        row.state_code,
                        row.category === "state_senate" ? "upper" : "lower",
                      ]
                    );

            return abRows.map((b) => ({
              id: Number(b.id),
              level: b.level,
              state_code: b.state_code,
              chamber: b.chamber,
              session: b.session,
              bill_number: b.bill_number,
              title: b.title,
              stage: b.stage,
              latest_action: b.latest_action,
              latest_action_date: formatDateValue(b.latest_action_date) ?? "",
              sponsor_name: b.sponsor_name,
              source_url: b.source_url,
            }));
          } catch {
            return [];
          }
        })()
      : Promise.resolve([] as ActiveBillRecord[]),
    (row.category === "governor" || row.category === "us_president") && !isIncoming
      ? (async (): Promise<GovernorBillActionRecord[]> => {
          try {
            const gaRows = await query<{
              id: number;
              bill_number: string;
              title: string;
              session: string;
              action_type: GovernorBillActionRecord["action_type"];
              action_date: unknown;
              action_description: string | null;
              source_url: string | null;
            }>(
              `SELECT id, bill_number, title, session, action_type, action_date,
                      action_description, source_url
               FROM governor_bill_actions
               WHERE official_id = $1
               ORDER BY action_date DESC, id DESC
               LIMIT 40`,
              [officialId]
            );
            return gaRows.map((g) => ({
              id: Number(g.id),
              bill_number: g.bill_number,
              title: g.title,
              session: g.session,
              action_type: g.action_type,
              action_date: formatDateValue(g.action_date) ?? "",
              action_description: g.action_description,
              source_url: g.source_url,
            }));
          } catch {
            return [];
          }
        })()
      : Promise.resolve([] as GovernorBillActionRecord[]),
    isJudicialCategory
      ? (async (): Promise<JudicialOpinionRecord[]> => {
          try {
            const joRows = await query<{
              id: number;
              case_name: string;
              date_filed: unknown;
              citation: string | null;
              opinion_type: JudicialOpinionRecord["opinion_type"];
              summary: string | null;
              source_url: string | null;
            }>(
              `SELECT id, case_name, date_filed, citation, opinion_type, summary, source_url
               FROM judicial_opinions
               WHERE official_id = $1
               ORDER BY date_filed DESC, id DESC
               LIMIT 25`,
              [officialId]
            );
            return joRows.map((jo) => ({
              id: Number(jo.id),
              case_name: jo.case_name,
              date_filed: formatDateValue(jo.date_filed) ?? "",
              citation: jo.citation,
              opinion_type: jo.opinion_type,
              summary: jo.summary,
              source_url: jo.source_url,
            }));
          } catch {
            return [];
          }
        })()
      : Promise.resolve([] as JudicialOpinionRecord[]),
    row.level === "federal" || row.category === "governor"
      ? (async (): Promise<DojRecordMentionSummary | null> => {
          try {
            const dmRows = await query<{
              document_count: number;
              email_count: number;
              flight_count: number;
              context_note: string | null;
              index_url: string;
              doj_library_url: string;
              last_synced_at: unknown;
            }>(
              `SELECT document_count, email_count, flight_count, context_note,
                      index_url, doj_library_url, last_synced_at
               FROM doj_record_mentions
               WHERE official_id = $1 AND document_count > 0
               LIMIT 1`,
              [officialId]
            );
            if (!dmRows[0]) return null;
            return {
              document_count: Number(dmRows[0].document_count) || 0,
              email_count: Number(dmRows[0].email_count) || 0,
              flight_count: Number(dmRows[0].flight_count) || 0,
              context_note: dmRows[0].context_note,
              index_url: dmRows[0].index_url,
              doj_library_url: dmRows[0].doj_library_url,
              last_synced_at: formatIsoTimestamp(dmRows[0].last_synced_at),
            };
          } catch {
            return null;
          }
        })()
      : Promise.resolve(null as DojRecordMentionSummary | null),
    (async (): Promise<JurisdictionCoverageSummary | null> => {
      try {
        if (isNationalOffice) {
          // Nationwide federal offices cover all U.S. ZIPs — skip 33k-row COUNT(DISTINCT) scan
          return {
            is_statewide: true,
            total_zips: 0,
            partial_zips_count: 0,
            area_names: [],
            zips: [],
          };
        }
        if (isStatewideOffice) {
          const countRows = await query<{ cnt: string | number }>(
            `SELECT COUNT(DISTINCT zip5) AS cnt
             FROM zip_jurisdiction_map
             WHERE jurisdiction_id = $1`,
            [Number(row.jurisdiction_id)]
          );
          return {
            is_statewide: true,
            total_zips: Number(countRows[0]?.cnt) || 0,
            partial_zips_count: 0,
            area_names: [],
            zips: [],
          };
        }
        const zipRows =
          row.category === "police_chief" && row.external_ocd_id
            ? await query<{
                zip5: string;
                is_ambiguous: boolean;
                refinement_hint: string | null;
              }>(
                `SELECT DISTINCT ON (TRIM(z.zip5))
                   TRIM(z.zip5) AS zip5,
                   z.is_ambiguous,
                   z.refinement_hint
                 FROM zip_jurisdiction_map z
                 JOIN jurisdictions j ON j.id = z.jurisdiction_id
                 WHERE j.id = $1
                    OR (j.category = 'mayor' AND j.external_ocd_id = $2)
                 ORDER BY TRIM(z.zip5), z.is_ambiguous ASC`,
                [Number(row.jurisdiction_id), row.external_ocd_id]
              )
            : await query<{
                zip5: string;
                is_ambiguous: boolean;
                refinement_hint: string | null;
              }>(
                `SELECT DISTINCT ON (TRIM(zip5))
                   TRIM(zip5) AS zip5,
                   is_ambiguous,
                   refinement_hint
                 FROM zip_jurisdiction_map
                 WHERE jurisdiction_id = $1
                 ORDER BY TRIM(zip5), is_ambiguous ASC`,
                [Number(row.jurisdiction_id)]
              );

        const areaSet = new Set<string>();
        for (const zr of zipRows) {
          if (!zr.refinement_hint) continue;
          const coversMatch = zr.refinement_hint.match(
            /covers\s+([^)]+?)(?:\s+area)?\)/i
          );
          const rawList = coversMatch?.[1] ?? "";
          if (rawList) {
            for (const part of rawList.split(",")) {
              const clean = part.trim();
              if (clean.length >= 2 && clean.length <= 40) {
                areaSet.add(clean);
              }
            }
          }
        }

        const zips = zipRows.map((zr) => ({
          zip5: zr.zip5,
          is_partial: Boolean(zr.is_ambiguous),
        }));

        return {
          is_statewide: false,
          total_zips: zips.length,
          partial_zips_count: zips.filter((z) => z.is_partial).length,
          area_names: Array.from(areaSet).sort().slice(0, 18),
          zips,
        };
      } catch {
        return null;
      }
    })(),
    (async (): Promise<OfficialBioSummary> => {
      try {
        const bRows = await query<{
          bio_summary: string | null;
          education: unknown;
          prior_offices: unknown;
          bio_source_url: string | null;
          committees: unknown;
        }>(
          `SELECT bio_summary, education, prior_offices, bio_source_url, committees
           FROM officials
           WHERE id = $1
           LIMIT 1`,
          [officialId]
        );
        const r = bRows[0];
        if (!r) {
          return {
            bio_summary: null,
            education: [],
            prior_offices: [],
            bio_source_url: null,
            committees: [],
          };
        }
        const parseStrArr = (val: unknown): string[] => {
          if (Array.isArray(val)) return val.map((x) => String(x)).filter(Boolean);
          if (typeof val === "string") {
            try {
              const parsed = JSON.parse(val);
              return Array.isArray(parsed) ? parsed.map((x) => String(x)).filter(Boolean) : [];
            } catch {
              return [];
            }
          }
          return [];
        };
        const parseComms = (val: unknown): CommitteeAssignment[] => {
          const raw =
            Array.isArray(val)
              ? val
              : typeof val === "string"
                ? (() => {
                    try {
                      return JSON.parse(val);
                    } catch {
                      return [];
                    }
                  })()
                : [];
          if (!Array.isArray(raw)) return [];
          return raw
            .filter((x) => x && typeof x === "object" && typeof (x as { name?: unknown }).name === "string")
            .map((x) => {
              const obj = x as { name: string; role?: string | null; chamber?: string | null; url?: string | null };
              return {
                name: obj.name,
                role: obj.role ?? null,
                chamber: obj.chamber ?? null,
                url: obj.url ?? null,
              };
            });
        };
        return {
          bio_summary: r.bio_summary ?? null,
          education: parseStrArr(r.education),
          prior_offices: parseStrArr(r.prior_offices),
          bio_source_url: r.bio_source_url ?? null,
          committees: parseComms(r.committees),
        };
      } catch {
        return {
          bio_summary: null,
          education: [],
          prior_offices: [],
          bio_source_url: null,
          committees: [],
        };
      }
    })(),
    isLegislativeCategory && !isIncoming
      ? (async (): Promise<SponsoredBillRecord[]> => {
          try {
            const sbRows = await query<{
              id: number;
              bill_number: string;
              title: string;
              introduced_date: unknown;
              latest_action: string | null;
              latest_action_date: unknown;
              policy_area: string | null;
              source_url: string | null;
            }>(
              `SELECT id, bill_number, title, introduced_date, latest_action,
                      latest_action_date, policy_area, source_url
               FROM sponsored_bills
               WHERE official_id = $1
               ORDER BY COALESCE(latest_action_date, introduced_date) DESC NULLS LAST, id DESC
               LIMIT 15`,
              [officialId]
            );
            return sbRows.map((b) => ({
              id: Number(b.id),
              bill_number: b.bill_number,
              title: b.title,
              introduced_date: formatDateValue(b.introduced_date),
              latest_action: b.latest_action,
              latest_action_date: formatDateValue(b.latest_action_date),
              policy_area: b.policy_area,
              source_url: b.source_url,
            }));
          } catch {
            return [];
          }
        })()
      : Promise.resolve([] as SponsoredBillRecord[]),
    row.category === "us_president" && !isIncoming
      ? (async (): Promise<ExecutiveOrderRecord[]> => {
          try {
            const eoRows = await query<{
              id: number;
              document_number: string;
              executive_order_number: string | null;
              document_type: string;
              title: string;
              signing_date: unknown;
              publication_date: unknown;
              abstract: string | null;
              source_url: string;
            }>(
              `SELECT id, document_number, executive_order_number, document_type,
                      title, signing_date, publication_date, abstract, source_url
               FROM executive_orders
               WHERE official_id = $1
               ORDER BY COALESCE(signing_date, publication_date) DESC, id DESC
               LIMIT 40`,
              [officialId]
            );
            return eoRows.map((eo) => ({
              id: Number(eo.id),
              document_number: eo.document_number,
              executive_order_number: eo.executive_order_number,
              document_type: eo.document_type,
              title: eo.title,
              signing_date: formatDateValue(eo.signing_date),
              publication_date: formatDateValue(eo.publication_date) ?? "",
              abstract: eo.abstract,
              source_url: eo.source_url,
            }));
          } catch {
            return [];
          }
        })()
      : Promise.resolve([] as ExecutiveOrderRecord[]),
    (row.category === "us_house" || row.category === "us_senate") && !isIncoming
      ? (async (): Promise<StockDisclosureRecord[]> => {
          try {
            const sdRows = await query<{
              id: number;
              chamber: "House" | "Senate";
              filing_id: string;
              filing_date: unknown;
              transaction_date: unknown;
              asset_description: string;
              ticker: string | null;
              transaction_type: string | null;
              amount_range: string | null;
              owner: string | null;
              source_url: string;
            }>(
              `SELECT id, chamber, filing_id, filing_date, transaction_date,
                      asset_description, ticker, transaction_type, amount_range, owner, source_url
               FROM stock_disclosures
               WHERE official_id = $1
               ORDER BY COALESCE(transaction_date, filing_date) DESC, id DESC
               LIMIT 25`,
              [officialId]
            );
            return sdRows.map((sd) => ({
              id: Number(sd.id),
              chamber: sd.chamber,
              filing_id: sd.filing_id,
              filing_date: formatDateValue(sd.filing_date) ?? "",
              transaction_date: formatDateValue(sd.transaction_date),
              asset_description: sd.asset_description,
              ticker: sd.ticker,
              transaction_type: sd.transaction_type,
              amount_range: sd.amount_range,
              owner: sd.owner,
              source_url: sd.source_url,
            }));
          } catch {
            return [];
          }
        })()
      : Promise.resolve([] as StockDisclosureRecord[]),
  ]);

  const { campaignFinance, topPacContributions, aipacFecTotal } = financeBundle;

  const elections: ElectionRecord[] = electionRows.map((e) => ({
    id: Number(e.id),
    jurisdiction_id: Number(e.jurisdiction_id),
    official_id: e.official_id != null ? Number(e.official_id) : null,
    election_date: formatDateValue(e.election_date) ?? "",
    election_type: e.election_type,
    status: e.status,
    candidate_name: e.candidate_name,
    candidate_party: e.candidate_party,
    is_incumbent: e.is_incumbent,
    vote_count: e.vote_count != null ? Number(e.vote_count) : null,
    vote_share_pct:
      e.vote_share_pct != null ? String(e.vote_share_pct) : null,
    won_race: e.won_race,
  }));

  const upcomingElections = elections
    .filter((e) => e.status === "scheduled" || e.status === "projected")
    .sort((a, b) => a.election_date.localeCompare(b.election_date));

  const completedRows = elections.filter((e) => e.status === "completed");

  const unlinkedNames = Array.from(
    new Set(
      completedRows
        .filter((e) => e.official_id == null && e.candidate_name)
        .map((e) => e.candidate_name!.trim().toLowerCase())
        .filter(
          (n) =>
            n.length >= 4 &&
            !["all others", "others", "other", "write-in", "write-ins"].includes(
              n
            )
        )
    )
  );

  const sameStateOfficialIdByName = new Map<string, number>();
  if (unlinkedNames.length > 0) {
    const matched = await query<{ id: number; norm_name: string }>(
      `SELECT o.id, LOWER(TRIM(o.full_name)) AS norm_name
       FROM officials o
       INNER JOIN jurisdictions j ON j.id = o.jurisdiction_id
       WHERE TRIM(j.state_code) = $1
         AND LOWER(TRIM(o.full_name)) = ANY($2::text[])
       ORDER BY
         CASE j.level WHEN 'federal' THEN 0 WHEN 'state' THEN 1 ELSE 2 END,
         o.id ASC`,
      [row.state_code, unlinkedNames]
    );
    for (const m of matched) {
      if (!sameStateOfficialIdByName.has(m.norm_name)) {
        sameStateOfficialIdByName.set(m.norm_name, Number(m.id));
      }
    }
  }

  for (const rec of completedRows) {
    const normName = rec.candidate_name?.trim().toLowerCase() ?? "";
    rec.linked_official_id =
      rec.official_id ?? sameStateOfficialIdByName.get(normName) ?? null;
  }

  const raceMap = new Map<string, ElectionRecord[]>();
  for (const rec of completedRows) {
    const key = `${rec.election_date}|${rec.election_type}`;
    const list = raceMap.get(key) ?? [];
    list.push(rec);
    raceMap.set(key, list);
  }

  const pastElectionRaces: PastElectionRaceGroup[] = Array.from(raceMap.values())
    .map((candidates) => {
      const sortedCands = [...candidates].sort((a, b) => {
        if (a.vote_count != null || b.vote_count != null) {
          return (b.vote_count ?? -1) - (a.vote_count ?? -1);
        }
        const aPct = a.vote_share_pct ? Number.parseFloat(a.vote_share_pct) : -1;
        const bPct = b.vote_share_pct ? Number.parseFloat(b.vote_share_pct) : -1;
        if (aPct !== bPct) return bPct - aPct;
        if (a.won_race !== b.won_race) return a.won_race ? -1 : 1;
        return 0;
      });
      const totalVotes = sortedCands.reduce(
        (sum, c) => sum + (c.vote_count ?? 0),
        0
      );
      const anyIncumbentTrue = sortedCands.some((c) => c.is_incumbent === true);
      const allKnownFalse =
        sortedCands.length > 0 &&
        sortedCands.every((c) => c.is_incumbent === false);
      const hasIncumbent = anyIncumbentTrue
        ? true
        : allKnownFalse
          ? false
          : null;

      let marginPct: number | null = null;
      if (
        sortedCands.length >= 2 &&
        sortedCands[0].vote_share_pct != null &&
        sortedCands[1].vote_share_pct != null
      ) {
        const first = Number.parseFloat(sortedCands[0].vote_share_pct);
        const second = Number.parseFloat(sortedCands[1].vote_share_pct);
        if (Number.isFinite(first) && Number.isFinite(second)) {
          marginPct = Math.round((first - second) * 100) / 100;
        }
      }

      return {
        election_date: sortedCands[0].election_date,
        election_type: sortedCands[0].election_type,
        total_votes: totalVotes,
        has_incumbent: hasIncumbent,
        margin_pct: marginPct,
        candidates: sortedCands,
      };
    })
    .sort((a, b) => b.election_date.localeCompare(a.election_date));

  const pastElections = completedRows
    .filter((e) => e.official_id === officialId)
    .sort((a, b) => b.election_date.localeCompare(a.election_date));

  const votes: RollCallVoteRecord[] = voteRows.map((v) => ({
    vote_id: Number(v.vote_id),
    roll_call_id: Number(v.roll_call_id),
    bill_number: v.bill_number,
    title: v.title,
    summary: v.summary,
    vote_date: formatDateValue(v.vote_date) ?? "",
    chamber: v.chamber,
    result: v.result,
    source_url: v.source_url,
    position: v.position,
  }));

  const nextElection: NextElectionSummary | null = upcomingElections[0]
    ? {
        election_date: upcomingElections[0].election_date,
        election_type: upcomingElections[0].election_type,
        status: upcomingElections[0].status as "scheduled" | "projected",
      }
    : null;

  const isExecutiveRole =
    row.category === "us_president" ||
    row.category === "us_vice_president" ||
    row.category === "mayor" ||
    row.category === "governor" ||
    row.category === "lieutenant_governor" ||
    row.category === "attorney_general" ||
    row.category === "secretary_of_state" ||
    row.category === "state_treasurer" ||
    row.category === "state_auditor" ||
    row.level === "municipal";

  const effectiveUpcomingElections =
    selectionMethod === "appointed" ? [] : upcomingElections;

  const hasPersonalUpcoming = effectiveUpcomingElections.some(
    (e) => e.official_id === officialId
  );
  const isOutgoing =
    selectionMethod !== "appointed" &&
    !isJudicialCategory &&
    !isIncoming &&
    (hasIncomingSuccessor || (!hasPersonalUpcoming && termEndingSoon));

  const official: OfficialCardItem = {
    id: Number(row.id),
    jurisdiction_id: Number(row.jurisdiction_id),
    level: row.level,
    category: row.category,
    state_code: row.state_code,
    jurisdiction_name: row.jurisdiction_name,
    full_name: row.full_name,
    role_title: row.role_title,
    party: row.party,
    term_start: termStart,
    term_end: termEnd,
    office_phone: row.office_phone,
    office_address: row.office_address ?? null,
    website_url: row.website_url,
    email_or_form: row.email_or_form,
    social_links: parseSocialLinks(row.social_links),
    governance_note: row.governance_note,
    birth_date: birthDate,
    age: computeAgeYears(birthDate),
    selection_method: selectionMethod,
    appointed_by: row.appointed_by ?? null,
    fec_candidate_id: campaignFinance[0]?.fec_candidate_id ?? null,
    aipac_fec_total: aipacFecTotal,
    last_synced_at: formatIsoTimestamp(row.last_synced_at),
    is_incoming: isIncoming,
    is_outgoing: isOutgoing,
    next_election:
      isOutgoing || selectionMethod === "appointed" ? null : nextElection,
  };

  let parsedExternalIds: OfficialExternalIds | null = null;
  if (row.external_ids && typeof row.external_ids === "object") {
    parsedExternalIds = row.external_ids as OfficialExternalIds;
  } else if (typeof row.external_ids === "string") {
    try {
      parsedExternalIds = JSON.parse(row.external_ids) as OfficialExternalIds;
    } catch {
      parsedExternalIds = null;
    }
  }

  const publicRecordLinks = getPublicRecordLinksForOfficial({
    fullName: row.full_name,
    level: row.level,
    category: row.category,
    stateCode: row.state_code,
    jurisdictionName: row.jurisdiction_name,
    fecCandidateId: campaignFinance[0]?.fec_candidate_id ?? null,
    externalIds: parsedExternalIds,
  });

  return {
    official,
    bio: bioBundle,
    coverageSummary,
    upcomingElections: effectiveUpcomingElections,
    pastElections,
    pastElectionRaces,
    votes,
    activeBills,
    sponsoredBills,
    governorActions,
    executiveOrders,
    stockDisclosures,
    judicialOpinions,
    dojMentions,
    campaignFinance,
    topPacContributions,
    aipacFecTotal,
    publicRecordLinks,
    isExecutiveRole,
    communityLinks: getCommunityLinksForJurisdiction(
      row.level,
      row.state_code,
      row.external_ocd_id,
      row.jurisdiction_name
    ),
    dbMode: getDbMode(),
  };
}

/**
 * Direct name search for public officials (lightweight autocomplete).
 * PRIVACY: Rejects inputs containing digits (ZIPs / street numbers) so personal
 * addresses are never queried through the public name search endpoint.
 */
export async function searchOfficialsByName(
  rawQuery: string,
  limit = 8
): Promise<OfficialSearchResult[]> {
  const cleaned = rawQuery.trim().replace(/\s+/g, " ").slice(0, 60);
  if (cleaned.length < 2) return [];
  // Reject numeric inputs (ZIP codes or street addresses)
  if (/\d/.test(cleaned)) return [];

  const tokens = cleaned
    .split(" ")
    .map((t) => t.replace(/[^a-zA-Z'-]/g, ""))
    .filter((t) => t.length >= 2)
    .slice(0, 3);

  if (tokens.length === 0) return [];

  const safeLimit = Math.min(12, Math.max(1, limit));
  const todayIso = new Date().toISOString().slice(0, 10);

  // Build parameterized AND conditions: first token matches full_name; optional trailing tokens
  // match full_name, state_code, jurisdiction_name, or role_title (e.g. "kemp ga", "warren sen")
  const params: unknown[] = [todayIso];
  const whereClauses: string[] = [];

  tokens.forEach((tok, idx) => {
    const pIdx = params.length + 1;
    params.push(`%${tok}%`);
    if (idx === 0) {
      whereClauses.push(`o.full_name ILIKE $${pIdx}`);
    } else {
      whereClauses.push(
        `(o.full_name ILIKE $${pIdx} OR TRIM(j.state_code) ILIKE $${pIdx} OR j.name ILIKE $${pIdx} OR o.role_title ILIKE $${pIdx})`
      );
    }
  });

  const fullPrefixIdx = params.length + 1;
  params.push(`${cleaned}%`);
  const lastPrefixIdx = params.length + 1;
  params.push(`% ${tokens[0]}%`);
  const limitIdx = params.length + 1;
  params.push(safeLimit);

  const rows = await query<{
    id: number;
    full_name: string;
    role_title: string;
    party: string | null;
    level: JurisdictionLevel;
    category: string;
    state_code: string;
    jurisdiction_name: string;
    term_start: unknown;
    term_end: unknown;
    has_incoming_successor: boolean;
    has_personal_upcoming: boolean;
  }>(
    `SELECT
       o.id,
       o.full_name,
       o.role_title,
       o.party,
       j.level,
       j.category,
       TRIM(j.state_code) AS state_code,
       j.name AS jurisdiction_name,
       o.term_start,
       o.term_end,
       (
         j.category <> 'us_senate'
         AND EXISTS (
           SELECT 1 FROM officials s
           WHERE s.jurisdiction_id = o.jurisdiction_id
             AND s.id <> o.id
             AND s.term_start > $1::date
         )
       ) AS has_incoming_successor,
       EXISTS (
         SELECT 1 FROM elections e
         WHERE e.official_id = o.id
           AND e.status IN ('scheduled', 'projected')
       ) AS has_personal_upcoming
     FROM officials o
     INNER JOIN jurisdictions j ON j.id = o.jurisdiction_id
     WHERE ${whereClauses.join(" AND ")}
     ORDER BY
       CASE
         WHEN o.full_name ILIKE $${fullPrefixIdx} THEN 0
         WHEN o.full_name ILIKE $${lastPrefixIdx} THEN 1
         ELSE 2
       END,
       CASE
         WHEN j.level = 'federal' THEN 0
         WHEN j.category IN ('governor', 'attorney_general', 'secretary_of_state', 'lieutenant_governor', 'state_treasurer', 'state_auditor') THEN 1
         WHEN j.level = 'municipal' OR j.category = 'state_supreme_court' THEN 2
         ELSE 3
       END,
       o.full_name ASC
     LIMIT $${limitIdx}`,
    params
  );

  return rows.map((r) => {
    const termStart = formatDateValue(r.term_start);
    const termEnd = formatDateValue(r.term_end);
    const isIncoming = Boolean(termStart && termStart > todayIso);
    const isOutgoing =
      !isIncoming &&
      (Boolean(r.has_incoming_successor) ||
        (!r.has_personal_upcoming &&
          Boolean(termEnd && termEnd >= todayIso && termEnd <= "2027-02-01")));

    return {
      id: Number(r.id),
      full_name: r.full_name,
      role_title: r.role_title,
      party: r.party,
      level: r.level,
      category: r.category,
      state_code: r.state_code,
      jurisdiction_name: r.jurisdiction_name,
      is_incoming: isIncoming,
      is_outgoing: isOutgoing,
    };
  });
}
