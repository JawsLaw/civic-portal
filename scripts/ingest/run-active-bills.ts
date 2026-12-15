import { Client } from "pg";
import { getDirectDatabaseUrl, loadLocalEnvFiles } from "./load-env";
import { ingestActiveBills } from "./active-bills";

async function main() {
  loadLocalEnvFiles();
  const databaseUrl = getDirectDatabaseUrl();
  if (!databaseUrl) {
    console.error("Error: DATABASE_URL_UNPOOLED or DATABASE_URL must be set.");
    process.exit(1);
  }

  const federalOnly = process.argv.includes("--federal-only");
  const statesArg = process.argv.find((a) => a.startsWith("--states="));
  const stateFilter = statesArg
    ? new Set(
        statesArg
          .slice("--states=".length)
          .split(",")
          .map((s) => s.trim().toUpperCase())
          .filter(Boolean)
      )
    : undefined;

  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await ingestActiveBills(client, { federalOnly, stateFilter });

    const summary = await client.query<{
      level: string;
      states: string;
      bills: string;
    }>(`
      SELECT level, COUNT(DISTINCT TRIM(state_code)) AS states, COUNT(*) AS bills
      FROM active_bills
      GROUP BY level
      ORDER BY level
    `);
    console.log("\nActive Bills Summary:");
    console.table(summary.rows);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("Active bills ingestion failed:", err);
  process.exit(1);
});
