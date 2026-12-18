---
name: slow-sweep
description: >-
  Deep architectural, data-integrity, copy-clarity, accessibility, privacy, and
  UI/UX audit for Civic Lookup Portal. Triggered when the Magnitude of Change
  Counter in .agents/sweep-state.json reaches threshold (cumulative score >= 50,
  >= 15 files changed, >= 1,200 LOC delta, or any schema/category/data-source
  addition) or before major releases. Resets the change counter upon completion.
---

# Slow Sweep (Deep Magnitude-Triggered Audit)

Run a thorough, multi-pillar codebase, database, and UX audit whenever cumulative or single-change magnitude crosses the threshold in `.agents/sweep-state.json` (or when explicitly invoked by the user).

## Magnitude of Change Trigger Formula
Read `.agents/sweep-state.json` (`lastSlowSweep.commitSha`) and compute against `HEAD`:
- **Commits:** `+1` point per commit (`git rev-list --count <sha>..HEAD`)
- **Files touched:** `+2` points per unique file (`git diff --name-only <sha>..HEAD`)
- **Line delta:** `+1` point per `100` insertions + deletions (`git diff --shortstat <sha>..HEAD`)
- **Structural triggers (`+15` points each):**
  - Any edit to `db/schema.sql`
  - Any new `jurisdictions.category` value
  - Any new ingest script in `scripts/ingest/`
  - Any new API route in `src/app/api/`

**Recommended trigger:** Score `>= 50`, OR `>= 15` files changed, OR `>= 1,200` lines changed, OR any structural trigger.

## The 7-Pillar Audit Checklist

### Pillar 1: Category & Feature Parity Across All Entry Points
Verify every active `jurisdictions.category` (`us_president`, `us_vice_president`, `us_senate`, `us_house`, `us_supreme_court`, `us_circuit_court`, statewide executives, `state_senate`, `state_house`, `state_supreme_court`, county roles, `mayor`, `police_chief`) is consistently handled across:
- `src/lib/civic-service.ts` (category sort order, judicial seniority sort, statewide/national sets, `hasFederalFinance`, outgoing/next-election guards)
- `src/app/api/browse-map/route.ts` (ensures state/county browse map returns all applicable regional/statewide categories)
- `src/components/OfficialCard.tsx` (`isJudicial`, term labels, subtitle deduplication, appointed vs. elected)
- `src/app/officials/[id]/page.tsx` (Article III vs. state appointment copy, jump-bar anchors, hiding irrelevant Campaign Finance cards for appointed offices)
- `src/lib/role-glossary.ts` and `src/lib/public-record-links.ts`
- `src/components/CoverageAreasCard.tsx` and `src/components/CivicLookupPortal.tsx` (level/branch filters & expand/collapse toggles)

### Pillar 2: Copy, Labels & Discoverability Freshness
Audit all user-facing descriptions so they match what the site actually does today:
- `src/app/layout.tsx` (site metadata title & description)
- `src/components/SiteHeader.tsx` & `src/components/SiteFooter.tsx` (nav labels & coverage summary)
- `src/components/CivicLookupPortal.tsx` (hero text & 3 landing capability cards)
- `src/components/VoteExplorerClient.tsx` & `src/components/BillRollCallView.tsx` (tab descriptions, filter definitions)
- `src/app/privacy/page.tsx` (`DATA_SOURCES` reflects every live data source)
- `src/app/updates/page.tsx` & `src/lib/feedback-changelog.ts` (`COMPLETED_UPDATES` current, `DEFERRED_UPDATES` has no already-shipped items, no stale `"pre-alpha"` text)

### Pillar 3: Database Integrity, Outliers & Least-Privilege Grants
Run read-only SQL checks on Neon Staging (`br-proud-lab-av9qpkb7`) and Production (`br-twilight-feather-avvrxske`):
- Check for missing `term_start`, `appointed_by` (for appointed roles), duplicate officials per jurisdiction, or stale expired terms.
- Scan `elections.candidate_name` and `officials.full_name` for stray parser/wikitext markup (`[\{\}\[\]\|]`).
- Check `judicial_opinions` / `getChecksAndBalancesFeed()` for noisy non-substantive rows (e.g., `"Petition for Leave to Appeal Denied"` or recusal-only records) and ensure Federal SCOTUS rulings are not truncated by `LIMIT`.
- Verify `civic_app_web` has `SELECT` on all newly added tables and narrow `INSERT/UPDATE` ONLY on `daily_traffic_counts`, `prealpha_feedback`, and `prealpha_error_logs`.
- Confirm Staging vs. Production data parity (and list any ingest scripts required on Production during promotion).

### Pillar 4: Privacy, Security & Nonpartisan Neutrality Guardrails
- Confirm zero third-party client analytics scripts, zero tracking cookies, and zero PII/IP/street-address persistence.
- Confirm uniform visual weight across political parties and strictly factual, procedural language in Checks & Balances and bios.
- Verify external links use `target="_blank" rel="noopener noreferrer"`.

### Pillar 5: UI, Dark Mode & Mobile Real-Estate Review
- Scan `src/` for invalid Tailwind v3 opacity classes (e.g., `/12`, `/8`) that silently drop in dark mode.
- Verify multi-segment data visualizations (e.g., FEC breakdown bar), legislative stage badges, and Nonpartisan/party pills maintain distinct semantic colors rather than colliding with the global accent.
- Check modals/popovers rendered inside `overflow-hidden` ancestors use `createPortal(..., document.body)`.
- Check mobile real estate: large secondary sections (bios, external primary sources, ZIP lists, court benches) remain cleanly collapsed or tucked behind buttons/drawers by default.

### Pillar 6: Accessibility, Caching & Build Health
- Verify interactive controls have proper ARIA roles/attributes (`role="tablist"`, `aria-selected`, `aria-expanded`, `aria-modal`, `Escape` dismissal on dialogs).
- Check `unstable_cache` keys in `src/app/votes/page.tsx`, `src/app/bills/[slug]/page.tsx`, and `src/app/officials/[id]/page.tsx` — bump version suffix whenever cached query shape or sorting changes.
- Run `npm.cmd run typecheck` and check Vercel `get_runtime_errors` (last 7d) + smoke-fetch key routes via `web_fetch_vercel_url`.

### Pillar 7: Report & Reset Counter
1. Present a prioritized report grouped into **Must Fix Before Publish**, **Recommended Polish**, and **Verified Clean** with exact clickable file paths.
2. Once fixes are applied (or the user confirms the audit is complete), update `.agents/sweep-state.json` setting `lastSlowSweep.commitSha` to the current `HEAD` SHA, today's ISO date, and a brief summary of what was audited — resetting the Magnitude of Change Counter to `0`.
