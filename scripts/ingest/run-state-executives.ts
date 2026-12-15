import { Client } from "pg";
import { getDirectDatabaseUrl, loadLocalEnvFiles } from "./load-env";
import { ingestStatewideExecutives } from "./state-executives";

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
    await ingestStatewideExecutives(client);

    const summary = await client.query<{
      category: string;
      selection_method: string;
      count: string;
    }>(
      `SELECT j.category, o.selection_method, COUNT(*) AS count
       FROM officials o
       JOIN jurisdictions j ON j.id = o.jurisdiction_id
       WHERE j.category IN ('governor', 'attorney_general', 'secretary_of_state', 'lieutenant_governor')
         AND o.role_title NOT ILIKE '%-elect%'
       GROUP BY j.category, o.selection_method
       ORDER BY j.category, o.selection_method`
    );
    console.log("\nStatewide Executive Summary:");
    console.table(summary.rows);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("Statewide executives ingestion failed:", err);
  process.exit(1);
});
