# Civic Lookup Portal — Local Dry-Run Build Specification

## 1. Objective & Core Principles
Build a local dry-run web application that lets a user enter a 5-digit ZIP code (or street address fallback) and view their federal, state, and top-level municipal (mayor) representatives/officials, including:
- Public contact information
- Recent legislative voting history (for federal and state legislators; explicit neutral executive note for mayors)
- Past election performance and next potential election dates/windows
- Links to official live records and off-platform organizing/community spaces (Discord, Reddit, etc.)

### Non-Negotiable Product Rules
1. Zero User Data Retention & No Data Sales:
   - Do not store visitor search queries, street addresses, IP addresses, sessions, or user profiles in the database.
   - Never sell, rent, or broker user data.
   - Use no ad trackers or behavioral analytics. Any temporary/optional session or UI state must be non-identifying and kept local to the browser/request.
2. Strict Neutrality:
   - Present factual public records uniformly across parties, offices, and candidates.
   - Avoid editorial labels, partisan commentary, endorsements, or value judgments in summaries or UI copy.
   - Always display data freshness (last_synced_at) and source links where available.
3. Scope Boundaries (v1 / Dry Run):
   - Include Federal, State, and top-level Municipal (Mayor) offices only. Skip down-ballot local bodies (city councils, wards, school boards, county boards) for now.
   - Handle community discussion/organizing via external pointers (e.g., Discord/Reddit links with a clear disclaimer that external spaces are independent and user-run)—do not build internal forums, accounts, or chat in v1.
4. Navigation & Address Privacy:
   - Pressing Back from an official detail view must return to the lookup results without forcing re-entry or losing the resolved set.
   - Never put raw street addresses or personal identifiers in URLs, query strings, bookmarks, or history. Resolve street addresses to public jurisdiction_id values in memory, discard the address immediately, and keep only public jurisdiction/district IDs in the URL or tab state (sessionStorage).

## 2. Recommended Local Dry-Run Stack
- App Framework: Next.js (App Router) or lightweight Node/TypeScript + React + Tailwind CSS
- Database: PostgreSQL (local PostgreSQL or Neon/Docker instance)
- Seed / Mock Data: Include a deterministic local seed script (seed.sql or seed.ts) with realistic sample data—including:
  - At least one unambiguous ZIP
  - At least one split/ambiguous ZIP crossing municipal/district lines with plain-English neighborhood/town clues
  - A mayor profile (showing executive role + council/manager or direct-link handling rather than fake legislative votes)
  - Federal and state legislator profiles with roll-call votes, past election results, and next scheduled/projected elections

## 3. Database Schema (PostgreSQL)
Create these core public-data tables (no users or search_logs tables):

CREATE TABLE jurisdictions (
  id SERIAL PRIMARY KEY,
  level TEXT NOT NULL CHECK (level IN ('federal', 'state', 'municipal')),
  category TEXT NOT NULL,
  state_code CHAR(2) NOT NULL,
  name TEXT NOT NULL,
  external_ocd_id TEXT
);

CREATE TABLE zip_jurisdiction_map (
  id SERIAL PRIMARY KEY,
  zip5 CHAR(5) NOT NULL,
  jurisdiction_id INT NOT NULL REFERENCES jurisdictions(id) ON DELETE CASCADE,
  is_ambiguous BOOLEAN NOT NULL DEFAULT FALSE,
  refinement_hint TEXT
);

CREATE INDEX idx_zip_jurisdiction_map_zip5 ON zip_jurisdiction_map(zip5);

