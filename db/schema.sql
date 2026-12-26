-- Civic Lookup Portal — PostgreSQL Schema (Public Data Only)
-- Zero user data retention: intentionally contains NO users, sessions, IP, or search_logs tables.

CREATE TABLE IF NOT EXISTS jurisdictions (
  id SERIAL PRIMARY KEY,
  level TEXT NOT NULL CHECK (level IN ('federal', 'state', 'municipal')),
  category TEXT NOT NULL,
  state_code CHAR(2) NOT NULL,
  name TEXT NOT NULL,
  external_ocd_id TEXT
);

CREATE INDEX IF NOT EXISTS idx_jurisdictions_external_ocd_id ON jurisdictions(external_ocd_id) WHERE external_ocd_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_jurisdictions_state_category ON jurisdictions(TRIM(state_code), category);

CREATE TABLE IF NOT EXISTS zip_jurisdiction_map (
  id SERIAL PRIMARY KEY,
  zip5 CHAR(5) NOT NULL,
  jurisdiction_id INT NOT NULL REFERENCES jurisdictions(id) ON DELETE CASCADE,
  is_ambiguous BOOLEAN NOT NULL DEFAULT FALSE,
  refinement_hint TEXT
);

CREATE INDEX IF NOT EXISTS idx_zip_jurisdiction_map_zip5 ON zip_jurisdiction_map(zip5);
CREATE INDEX IF NOT EXISTS idx_zip_jurisdiction_map_jurisdiction_id ON zip_jurisdiction_map(jurisdiction_id, zip5);

