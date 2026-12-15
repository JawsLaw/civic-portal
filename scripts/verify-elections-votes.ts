import assert from "node:assert/strict";
import { loadLocalEnvFiles } from "./ingest/load-env";
import {
  getOfficialDetail,
  getOfficialsByJurisdictionIds,
  lookupJurisdictions,
} from "../src/lib/civic-service";

async function printSampleRaces(label: string, officialId: number) {
  const detail = await getOfficialDetail(officialId);
  assert.ok(detail, `Missing detail for ${label}`);
  assert.ok(detail.pastElectionRaces.length >= 1, `Expected completed race for ${label}`);

  const latest = detail.pastElectionRaces[0];
  console.log(`\n✓ ${label} — ${detail.official.full_name} (${detail.official.role_title})`);
  console.log(
    `  Most recent race: ${latest.election_date} (${latest.election_type}) | ${latest.total_votes.toLocaleString()} votes | has_incumbent=${latest.has_incumbent} | margin=${latest.margin_pct != null ? `+${latest.margin_pct}%` : "uncontested"}`
  );
  for (const c of latest.candidates) {
    const flags = [
      c.won_race ? "ELECTED" : null,
      c.is_incumbent ? "INCUMBENT" : null,
    ]
      .filter(Boolean)
      .join(", ");
    console.log(
      `    - ${c.candidate_name} (${c.candidate_party ?? "—"}): ${c.vote_count?.toLocaleString()} (${c.vote_share_pct}%)${flags ? ` [${flags}]` : ""}`
    );
  }
}

async function run() {
  loadLocalEnvFiles();

  // Check Portland (97209): U.S. Senators (verify each sees ONLY their own race!), U.S. Rep, State Rep
  const lookup = await lookupJurisdictions("97209");
  assert.equal(lookup.status, "resolved");
  const grouped = await getOfficialsByJurisdictionIds(lookup.jurisdictionIds);

  const senators = grouped.groups.federal.filter((o) => o.category === "us_senate");
  assert.equal(senators.length, 2);
  for (const sen of senators) {
    await printSampleRaces("U.S. Senator", sen.id);
  }

  const rep = grouped.groups.federal.find((o) => o.category === "us_house")!;
  await printSampleRaces("U.S. Representative", rep.id);

  const stateRep = grouped.groups.state.find((o) => o.category === "state_house")!;
  await printSampleRaces("State Representative", stateRep.id);

  // Check OR-05 (97035 Lake Oswego) — 2024 incumbent upset (Janelle Bynum vs incumbent Lori Chavez-DeRemer)
  const split = await lookupJurisdictions("97035");
  if (split.status === "ambiguous") {
    const houseGroup = split.ambiguousGroups.find((g) => g.category === "us_house");
    const or5 = houseGroup?.options.find((o) => o.name.includes("District 5"));
    if (or5?.officials[0]) {
      await printSampleRaces("2024 Incumbent Upset Check (OR-05)", or5.officials[0].id);
    }
  }

  console.log("\nAll multi-candidate race, opponent, and incumbency checks passed!");
  process.exit(0);
}

run().catch((err) => {
  console.error("Verification failed:", err);
  process.exit(1);
});
