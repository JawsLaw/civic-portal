import assert from "node:assert/strict";
import { loadLocalEnvFiles } from "./ingest/load-env";
import {
  getOfficialsByJurisdictionIds,
  lookupJurisdictions,
} from "../src/lib/civic-service";

async function run() {
  loadLocalEnvFiles();
  console.log("Verifying live nationwide lookups against Neon Lakebase Postgres...\n");

  const testZips = [
    { zip: "97209", label: "Portland, OR" },
    { zip: "10001", label: "New York, NY" },
    { zip: "78701", label: "Austin, TX" },
    { zip: "60602", label: "Chicago, IL" },
    { zip: "82001", label: "Cheyenne, WY (At-Large CD)" },
    { zip: "97035", label: "Lake Oswego / Portland border, OR" },
  ];

  for (const { zip, label } of testZips) {
    const res = await lookupJurisdictions(zip);
    assert.notEqual(res.status, "not_found", `ZIP ${zip} (${label}) was not found`);
    if (res.status === "resolved") {
      const grouped = await getOfficialsByJurisdictionIds(res.jurisdictionIds);
      console.log(
        `✓ ZIP ${zip} (${label}) -> RESOLVED: ${grouped.groups.federal.length} federal, ${grouped.groups.state.length} state, ${grouped.groups.municipal.length} mayor | Sample: ${grouped.groups.federal.map((o) => o.full_name).join(", ")}`
      );
    } else if (res.status === "ambiguous") {
      console.log(
        `✓ ZIP ${zip} (${label}) -> SPLIT ZIP: ${res.sharedJurisdictions.length} shared, ${res.ambiguousGroups.length} ambiguous group(s) [${res.ambiguousGroups.map((g) => `${g.category}(${g.options.length})`).join(", ")}]`
      );
    }
  }

  // Verify live transient street address resolution via U.S. Census Geocoder (no address echo)
  const testAddr = "1221 SW 4th Ave, Portland, OR 97204";
  const addrRes = await lookupJurisdictions(testAddr);
  assert.equal(addrRes.status, "resolved", "Live Census Geocoder street lookup should resolve");
  assert.ok(
    !JSON.stringify(addrRes).includes("1221 SW 4th"),
    "Must never echo street address in lookup result"
  );
  const addrOfficials = await getOfficialsByJurisdictionIds(addrRes.jurisdictionIds);
  console.log(
    `\n✓ Live Census Geocoder transient street lookup -> ${addrRes.areaSummary}: ${addrOfficials.groups.federal.length} federal, ${addrOfficials.groups.state.length} state, ${addrOfficials.groups.municipal.length} mayor`
  );
  console.log(
    `  Federal: ${addrOfficials.groups.federal.map((o) => `${o.full_name} (${o.role_title})`).join(" | ")}`
  );
  console.log(
    `  State:   ${addrOfficials.groups.state.map((o) => `${o.full_name} (${o.role_title})`).join(" | ")}`
  );
  if (addrOfficials.groups.municipal.length > 0) {
    console.log(
      `  Mayor:   ${addrOfficials.groups.municipal.map((o) => `${o.full_name} (${o.role_title})`).join(" | ")}`
    );
  }

  console.log("\nAll live Neon nationwide checks passed!");
  process.exit(0);
}

run().catch((err) => {
  console.error("Live Neon verification failed:", err);
  process.exit(1);
});
