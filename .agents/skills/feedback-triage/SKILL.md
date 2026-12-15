---
name: feedback-triage
description: Reviews website errors, runtime logs, and user feedback submissions (from the prealpha_feedback table or feedback logs), evaluates technical effort and ongoing financial/infrastructure cost, and triages items into quick/cheap wins versus high-cost or high-complexity changes. Use whenever reviewing website feedback, bug reports, user suggestions, or prioritizing pre-alpha improvements.
---

# Website Feedback & Error Triage Workflow

You are triaging pre-alpha bug reports, runtime errors, and user suggestions for a **nonpartisan, zero-user-data-retention civic lookup portal** (Federal + State + top-level Municipal/Mayor scope).

## Step 1: Collect Inputs
1. Query recent rows from the `prealpha_feedback` table (`id`, `category`, `message`, `page_path`, `created_at`) if available in the local database, plus any provided error logs or console/server stack traces.
2. Group duplicate or closely related reports into single distinct issues while preserving the count of reports per issue.
3. Strip or redact any accidental personal info if a user pasted an address or contact detail into a free-text feedback box.

## Step 2: Evaluate Every Item Against Constraints, Effort, and Cost
For each distinct issue or suggestion, assess:
1. **Product Guardrail Check:** Does implementing this violate **zero user data retention**, **no data sales**, **strict nonpartisanship**, or the **v1 scope boundary** (Federal + State + Mayor only; off-platform Discord/Reddit organizing rather than built-in forums)? Flag conflicts immediately.
2. **Implementation Effort (Engineering Complexity):**
   - **Low:** Copy/UI tweaks, CSS/dark-mode fixes, query/index tuning, validation rules, or single-component updates (< 2 hours).
   - **Medium:** New API route, split-ZIP refinement adjustments, schema migration, or automated ETL parser update (half-day to 2 days).
   - **High:** New external data pipeline, multi-state scraper architecture, spatial polygon engine, or major architectural change (multi-day+).
3. **Cost Impact (Hosting, APIs, & Maintenance):**
   - **$0 / Negligible:** Runs within existing database/hosting footprint with no new paid APIs or heavy cron jobs.
   - **Low ($1–$20/mo):** Minor storage/compute bump or low-volume geocoding/API usage.
   - **Significant ($25+/mo or heavy ongoing maintenance):** Paid commercial civic/election feeds, high-frequency scraping infrastructure, or large database growth.

## Step 3: Triage into Four Action Buckets
Sort all findings into this exact priority structure:

### Bucket 1: Quick & Cheap Wins (Do First)
- Low effort + $0/negligible ongoing cost + high user clarity or reliability impact (e.g., broken links, split-ZIP label confusion, mobile layout bugs, slow SQL query missing an index).

### Bucket 2: Worthwhile Medium-Effort Improvements (Schedule Next)
- Moderate engineering effort + low/zero ongoing cost (e.g., adding a missing mayor governance note, improving transient address fallback handling, adding a new pilot state/city seed).

### Bucket 3: High-Cost or High-Complexity Items (Defer / Evaluate Carefully)
- Significant ongoing API/hosting expense or heavy maintenance burden (e.g., commercial election data licenses, near-live polling scrapers, down-ballot city council/school board expansion). Include a concrete cost/effort estimate and a leaner alternative (such as linking directly to official live pages).

### Bucket 4: Out of Scope / Guardrail Conflicts (Decline or Redirect)
- Requests that require storing user PII/search history, adding partisan ratings, or building internal message boards instead of off-platform pointers.

## Step 4: Output Format
1. Present a **Summary Triage Table** (`ID/Count`, `Category`, `Issue/Suggestion`, `Effort`, `Ongoing Cost`, `Bucket`).
2. List concrete **Recommended Next Steps** for Bucket 1 items with exact file paths in this repo so we can implement them immediately upon approval.
3. Do **not** modify application code or delete feedback rows until the user confirms which Bucket 1 or Bucket 2 items to execute.
