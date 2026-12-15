import { Client } from "pg";
import { getDirectDatabaseUrl, loadLocalEnvFiles } from "./load-env";
import { ingestFederalCampaignFinance } from "./federal-campaign-finance";
import { ingestFederalPacContributions } from "./federal-pac-contributions";

async function main() {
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
    await ingestFederalCampaignFinance(client);
    await ingestFederalPacContributions(client);

    const summary = await client.query<{
      total_rows: string;
      distinct_officials: string;
      cycle_2026: string;
      cycle_2024: string;
    }>(
      `SELECT
         COUNT(*) AS total_rows,
         COUNT(DISTINCT official_id) AS distinct_officials,
         COUNT(*) FILTER (WHERE cycle = 2026) AS cycle_2026,
         COUNT(*) FILTER (WHERE cycle = 2024) AS cycle_2024
       FROM campaign_finance`
    );
    console.log("\nCampaign finance table summary:", summary.rows[0]);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("Campaign finance ingestion failed:", err);
  process.exit(1);
});
