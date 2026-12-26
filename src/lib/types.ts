export type JurisdictionLevel = "federal" | "state" | "municipal";

export type SelectionMethod = "elected" | "retention" | "appointed";

export interface SocialLinks {
  twitter?: string;
  facebook?: string;
  instagram?: string;
  youtube?: string;
}

export type ElectionType = "general" | "primary" | "runoff" | "special";
export type ElectionStatus = "completed" | "scheduled" | "projected";
export type VotePosition = "yea" | "nay" | "abstain" | "not_voting" | "present";

export interface JurisdictionRecord {
  id: number;
  level: JurisdictionLevel;
  category: string;
  state_code: string;
  name: string;
  external_ocd_id: string | null;
}

export interface NextElectionSummary {
  election_date: string;
  election_type: ElectionType;
  status: "scheduled" | "projected";
}

export interface OfficialCardItem {
  id: number;
  jurisdiction_id: number;
  level: JurisdictionLevel;
  category: string;
  state_code: string;
  jurisdiction_name: string;
  full_name: string;
  role_title: string;
  party: string | null;
  term_start: string | null;
  term_end: string | null;
  office_phone: string | null;
  office_address: string | null;
  website_url: string | null;
  email_or_form: string | null;
  social_links: SocialLinks | null;
  governance_note: string | null;
  selection_method: SelectionMethod;
  appointed_by: string | null;
  birth_date: string | null;
  age: number | null;
  fec_candidate_id: string | null;
  aipac_fec_total: number | null;
  last_synced_at: string;
  is_incoming: boolean;
  is_outgoing: boolean;
  next_election: NextElectionSummary | null;
}

export interface OfficialSearchResult {
  id: number;
  full_name: string;
  role_title: string;
  party: string | null;
  level: JurisdictionLevel;
  category: string;
  state_code: string;
  jurisdiction_name: string;
  is_incoming: boolean;
  is_outgoing: boolean;
}

export interface GroupedOfficialsResponse {
  jurisdictionIds: number[];
  areaSummary: string;
  lastSyncedAt: string | null;
  groups: {
    federal: OfficialCardItem[];
    state: OfficialCardItem[];
    municipal: OfficialCardItem[];
  };
  dbMode: "postgres" | "pglite-dry-run";
}

export interface DisambiguationOption {
  jurisdiction_id: number;
  level: JurisdictionLevel;
  category: string;
  name: string;
  refinement_hint: string | null;
  officials: Array<{
    id: number;
    full_name: string;
    role_title: string;
    party: string | null;
  }>;
}

export interface DisambiguationGroup {
  category: string;
  label: string;
  level: JurisdictionLevel;
  options: DisambiguationOption[];
}

export interface AreaPresetOption {
  id: string;
  label: string;
  neighborhoodClue: string;
  jurisdictionIds: number[];
  officialsPreview: Array<{
    full_name: string;
    role_title: string;
    party: string | null;
  }>;
}

export type LookupResponse =
  | {
      status: "resolved";
      jurisdictionIds: number[];
      areaSummary: string;
      resolvedVia: "zip" | "transient_address";
    }
  | {
      status: "ambiguous";
      zip5: string;
      strippedZipPlus4?: boolean;
      sharedJurisdictions: JurisdictionRecord[];
      areaPresets: AreaPresetOption[];
      ambiguousGroups: DisambiguationGroup[];
    }
  | {
      status: "not_found";
      message: string;
      sampleZips: Array<{ zip: string; label: string }>;
    };

export interface ElectionRecord {
  id: number;
  jurisdiction_id: number;
  official_id: number | null;
  election_date: string;
  election_type: ElectionType;
  status: ElectionStatus;
  candidate_name: string | null;
  candidate_party: string | null;
  is_incumbent: boolean | null;
  vote_count: number | null;
  vote_share_pct: string | null;
  won_race: boolean | null;
  linked_official_id?: number | null;
}

export interface PastElectionRaceGroup {
  election_date: string;
  election_type: ElectionType;
  total_votes: number;
  has_incumbent: boolean | null; // true = incumbent ran, false = open seat, null = unknown
  margin_pct: number | null;
  candidates: ElectionRecord[];
}

