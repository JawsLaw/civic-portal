import assert from "node:assert/strict";
import { query } from "../src/lib/db";
import { formatRetirementSubtext } from "../src/lib/format";
import {
  getOfficialDetail,
  getOfficialsByJurisdictionIds,
  lookupJurisdictions,
  searchOfficialsByName,
} from "../src/lib/civic-service";

async function run() {
  console.log("Running Civic Portal dry-run verification checks...\n");

  // 1. Verify schema contains ONLY public civic tables (no users / search_logs)
  const tables = await query<{ table_name: string }>(
    `SELECT table_name
     FROM information_schema.tables
     WHERE table_schema = 'public'
     ORDER BY table_name`
  );
  const tableNames = tables.map((t) => t.table_name);
  assert.deepEqual(tableNames, [
    "active_bills",
    "bills_and_votes",
    "campaign_finance",
    "campaign_finance_pacs",
    "daily_traffic_counts",
    "doj_record_mentions",
    "elections",
    "governor_bill_actions",
    "judicial_opinions",
    "jurisdictions",
    "official_votes",
    "officials",
    "zip_jurisdiction_map",
  ]);
  console.log("✓ Schema privacy check passed (13 public/aggregate tables only, zero user/log tables)");

  // 2. Unambiguous ZIP lookup (97209)
  const zip97209 = await lookupJurisdictions("97209");
  assert.equal(zip97209.status, "resolved");
  assert.ok(zip97209.jurisdictionIds.length >= 6);
  const officials97209 = await getOfficialsByJurisdictionIds(zip97209.jurisdictionIds);
  assert.equal(officials97209.groups.federal.length, 3); // 2 U.S. Senators + 1 U.S. Rep
  assert.equal(officials97209.groups.state.length, 3); // Governor + State Sen + State Rep
  assert.equal(officials97209.groups.municipal.length, 1); // Mayor only
  console.log("✓ Unambiguous ZIP 97209 resolved to Federal, State, and Municipal (Mayor)");

  // 3. Split / Ambiguous ZIP lookup (97035)
  const zip97035 = await lookupJurisdictions("97035");
  assert.equal(zip97035.status, "ambiguous");
  assert.equal(zip97035.areaPresets.length, 3);
  assert.ok(zip97035.ambiguousGroups.some((g) => g.category === "mayor"));
  assert.ok(zip97035.ambiguousGroups.some((g) => g.category === "us_house"));
  console.log("✓ Split ZIP 97035 returns inline plain-English presets & officeholder clues");

  // 4. Transient street address resolution (must not echo address back)
  const secretAddress = "380 A Ave, Lake Oswego, OR 97035";
  const addrMatch = await lookupJurisdictions(secretAddress, "97035");
  assert.equal(addrMatch.status, "resolved");
  assert.equal(addrMatch.resolvedVia, "transient_address");
  const serialized = JSON.stringify(addrMatch);
  assert.ok(!serialized.includes("380 A Ave"), "Street address must never appear in response");
  assert.ok(addrMatch.jurisdictionIds.includes(13), "Should resolve City of Lake Oswego");
  console.log("✓ Transient street address resolved in memory without echoing address");

  // 5. Legislator detail (has roll-call votes, past & upcoming elections, finance, disclosures, community links)
  const legislator = await getOfficialDetail(3); // Hannah Park, U.S. Rep
  assert.ok(legislator);
  assert.equal(legislator.isExecutiveRole, false);
  assert.ok(legislator.votes.length >= 3);
  assert.ok(legislator.upcomingElections.length >= 1);
  assert.ok(legislator.pastElections.length >= 1);
  assert.ok(legislator.campaignFinance.length >= 1);
  assert.ok(legislator.publicRecordLinks.length >= 4);
  assert.ok(legislator.communityLinks.length >= 1);
  console.log("✓ Federal legislator detail includes roll-call votes, elections, FEC finance, and disclosure links");

  // 6. Mayor detail (executive governance note, zero fake legislative votes)
  const mayor = await getOfficialDetail(14); // Mayor of Lake Oswego (council-manager)
  assert.ok(mayor);
  assert.equal(mayor.isExecutiveRole, true);
  assert.equal(mayor.votes.length, 0);
  assert.ok(mayor.official.governance_note?.includes("council-manager"));
  console.log("✓ Mayor detail displays neutral council-manager executive note and zero fake votes");

  // 7. Age & SSA Full Retirement Age (67) calculation
  const seniorSenator = await getOfficialDetail(1);
  assert.ok(seniorSenator?.official.age != null && seniorSenator.official.age > 67);
  assert.ok(
    formatRetirementSubtext(seniorSenator.official.age)?.includes(
      "past SSA Full Retirement Age (67)"
    )
  );
  assert.equal(formatRetirementSubtext(legislator.official.age), null);
  console.log("✓ Age and SSA Full Retirement Age (67) sub-text verified");

  // 8. Direct official name search & address privacy guard
  const nameMatches = await searchOfficialsByName("Park");
  assert.ok(nameMatches.some((m) => m.full_name === "Hannah Park"));
  const zipRejected = await searchOfficialsByName("97209");
  assert.equal(zipRejected.length, 0);
  const addrRejected = await searchOfficialsByName("380 A Ave");
  assert.equal(addrRejected.length, 0);
  console.log("✓ Official name autocomplete matches names and rejects numeric/address inputs");

  console.log("\nAll Civic Portal dry-run checks passed!");
}

run().catch((err) => {
  console.error("Verification failed:", err);
  process.exit(1);
});
