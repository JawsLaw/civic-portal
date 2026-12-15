# Civic Lookup Portal — Local Dry Run

A neutral, zero-tracking local dry-run web application for looking up **Federal**, **State**, and top-level **Municipal (Mayor)** public officials by 5-digit ZIP code or transient street address.

Built directly against [CIVIC_PORTAL_BUILD_GUIDE.md](./CIVIC_PORTAL_BUILD_GUIDE.md).

## Core Principles Implemented
- **Zero User Data Retention & No Data Sales**: The PostgreSQL schema contains only the 6 public civic tables (`jurisdictions`, `zip_jurisdiction_map`, `officials`, `elections`, `bills_and_votes`, `official_votes`). There are no `users`, `sessions`, or `search_logs` tables, no tracking scripts, and no behavioral analytics.
- **Address Privacy & Browser Back Navigation**:
  - Street addresses are submitted over `POST /api/lookup` (never in GET query strings), resolved in memory to public `jurisdiction_id` integers, and immediately discarded.
  - Only public jurisdiction IDs (e.g. `/?j=1,3,5,8,9,13`) are placed in the URL and tab `sessionStorage`, so opening an official's profile and pressing the browser **Back** button restores the exact results without re-entry or address exposure.
- **Strict Neutrality**: Uniform card/detail layout across parties and offices, factual bill summaries, visible `last_synced_at` timestamps, and official government source links (`rel="noopener noreferrer"`).
- **v1 Scope Boundaries**: Federal, State, and top-level Municipal (Mayor) offices only (no city councils, school boards, or down-ballot local bodies). Community spaces are linked off-platform (Reddit, Discord) with an explicit independent/user-run disclaimer.

## Quick Start (Zero-Install Embedded PostgreSQL Mode)
By default (when `DATABASE_URL` is unset), the app runs **embedded PostgreSQL (`@electric-sql/pglite`)** in memory and executes the exact `db/schema.sql` and `db/seed.sql` files automatically.

```bash
# 1. Install dependencies
npm install

# 2. Verify schema, seed data, and core lookup/privacy invariants
npm run db:setup
npm run db:verify

# 3. Start the local dev server
npm run dev
```

Open `http://localhost:3000`.

## Optional: Connecting to Standard PostgreSQL / Docker / Neon
If you want to run against a standalone PostgreSQL server (local PostgreSQL, Docker, or Neon):

1. Start PostgreSQL (for Docker, run `docker compose up -d`).
2. Copy `.env.example` to `.env.local` and set `DATABASE_URL`:
   ```env
   DATABASE_URL="postgresql://civic:civic_local@localhost:5432/civic_portal"
   ```
3. Apply `db/schema.sql` and `db/seed.sql`:
   ```bash
   npm run db:setup
   ```
   *(Or via `psql`: `psql "$DATABASE_URL" -f db/schema.sql -f db/seed.sql`)*
4. Run `npm run db:verify` and `npm run dev`.

## Local Dry-Run Test Scenarios
1. **Unambiguous ZIP (`97209` — Portland, OR or `60602` — Chicago, IL)**
   - Enter `97209` and click **Look Up Officials**.
   - Verify the URL updates to `/?j=1,2,5,6,7,12` and results are grouped into **Federal**, **State**, and **Municipal — Mayor**.
2. **Split / Ambiguous ZIP (`97035` — Lake Oswego / SW Portland / Tigard border)**
   - Enter `97035`.
   - Confirm an **inline** (non-modal) disambiguator appears with plain-English neighborhood clues (`refinement_hint`) and current officeholder names so voters do not have to guess district numbers.
   - Click one of the neighborhood options (e.g., **Lake Oswego** or **Southwest Portland**) and verify it resolves to `/?j=...`.
3. **Transient Street Address Fallback (Address Privacy Check)**
   - Enter `97035`, then use **Option 2 — Match exact districts — never saved** with a sample address such as:
     - `380 A Ave, Lake Oswego, OR 97035`
     - `11321 SW Terwilliger Blvd, Portland, OR 97035`
     - `13125 SW Hall Blvd, Tigard, OR 97035`
   - Verify the address clears immediately, the URL contains **only** public jurisdiction IDs (`/?j=...`) and **never** the street address, and the matching officials appear.
4. **Browser Back Navigation**
   - From any results view (`/?j=...`), click **Full Profile** on an official.
   - Press your browser's **Back** button (or click **Back to lookup results**).
   - Verify you return to the exact resolved official list without re-entering a ZIP or address.
5. **Legislator Voting History vs. Mayor Executive Note**
   - Open a **Federal or State Legislator** (e.g., `Hannah Park`, `David Callahan`, or `Nathaniel Brooks`): verify recent roll-call votes, bill summaries, positions, chamber results, and official source links appear alongside **Next Potential Election** and **Past Election Performance**.
   - Open a **Mayor** (e.g., `Patricia Chen` in Lake Oswego, `Jordan Whitaker` in Portland, or `Simone Baptiste` in Chicago): verify there are **no fake roll-call votes**, and instead a neutral executive/governance note explains the municipal charter (council-manager vs. strong-mayor/mayor-council) with links to official municipal portals.
   - Scroll to **Off-Platform Community & Organizing Spaces** and verify the independent/user-run disclaimer and external links (`rel="noopener noreferrer"`).