CREATE TABLE officials (
  id SERIAL PRIMARY KEY,
  jurisdiction_id INT NOT NULL REFERENCES jurisdictions(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  role_title TEXT NOT NULL,
  party TEXT,
  term_start DATE,
  term_end DATE,
  office_phone TEXT,
  website_url TEXT,
  email_or_form TEXT,
  governance_note TEXT,
  last_synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_officials_jurisdiction_id ON officials(jurisdiction_id);

CREATE TABLE elections (
  id SERIAL PRIMARY KEY,
  jurisdiction_id INT NOT NULL REFERENCES jurisdictions(id) ON DELETE CASCADE,
  official_id INT REFERENCES officials(id) ON DELETE SET NULL,
  election_date DATE NOT NULL,
  election_type TEXT NOT NULL CHECK (election_type IN ('general', 'primary', 'runoff', 'special')),
  status TEXT NOT NULL CHECK (status IN ('completed', 'scheduled', 'projected')),
  candidate_name TEXT,
  vote_count INT,
  vote_share_pct NUMERIC(5,2),
  won_race BOOLEAN
);

CREATE INDEX idx_elections_jurisdiction_date ON elections(jurisdiction_id, election_date DESC);

CREATE TABLE bills_and_votes (
  id SERIAL PRIMARY KEY,
  jurisdiction_id INT NOT NULL REFERENCES jurisdictions(id) ON DELETE CASCADE,
  bill_number TEXT NOT NULL,
  title TEXT NOT NULL,
  summary TEXT,
  vote_date DATE NOT NULL,
  chamber TEXT NOT NULL,
  result TEXT,
  source_url TEXT
);

CREATE TABLE official_votes (
  id SERIAL PRIMARY KEY,
  roll_call_id INT NOT NULL REFERENCES bills_and_votes(id) ON DELETE CASCADE,
  official_id INT NOT NULL REFERENCES officials(id) ON DELETE CASCADE,
  position TEXT NOT NULL CHECK (position IN ('yea', 'nay', 'abstain', 'not_voting', 'present'))
);

CREATE INDEX idx_official_votes_official_id ON official_votes(official_id, roll_call_id);

## 4. UI & User Flow Requirements
### Screen 1: Lookup & Results Overview
1. Single Input Box:
   - Label: "Enter your ZIP code or street address"
   - Helper line: "ZIP codes can cross district or city lines and may prompt a quick selection. Street addresses narrow matches immediately and are never saved."
   - Privacy notice: "Zero user data retained or sold. No tracking or account cookies; any temporary session cookie is optional and non-identifying."
2. Split-ZIP Inline Disambiguator (Uninformed-Voter Friendly):
   - Shown inline (not a blocking modal) when a ZIP maps to multiple municipalities or districts.
   - Present plain-English options using town/city names, everyday neighborhood/area clues (refinement_hint), and current officeholder names so voters do not have to guess district numbers.
   - Include a transient street address fallback input ("Match exact districts — never saved") that resolves public jurisdiction_id values in memory and discards the address string right away.
3. Grouped Official Cards:
   - Group results by Federal, State, and Municipal (Mayor).
   - Show uniform layout across all officials: name, role, jurisdiction, party/affiliation, term window, quick contact links/phone, next election status (Scheduled / Projected + date), and link to the full profile.
4. State & Privacy Rules:
   - Store resolved public jurisdiction IDs in the URL (e.g., ?j=1,4,9) or tab sessionStorage so clicking into an official profile and hitting Back preserves the results view cleanly.
   - Never place street addresses in the URL.
   - Add rel="noopener noreferrer" on outbound links.

### Screen 2: Official Detail View
- Header & Freshness: Name, role, jurisdiction, party, term start/end, last_synced_at timestamp, and link to official government page.
- Contact Info: Office phone, official website/contact form link.
- Elections: Split clearly into Next Potential Election (scheduled / projected) and Past Election Performance (completed).
- Voting History vs. Mayor Note:
  - For legislators: show recent roll-call votes (bill number, neutral title/summary, date, chamber, result, position, and source link).
  - For mayors: display a neutral note explaining that mayors are municipal executives rather than legislative roll-call voters (and note council-manager or similar structures when applicable), plus official municipal links.
- Off-Platform Organizing Pointers: Include a clearly labeled section linking to external community spaces (such as Discord or Reddit) with a note that external spaces are independent and user-run.

## 5. Local Dry-Run Deliverables Checklist
1. Database schema SQL + local seed script with sample federal, state, mayor, election, and voting records (including a split-ZIP test case).
2. Backend/server lookup logic that resolves ZIPs or transient addresses to jurisdiction_id lists without logging or persisting addresses/queries.
3. Lookup page, uninformed-voter split-ZIP + address fallback UI, results view with working browser Back navigation, and official detail view.
4. Verification steps to run locally at home (npm install, DB setup/seed, start dev server, and test scenarios).
