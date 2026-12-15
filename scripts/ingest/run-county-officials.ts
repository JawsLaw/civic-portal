import { Client } from "pg";
import { getDirectDatabaseUrl, loadLocalEnvFiles } from "./load-env";
import {
  collectCountyOfficials,
  ingestCountyOfficials,
} from "./county-officials";

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  if (dryRun) {
    const { officials, stats } = await collectCountyOfficials();
    console.log("\nCounty Officials Dry-Run Summary:", stats);
    const spotFips = new Set([
      "06037", // LA
      "17031", // Cook
      "48201", // Harris
      "04013", // Maricopa
      "41051", // Multnomah
      "53033", // King
      "12086", // Miami-Dade
      "36061", // Manhattan
      "48453", // Travis
      "27053", // Hennepin
      "51059", // Fairfax
    ]);
    const sample = officials
      .filter((o) => spotFips.has(o.fips5))
      .sort((a, b) => a.fips5.localeCompare(b.fips5) || a.category.localeCompare(b.category))
      .map((o) => ({
        county: `${o.countyFullName}, ${o.stateCode}`,
        category: o.category,
        name: o.fullName,
        party: o.party ?? "-",
        method: o.selectionMethod,
      }));
    console.table(sample);
    return;
  }

  loadLocalEnvFiles();
  const databaseUrl = getDirectDatabaseUrl();
  if (!databaseUrl) {
    console.error(
      "Error: DATABASE_URL_UNPOOLED or DATABASE_URL must be set (or present in .env.local)."
    );
    process.exit(1);
  }

  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await ingestCountyOfficials(client);

    const summary = await client.query<{
      category: string;
      selection_method: string;
      count: string;
    }>(`
      SELECT j.category, o.selection_method, COUNT(*) AS count
      FROM officials o
      JOIN jurisdictions j ON j.id = o.jurisdiction_id
      WHERE j.category IN ('county_executive', 'county_sheriff', 'district_attorney')
      GROUP BY j.category, o.selection_method
      ORDER BY j.category, o.selection_method
    `);
    console.log("\nCounty Leadership Database Summary:");
    console.table(summary.rows);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("County officials ingestion failed:", err);
  process.exit(1);
});
