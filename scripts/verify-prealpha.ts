import assert from "node:assert/strict";
import {
  normalizeRoutePattern,
  scrubPiiText,
} from "../src/lib/pii-scrub";
import {
  buildSanitizedErrorReport,
  recordPreAlphaError,
} from "../src/lib/prealpha-errors";
import {
  savePreAlphaFeedback,
  validateAndSanitizeFeedback,
} from "../src/lib/prealpha-feedback";
import { extractOcdIdsFromCensusGeographies } from "../src/lib/address-resolver";
import { query } from "../src/lib/db";

async function run() {
  console.log("Running Pre-Alpha Privacy, Error Logging & Geocoder Checks...\n");

  // 1. Route normalization must strip IDs and query strings
  assert.equal(normalizeRoutePattern("/?j=1,2,3"), "/");
  assert.equal(normalizeRoutePattern("/officials/42?from=1,2,3"), "/officials/[id]");
  assert.equal(normalizeRoutePattern("https://example.org/officials/99?addr=secret"), "/officials/[id]");
  assert.equal(normalizeRoutePattern("/some/unknown/path?x=1"), "/other");
  console.log("✓ Route pattern normalizer strips query strings and numeric IDs");

  // 2. PII scrubber must redact addresses, ZIPs, emails, phones, IPs, and query params
  const dirty =
    "Hydration mismatch at /officials/3?j=1,2 for 380 A Ave in 97035 (email user@example.com, phone 503-555-1212, ip 192.168.1.44)";
  const cleaned = scrubPiiText(dirty, 400);
  assert.ok(!cleaned.includes("380 A Ave"), `Address leaked: ${cleaned}`);
  assert.ok(!cleaned.includes("97035"), `ZIP leaked: ${cleaned}`);
  assert.ok(!cleaned.includes("user@example.com"), `Email leaked: ${cleaned}`);
  assert.ok(!cleaned.includes("503-555-1212"), `Phone leaked: ${cleaned}`);
  assert.ok(!cleaned.includes("192.168.1.44"), `IP leaked: ${cleaned}`);
  assert.ok(!cleaned.includes("?j=1,2"), `Query string leaked: ${cleaned}`);
  console.log("✓ PII scrubber redacts street addresses, ZIPs, emails, phones, IPs, and query params");

  // 3. Sanitized error report + PostgreSQL insert check (zero PII columns)
  const report = buildSanitizedErrorReport({
    errorKind: "hydration_mismatch",
    route: "/officials/14?from=1,3,5",
    message: "Hydration failed near 121 N LaSalle St 60602 data-darkreader-inline-stroke",
    stack: "at svg (SiteHeader.tsx:14:13)\n  at RootLayout (layout.tsx:48:9)",
    browserFamily: "Chrome",
    themeMode: "dark",
  });
  assert.equal(report.error_kind, "hydration_mismatch");
  assert.equal(report.route_pattern, "/officials/[id]");
  assert.ok(!report.message.includes("121 N LaSalle St"));
  assert.ok(!report.message.includes("60602"));
  assert.ok(report.occurred_minute.endsWith(":00.000Z"), "Timestamp must be rounded to the minute");

  await recordPreAlphaError(report);
  const saved = await query<{
    error_kind: string;
    route_pattern: string;
    message: string;
    browser_family: string;
    theme_mode: string;
  }>(`SELECT error_kind, route_pattern, message, browser_family, theme_mode FROM prealpha_error_logs ORDER BY id DESC LIMIT 1`);
  assert.equal(saved.length, 1);
  assert.equal(saved[0].error_kind, "hydration_mismatch");
  assert.equal(saved[0].route_pattern, "/officials/[id]");
  assert.equal(saved[0].browser_family, "Chrome");
  assert.ok(!saved[0].message.includes("60602"));
  console.log("✓ Pre-alpha error logger stores only scrubbed technical metadata");

  // 4. Census Geocoder OCD ID extraction (standard state, at-large state, DC)
  const orGeo = extractOcdIdsFromCensusGeographies({
    States: [{ STUSAB: "OR", NAME: "Oregon" }],
    "119th Congressional Districts": [{ CD119: "05", BASENAME: "5" }],
    "2024 State Legislative Districts - Upper": [{ SLDU: "019", BASENAME: "19" }],
    "2024 State Legislative Districts - Lower": [{ SLDL: "038", BASENAME: "38" }],
    "Incorporated Places": [{ NAME: "Lake Oswego city", BASENAME: "Lake Oswego" }],
  });
  assert.equal(orGeo.stateAbbr, "OR");
  assert.equal(orGeo.placeName, "Lake Oswego");
  assert.ok(orGeo.ocdIds.includes("ocd-division/country:us/state:or"));
  assert.ok(orGeo.ocdIds.includes("ocd-division/country:us/state:or/cd:5"));
  assert.ok(orGeo.ocdIds.includes("ocd-division/country:us/state:or/sldu:19"));
  assert.ok(orGeo.ocdIds.includes("ocd-division/country:us/state:or/sldl:38"));
  assert.ok(orGeo.ocdIds.includes("ocd-division/country:us/state:or/place:lake_oswego"));

  const wyGeo = extractOcdIdsFromCensusGeographies({
    States: [{ STUSAB: "WY", NAME: "Wyoming" }],
    "119th Congressional Districts": [{ CD119: "00", BASENAME: "At Large" }],
  });
  assert.ok(wyGeo.ocdIds.includes("ocd-division/country:us/state:wy/cd:at-large"));
  console.log("✓ Census Geocoder OCD ID extraction handles standard & at-large districts");

  // 5. Feedback validator & standalone table check (strips query strings, scrubs PII, supports PNG)
  const tinyPng =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
  const fbCheck = validateAndSanitizeFeedback({
    category: "Data Issue",
    message: "Missing opponent on /officials/12?j=1,2 near 380 A Ave 97035",
    pagePath: "/officials/12?from=1,2,3&secret=abc",
    attachments: [tinyPng],
  });
  assert.equal(fbCheck.ok, true);
  if (fbCheck.ok) {
    assert.equal(fbCheck.data.page_path, "/officials/[id]");
    assert.ok(!fbCheck.data.message.includes("380 A Ave"));
    assert.ok(!fbCheck.data.message.includes("97035"));
    assert.equal(fbCheck.data.attachments.length, 1);
    const fbId = await savePreAlphaFeedback(fbCheck.data);
    assert.ok(fbId > 0);
  }
  const badMime = validateAndSanitizeFeedback({
    category: "Bug",
    message: "Test bad attachment",
    pagePath: "/",
    attachments: ["data:text/html;base64,PHNjcmlwdD48L3NjcmlwdD4="],
  });
  assert.equal(badMime.ok, false);
  console.log("✓ Pre-alpha feedback strips query strings, scrubs PII, validates images, and saves standalone");

  console.log("\nAll Pre-Alpha verification checks passed!");
}

run().catch((err) => {
  console.error("Pre-Alpha verification failed:", err);
  process.exit(1);
});
