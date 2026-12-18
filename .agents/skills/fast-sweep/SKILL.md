---
name: fast-sweep
description: >-
  Lightweight weekly and pre-publish QA sweep for Civic Lookup Portal. Runs
  TypeScript checks, scans for Tailwind dark-mode opacity bugs and stale UI
  copy, checks Vercel runtime errors and new user feedback/error logs, verifies
  Staging-vs-Production parity, smoke-tests live routes, and evaluates the
  Slow Sweep Magnitude of Change Counter. Use weekly or right before promoting
  a preview branch to Production.
---

# Fast Sweep (Weekly & Pre-Publish Health Check)

Run a fast, high-signal health and regression sweep (~2–3 minutes) without modifying application code until findings are reviewed (unless the user explicitly asked to fix as you go).

## Step 1: Static Code & UI Sanity
1. Run `npm.cmd run typecheck` (inside sandbox, with Node/npm on `PATH` on Windows PowerShell 5.1).
2. Inspect the current branch diff if on a preview branch (`git diff --stat main..HEAD`).
3. Scan `src/` for common silent UI regressions:
   - Invalid Tailwind v3 opacity steps (only `5,10,15,20,25,30,35,40,45,50,55,60,65,70,75,80,85,90,95` or `[0.xx]` are valid):
     `Get-ChildItem -Path src -Recurse -Include *.ts,*.tsx | Select-String -Pattern "(bg|border|text)-[a-z]+-\d+/(?!5\b|10\b|15\b|20\b|25\b|30\b|35\b|40\b|45\b|50\b|55\b|60\b|65\b|70\b|75\b|80\b|85\b|90\b|95\b|\[)"`
   - Leftover `"pre-alpha"` / `"Pre-Alpha"` visible UI strings (ignoring technical table/route comments).
   - Accidental `console.log(` calls left in `src/components/` or `src/app/`.

## Step 2: Runtime Errors, Feedback & DB Parity
1. Check Vercel runtime errors over the last 7 days via `get_runtime_errors` (`projectId: prj_s7AePlGFWxBJ6A9T9Cof3au487ii`, `teamId: team_L2EuRT6S82Fasmkyce9nOweP`, `since: "7d"`).
2. Query Neon Production (`project_id: misty-sunset-34351628`, `branch_id: br-twilight-feather-avvrxske`) for:
   - New feedback rows in `prealpha_feedback` and new errors in `prealpha_error_logs` since the last recorded IDs in `.agents/sweep-state.json`.
   - Quick row-count sanity check comparing Production vs. Staging (`br-proud-lab-av9qpkb7`) for any table or category touched in the current branch (e.g., reminding if a Production ingest script must run during publish).
3. If preparing to publish a preview branch, check whether `src/lib/feedback-changelog.ts` needs a new `COMPLETED_UPDATES` entry or updates to `DEFERRED_UPDATES`.

## Step 3: Live Route Smoke Check
1. Check the latest Preview (or Production) deployment status via `list_deployments`.
2. Smoke-fetch key affected routes (e.g., `/`, `/votes?tab=checks`, `/privacy`, and any modified profile/API route) using `web_fetch_vercel_url` to confirm `200 OK` SSR HTML with zero `__next_error__` markers.

## Step 4: Evaluate the Slow Sweep Magnitude Counter
Read `.agents/sweep-state.json` and compute changes from `lastSlowSweep.commitSha` to `HEAD` using:
- `git rev-list --count <sha>..HEAD` (commit count)
- `git diff --numstat <sha>..HEAD` (unique files changed + total insertions + deletions)
- Check if any structural files changed (`db/schema.sql`, `scripts/ingest/*`, `src/app/api/*`, or new `jurisdictions.category` values).

Compute the **Magnitude Score**:
- `+1` per commit
- `+2` per unique file changed
- `+1` per `100` changed lines (rounded down)
- `+15` per structural trigger (`db/schema.sql`, new ingest script, new API route, or new official category)

**Trigger rule:** Flag **Slow Sweep Due** if:
- `Magnitude Score >= 50`, OR
- `>= 15` unique files changed, OR
- `>= 1,200` total lines changed, OR
- Any structural trigger fired since `lastSlowSweep.commitSha`.

## Step 5: Report Format
Present a concise summary with:
1. **Blockers / Fix Before Publish** (bugs, broken links, missing Production ingest steps)
2. **Quick Polish** (minor copy, sorting, or UI refinements)
3. **Health Signals** (TypeScript, runtime errors, new feedback count, SSR smoke check)
4. **Slow Sweep Counter Status** (current score vs. threshold `50`, and whether a `slow-sweep` is recommended)

After the user finishes or approves any fixes, update `lastFastSweep` in `.agents/sweep-state.json`.
