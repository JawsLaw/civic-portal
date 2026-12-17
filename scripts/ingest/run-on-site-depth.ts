import { Client } from "pg";
import { getDirectDatabaseUrl, loadLocalEnvFiles } from "./load-env";
import {
  ingestCongressCommittees,
  ingestHouseStockDisclosures,
  ingestPresidentialExecutiveOrders,
  ingestSponsoredBills,
} from "./on-site-depth";

async function main() {
  loadLocalEnvFiles();
  const databaseUrl = getDirectDatabaseUrl();
  if (!databaseUrl) {
    console.error("Error: DATABASE_URL (or DATABASE_URL_STAGING with --staging) must be set.");
    process.exit(1);
  }
  const explicitKey =
    process.env.CONGRESS_API_KEY?.trim() ||
    process.env.FEC_API_KEY?.trim() ||
    null;
  const congressApiKey = explicitKey || "DEMO_KEY";
  const maxFederalMembers = explicitKey ? 540 : 25;
  const sponsoredOnly = process.argv.includes("--sponsored-only");

  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    if (!sponsoredOnly) {
      await ingestCongressCommittees(client);
      await ingestPresidentialExecutiveOrders(client);
      await ingestHouseStockDisclosures(client);
    }
    await ingestSponsoredBills(client, congressApiKey, maxFederalMembers);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("On-site depth ingestion failed:", err);
  process.exit(1);
});