export interface RollCallVoteRecord {
  vote_id: number;
  roll_call_id: number;
  bill_number: string;
  title: string;
  summary: string | null;
  vote_date: string;
  chamber: string;
  result: string | null;
  source_url: string | null;
  position: VotePosition;
}

export interface CommunityLink {
  platform: "Reddit" | "Discord" | "Public Forum";
  name: string;
  description: string;
  url: string;
  scopeLabel: string;
}

export interface PublicRecordLink {
  category:
    | "Campaign Finance"
    | "Financial & Stock Disclosures"
    | "Legislative & Public Records";
  sourceType: "official" | "independent";
  name: string;
  description: string;
  url: string;
}

export interface CampaignFinanceSummary {
  cycle: number;
  fec_candidate_id: string;
  total_receipts: number;
  total_disbursements: number;
  cash_on_hand: number;
  individual_contributions: number;
  pac_contributions: number;
  party_contributions: number;
  candidate_self_funding: number;
  debts_owed: number;
  coverage_end_date: string | null;
  source_url: string;
  last_synced_at: string;
}

export interface PacContributionItem {
  committee_id: string;
  committee_name: string;
  total_amount: number;
  cycle_range: string;
  source_url: string;
}

export interface GovernorBillActionRecord {
  id: number;
  bill_number: string;
  title: string;
  session: string;
  action_type: "signed" | "vetoed" | "line_item_veto" | "became_law";
  action_date: string;
  action_description: string | null;
  source_url: string | null;
}

export interface ActiveBillRecord {
  id: number;
  level: "federal" | "state" | "municipal";
  state_code: string;
  chamber: string;
  session: string;
  bill_number: string;
  title: string;
  stage: string;
  latest_action: string | null;
  latest_action_date: string;
  sponsor_name: string | null;
  source_url: string | null;
}

export interface JudicialOpinionRecord {
  id: number;
  case_name: string;
  date_filed: string;
  citation: string | null;
  opinion_type: "authored" | "concurrence" | "dissent" | "per_curiam";
  summary: string | null;
  source_url: string | null;
}

export interface CommitteeAssignment {
  name: string;
  role: string | null;
  chamber: string | null;
  url: string | null;
}

export interface SponsoredBillRecord {
  id: number;
  bill_number: string;
  title: string;
  introduced_date: string | null;
  latest_action: string | null;
  latest_action_date: string | null;
  policy_area: string | null;
  source_url: string | null;
}

export interface ExecutiveOrderRecord {
  id: number;
  document_number: string;
  executive_order_number: string | null;
  document_type: string;
  title: string;
  signing_date: string | null;
  publication_date: string;
  abstract: string | null;
  source_url: string;
}

export interface StockDisclosureRecord {
  id: number;
  chamber: "House" | "Senate";
  filing_id: string;
  filing_date: string;
  transaction_date: string | null;
  asset_description: string;
  ticker: string | null;
  transaction_type: string | null;
  amount_range: string | null;
  owner: string | null;
  source_url: string;
}

export interface OfficialBioSummary {
  bio_summary: string | null;
  education: string[];
  prior_offices: string[];
  bio_source_url: string | null;
  committees: CommitteeAssignment[];
}

export interface DojRecordMentionSummary {
  document_count: number;
  email_count: number;
  flight_count: number;
  context_note: string | null;
  index_url: string;
  doj_library_url: string;
  last_synced_at: string;
}

export interface JurisdictionZipCoverageItem {
  zip5: string;
  is_partial: boolean;
}

export interface JurisdictionCoverageSummary {
  is_statewide: boolean;
  total_zips: number;
  partial_zips_count: number;
  area_names: string[];
  zips: JurisdictionZipCoverageItem[];
}

export interface OfficialDetailResponse {
  official: OfficialCardItem;
  bio: OfficialBioSummary;
  coverageSummary: JurisdictionCoverageSummary | null;
  upcomingElections: ElectionRecord[];
  pastElections: ElectionRecord[];
  pastElectionRaces: PastElectionRaceGroup[];
  votes: RollCallVoteRecord[];
  activeBills: ActiveBillRecord[];
  sponsoredBills: SponsoredBillRecord[];
  governorActions: GovernorBillActionRecord[];
  executiveOrders: ExecutiveOrderRecord[];
  stockDisclosures: StockDisclosureRecord[];
  judicialOpinions: JudicialOpinionRecord[];
  dojMentions: DojRecordMentionSummary | null;
  campaignFinance: CampaignFinanceSummary[];
  topPacContributions: PacContributionItem[];
  aipacFecTotal: number | null;
  publicRecordLinks: PublicRecordLink[];
  isExecutiveRole: boolean;
  communityLinks: CommunityLink[];
  dbMode: "postgres" | "pglite-dry-run";
}

