# Pre-Alpha Nationwide Launch Checklist

Everything needed to deploy a weekend nationwide pre-alpha for testers across the U.S. while maintaining **zero user data retention** and **anonymized technical error logging**.

---

## 1. Provision Managed PostgreSQL (Neon — ~5 min)
1. Create a free PostgreSQL project at [neon.tech](https://neon.tech) and copy its pooled `DATABASE_URL` (with `?sslmode=require`).
2. Add it to your local `.env.local` for ingestion:
   ```env
   DATABASE_URL="postgresql://..."
   ENABLE_PREALPHA_ERROR_LOGGING="true"
   ENABLE_CENSUS_GEOCODER="true"
   ```

## 2. Ingest Nationwide Public Civic Data (~5–15 min, Zero API Keys Required)
Run the idempotent ingestion pipeline against your Neon `DATABASE_URL`:

```powershell
# Optional quick test with a few states first (~30 seconds):
$env:DATABASE_URL="postgresql://..."
npm.cmd run ingest:nationwide -- --states=OR,IL,CA,TX,NY

# Full nationwide load (all 50 states + DC):
npm.cmd run ingest:nationwide
```

What `ingest:nationwide` loads into the 6 public PostgreSQL tables:
- **Federal Congress (all 535 members):** `unitedstates/congress-legislators` (names, parties, terms, phone, official websites/contact forms, statutory upcoming elections).
- **State Governors & Legislators (all 50 states + DC):** Open States public bulk CSVs (`data.openstates.org/people/current/{state}.csv`).
- **Major U.S. City Mayors (~150+ largest cities):** Wikidata public SPARQL (with neutral executive governance notes; smaller towns display the neutral USA.gov local directory fallback card).
- **Nationwide ZIP Crosswalks (~33,000+ ZCTAs):** Official U.S. Census Bureau 2020 ZCTA relationship files (`cd119`, `sldu`, `sldl`, `place`), automatically flagging split ZIPs (`is_ambiguous = TRUE`).

*(Optional: you can also run `db/seed.sql` only for local dry runs; `ingest:nationwide` is designed for real nationwide data.)*

## 3. Deploy to Vercel (or Railway / Fly.io — ~10 min)
1. Push this repo to a private GitHub repository.
2. Import into Vercel (or Railway):
   - Set environment variables:
     - `DATABASE_URL` = your Neon PostgreSQL connection string
     - `ENABLE_PREALPHA_ERROR_LOGGING` = `true`
     - `ENABLE_CENSUS_GEOCODER` = `true`
   - **Privacy Settings:** Keep **Vercel Analytics** and **Speed Insights** disabled so zero tracking scripts or cookies are injected.
3. Verify the deployed site in an incognito window (DevTools → Network & Application):
   - Zero cookies (`Set-Cookie` absent).
   - Zero third-party font/analytics requests.
   - `<meta name="color-scheme" content="light dark">` and `<meta name="darkreader-lock">` present in `<head>`.

## 4. Inspecting Anonymized Pre-Alpha Error Logs
When `ENABLE_PREALPHA_ERROR_LOGGING="true"`:
- Client-side React hydration mismatches, ErrorBoundary crashes, runtime errors, and unhandled rejections are sent to `POST /api/prealpha-errors` (strictly scrubbed of ZIPs, street addresses, emails, phone numbers, IPs, and query strings).
- Reports are written both to hosting stdout logs (JSON) and to the separate `prealpha_error_logs` table (never mixed with user identity).
- View recent technical errors from your terminal at any time:
  ```powershell
  $env:DATABASE_URL="postgresql://..."
  npm.cmd run prealpha:errors
  ```
- When pre-alpha ends, set `ENABLE_PREALPHA_ERROR_LOGGING="false"` (and optionally `DROP TABLE IF EXISTS prealpha_error_logs;`).

## 5. Short Checklist to Share with Testers
Ask testers across different states to try:
1. Entering their **5-digit ZIP code** (and noting if it's a split ZIP, whether the neighborhood/officeholder clues make sense).
2. Testing the **street address fallback** (and verifying the address vanishes from the URL bar and never reappears).
3. Clicking into a **Legislator** and a **Mayor/Governor**, then pressing the browser **Back** button.
4. Trying **Light / Dark / System** in the header (especially if they use Dark Reader or Safari/Firefox dark mode).
5. Flagging any missing/outdated officeholder or display glitch along with only their browser name (no need to share their street address).