CREATE TABLE IF NOT EXISTS officials (
  id SERIAL PRIMARY KEY,
  jurisdiction_id INT NOT NULL REFERENCES jurisdictions(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  role_title TEXT NOT NULL,
  party TEXT,
  term_start DATE,
  term_end DATE,
  office_phone TEXT,
  office_address TEXT,
  website_url TEXT,
  email_or_form TEXT,
  social_links JSONB,
  governance_note TEXT,
  selection_method TEXT NOT NULL DEFAULT 'elected' CHECK (selection_method IN ('elected', 'retention', 'appointed')),
  appointed_by TEXT,
  birth_date DATE,
  bio_summary TEXT,
  education JSONB,
  prior_offices JSONB,
  bio_source_url TEXT,
  committees JSONB,
  external_ids JSONB,
  last_synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_officials_jurisdiction_id ON officials(jurisdiction_id);

CREATE TABLE IF NOT EXISTS elections (
  id SERIAL PRIMARY KEY,
  jurisdiction_id INT NOT NULL REFERENCES jurisdictions(id) ON DELETE CASCADE,
  official_id INT REFERENCES officials(id) ON DELETE SET NULL,
  election_date DATE NOT NULL,
  election_type TEXT NOT NULL CHECK (election_type IN ('general', 'primary', 'runoff', 'special')),
  status TEXT NOT NULL CHECK (status IN ('completed', 'scheduled', 'projected')),
  candidate_name TEXT,
  candidate_party TEXT,
  is_incumbent BOOLEAN,
  vote_count INT,
  vote_share_pct NUMERIC(5,2),
  won_race BOOLEAN
);

CREATE INDEX IF NOT EXISTS idx_elections_jurisdiction_date ON elections(jurisdiction_id, election_date DESC);

CREATE TABLE IF NOT EXISTS bills_and_votes (
  id SERIAL PRIMARY KEY,
  jurisdiction_id INT NOT NULL REFERENCES jurisdictions(id) ON DELETE CASCADE,
  bill_number TEXT NOT NULL,
  title TEXT NOT NULL,
  summary TEXT,
  vote_date DATE NOT NULL,
  chamber TEXT NOT NULL,
  result TEXT,
  source_url TEXT,
  policy_area TEXT,
  subjects TEXT[],
  crs_summary TEXT,
  crs_synced_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_bills_and_votes_bill_number ON bills_and_votes(bill_number);

CREATE TABLE IF NOT EXISTS official_votes (
  id SERIAL PRIMARY KEY,
  roll_call_id INT NOT NULL REFERENCES bills_and_votes(id) ON DELETE CASCADE,
  official_id INT NOT NULL REFERENCES officials(id) ON DELETE CASCADE,
  position TEXT NOT NULL CHECK (position IN ('yea', 'nay', 'abstain', 'not_voting', 'present'))
);

CREATE INDEX IF NOT EXISTS idx_official_votes_official_id ON official_votes(official_id, roll_call_id);
CREATE INDEX IF NOT EXISTS idx_official_votes_roll_call_id ON official_votes(roll_call_id);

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

CREATE TABLE IF NOT EXISTS governor_bill_actions (
  id SERIAL PRIMARY KEY,
  jurisdiction_id INT NOT NULL REFERENCES jurisdictions(id) ON DELETE CASCADE,
  official_id INT NOT NULL REFERENCES officials(id) ON DELETE CASCADE,
  bill_number TEXT NOT NULL,
  title TEXT NOT NULL,
  session TEXT NOT NULL DEFAULT '',
  action_type TEXT NOT NULL CHECK (action_type IN ('signed', 'vetoed', 'line_item_veto', 'became_law')),
  action_date DATE NOT NULL,
  action_description TEXT,
  source_url TEXT,
  last_synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (official_id, session, bill_number, action_type)
);

CREATE INDEX IF NOT EXISTS idx_governor_bill_actions_official_date
  ON governor_bill_actions(official_id, action_date DESC, id DESC);

CREATE TABLE IF NOT EXISTS doj_record_mentions (
  id SERIAL PRIMARY KEY,
  official_id INT NOT NULL REFERENCES officials(id) ON DELETE CASCADE UNIQUE,
  external_person_id TEXT NOT NULL,
  person_slug TEXT NOT NULL,
  document_count INT NOT NULL DEFAULT 0,
  email_count INT NOT NULL DEFAULT 0,
  flight_count INT NOT NULL DEFAULT 0,
  context_note TEXT,
  index_url TEXT NOT NULL,
  doj_library_url TEXT NOT NULL DEFAULT 'https://www.justice.gov/epstein',
  last_synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS judicial_opinions (
  id SERIAL PRIMARY KEY,
  official_id INT NOT NULL REFERENCES officials(id) ON DELETE CASCADE,
  case_name TEXT NOT NULL,
  date_filed DATE NOT NULL,
  citation TEXT,
  opinion_type TEXT NOT NULL DEFAULT 'authored'
    CHECK (opinion_type IN ('authored', 'concurrence', 'dissent', 'per_curiam')),
  summary TEXT,
  source_url TEXT,
  last_synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (official_id, case_name, date_filed)
);

CREATE INDEX IF NOT EXISTS idx_judicial_opinions_official_date
  ON judicial_opinions(official_id, date_filed DESC, id DESC);

CREATE TABLE IF NOT EXISTS active_bills (
  id SERIAL PRIMARY KEY,
  level TEXT NOT NULL CHECK (level IN ('federal', 'state', 'municipal')),
  state_code CHAR(2) NOT NULL DEFAULT 'US',
  chamber TEXT NOT NULL,
  session TEXT NOT NULL DEFAULT '',
  bill_number TEXT NOT NULL,
  title TEXT NOT NULL,
  stage TEXT NOT NULL,
  latest_action TEXT,
  latest_action_date DATE NOT NULL,
  sponsor_name TEXT,
  source_url TEXT,
  last_synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (level, state_code, session, bill_number)
);

CREATE INDEX IF NOT EXISTS idx_active_bills_lookup
  ON active_bills(level, state_code, chamber, latest_action_date DESC, id DESC);

-- Strictly aggregate-only daily integer counters (zero IPs, zero cookies, zero ZIPs, zero user IDs).
CREATE TABLE IF NOT EXISTS daily_traffic_counts (
  day DATE NOT NULL,
  metric TEXT NOT NULL,
  count INT NOT NULL DEFAULT 0,
  PRIMARY KEY (day, metric)
);

CREATE TABLE IF NOT EXISTS sponsored_bills (
  id SERIAL PRIMARY KEY,
  official_id INT NOT NULL REFERENCES officials(id) ON DELETE CASCADE,
  bill_number TEXT NOT NULL,
  title TEXT NOT NULL,
  introduced_date DATE,
  latest_action TEXT,
  latest_action_date DATE,
  policy_area TEXT,
  source_url TEXT,
  last_synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (official_id, bill_number)
);

CREATE INDEX IF NOT EXISTS idx_sponsored_bills_official_date
  ON sponsored_bills(official_id, COALESCE(latest_action_date, introduced_date) DESC NULLS LAST, id DESC);

CREATE TABLE IF NOT EXISTS executive_orders (
  id SERIAL PRIMARY KEY,
  official_id INT NOT NULL REFERENCES officials(id) ON DELETE CASCADE,
  document_number TEXT NOT NULL,
  executive_order_number TEXT,
  document_type TEXT NOT NULL DEFAULT 'Executive Order',
  title TEXT NOT NULL,
  signing_date DATE,
  publication_date DATE NOT NULL,
  abstract TEXT,
  source_url TEXT NOT NULL,
  last_synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (official_id, document_number)
);

CREATE INDEX IF NOT EXISTS idx_executive_orders_official_date
  ON executive_orders(official_id, COALESCE(signing_date, publication_date) DESC, id DESC);

CREATE TABLE IF NOT EXISTS stock_disclosures (
  id SERIAL PRIMARY KEY,
  official_id INT NOT NULL REFERENCES officials(id) ON DELETE CASCADE,
  chamber TEXT NOT NULL CHECK (chamber IN ('House', 'Senate')),
  entry_key TEXT NOT NULL,
  filing_id TEXT NOT NULL,
  filing_date DATE NOT NULL,
  transaction_date DATE,
  asset_description TEXT NOT NULL,
  ticker TEXT,
  transaction_type TEXT,
  amount_range TEXT,
  owner TEXT,
  source_url TEXT NOT NULL,
  last_synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (official_id, entry_key)
);

CREATE INDEX IF NOT EXISTS idx_stock_disclosures_official_date
  ON stock_disclosures(official_id, COALESCE(transaction_date, filing_date) DESC, id DESC);