export interface BillChamberRollCallSummary {
  roll_call_id: number;
  chamber: string;
  vote_date: string;
  result: string | null;
  source_url: string | null;
  yea_count: number;
  nay_count: number;
  present_count: number;
  not_voting_count: number;
  total_votes: number;
  margin?: number;
  margin_pct?: number | null;
  is_close_margin?: boolean;
  crossover_count?: number;
  is_veto_override?: boolean;
}

export interface BillDirectoryItem {
  bill_key: string;
  bill_number: string;
  slug: string;
  title: string;
  summary: string | null;
  policy_area?: string | null;
  subjects?: string[];
  crs_summary?: string | null;
  latest_vote_date: string;
  chambers: string[];
  is_cross_chamber: boolean;
  is_close_margin?: boolean;
  min_margin_pct?: number | null;
  crossover_count?: number;
  is_veto_override?: boolean;
  roll_calls: BillChamberRollCallSummary[];
}

export interface ChecksBalancesVetoItem {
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
}

export interface ChecksBalancesSplitRulingItem {
  id: number;
  official_id: number;
  justice_name: string;
  court_name: string;
  state_code: string;
  level: JurisdictionLevel;
  case_name: string;
  date_filed: string;
  citation: string | null;
  opinion_type: "dissent" | "concurrence" | "split";
  opinion_authors_count?: number;
  summary: string | null;
  source_url: string | null;
}

export interface ChecksAndBalancesFeed {
  vetoes: ChecksBalancesVetoItem[];
  splitRulings: ChecksBalancesSplitRulingItem[];
}

export interface BillPartyBreakdown {
  party: string;
  yea: number;
  nay: number;
  present: number;
  abstain: number;
  not_voting: number;
  total: number;
}

export interface BillMemberVote {
  official_id: number;
  jurisdiction_id: number;
  full_name: string;
  role_title: string;
  state_code: string;
  jurisdiction_name: string;
  party: string | null;
  chamber: string;
  position: VotePosition;
}

export interface BillChamberDetail extends BillChamberRollCallSummary {
  abstain_count: number;
  title: string;
  summary: string | null;
  party_breakdown: BillPartyBreakdown[];
  votes: BillMemberVote[];
}

export interface BillDetailResponse {
  bill_key: string;
  bill_number: string;
  slug: string;
  title: string;
  summary: string | null;
  policy_area?: string | null;
  subjects?: string[];
  crs_summary?: string | null;
  is_cross_chamber: boolean;
  last_synced_at: string | null;
  chambers: BillChamberDetail[];
  dbMode: "postgres" | "pglite-dry-run";
}

export interface ComparableOfficialOption {
  id: number;
  jurisdiction_id: number;
  full_name: string;
  role_title: string;
  state_code: string;
  jurisdiction_name: string;
  party: string | null;
  chamber: string;
  vote_count: number;
}

export interface ComparisonBillVoteCell {
  position: VotePosition;
  chamber: string;
  vote_date: string;
  result: string | null;
  source_url: string | null;
}

export interface ComparisonBillRow {
  bill_key: string;
  bill_number: string;
  slug: string;
  title: string;
  summary: string | null;
  policy_area?: string | null;
  subjects?: string[];
  crs_summary?: string | null;
  latest_vote_date: string;
  chambers: string[];
  is_cross_chamber: boolean;
  shared_by_count: number;
  votes_by_official: Record<number, ComparisonBillVoteCell | null>;
}

export interface PairwiseAgreementStat {
  official_a_id: number;
  official_b_id: number;
  agreed: number;
  disagreed: number;
  total_both_voted: number;
  agreement_pct: number | null;
}

export interface VoteComparisonResponse {
  officials: ComparableOfficialOption[];
  bills: ComparisonBillRow[];
  total_bills: number;
  shared_bills_count: number;
  cross_chamber_bills_count: number;
  pairwise_agreement: PairwiseAgreementStat[];
  dbMode: "postgres" | "pglite-dry-run";
}
