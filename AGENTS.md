---
description: Collaboration style, Preview-first release cadence, and UI/engineering guardrails for Civic Lookup Portal.
---

# Civic Lookup Portal — Working Rules

## 1. Collaboration & Clarifying Questions
- When the user flags a broad or subjective issue (especially visual taste, color balance, layout feel, or scope) or expresses uncertainty about a change, **pause before making sweeping multi-file edits**.
- Ask 1–2 concise clarifying questions and present 2–3 concrete options with brief trade-offs so the user can pick the direction (or hybrid) first.
- Keep responses concise and direct; execute immediately when the user gives a clear, unambiguous instruction.

## 2. Release & Preview Cadence
- **Preview-First for Features & UI Changes:** All non-bug, non-data-fix features and UI redesigns go on a `preview/*` branch backed by Neon `staging` (`--staging`) and a Vercel Preview URL first. Only merge to `main` and run Production ingests after user approval.
- **Direct to Production for Fixes:** Pure bug fixes and surgical data fixes may go directly to `main` / Production.
- **Preview Mobile Toggle:** Keep `PreviewViewportToggle` mounted in `src/app/layout.tsx` gated strictly on `process.env.VERCEL_ENV === "preview"` so every Vercel Preview build includes a Desktop / Mobile (390px) switcher while Production renders nothing.

## 3. UI, Semantic Color & Tailwind Guardrails
- **Protect Semantic Colors During Theme Sweeps:** Never flatten functional color coding into the global brand accent. Always keep distinct colors for:
  - **Multi-segment charts** (e.g., FEC Source Breakdown: Sky Blue for Individual vs. Amber for PAC vs. Stone for Party/Transfers).
  - **Legislative progression badges** (Emerald = Sent to Executive / Enacted / Signed; Sky Blue = Passed 1 Chamber; Amber = Floor Calendar / Reported; Stone = Introduced).
  - **Party & Nonpartisan badges** (Nonpartisan stays Teal; Democratic Blue, Republican Red, Green Party Emerald, etc.).
  - **Brand mark:** Keep the original teal/emerald Capitol icon in `SiteHeader.tsx`.
- **Restrained Dark-Mode Accent:** In Compact Editorial dark mode (`#0c0c0b` / `#141412` / `#1c1b18`), reserve warm amber strictly for primary actions and active selections; keep repeated secondary links, card CTAs, and section icons in warm ivory/stone (`#e7e4dc` / `#b8b3a8`) that warm on hover.
- **No Duplicate Adjacent Selectors:** Do not stack two controls that select the same dimension right next to each other (e.g., merge summary stat ribbons or descriptive cards into the single `role="tablist"` control).
- **Tailwind v3 Opacity Safety:** Only use standard Tailwind v3 opacity steps (`/5`, `/10`, `/15`, …, `/95`) or bracket syntax (`/[0.12]`). Never write `/12` or `/8`, which silently drop in dark mode and fall back to light-mode fills.

## 4. Local Environment & Privacy Invariants
- **Zero User Data Retention & Strict Neutrality:** Never introduce tracking cookies, third-party client analytics, IP/address persistence, or partisan framing.
- **Windows Local Verification:** Run `npm.cmd run typecheck` locally (with Node/npm on `PATH` in PowerShell 5.1); **never** run `npm run build` locally (let Vercel build on push).
