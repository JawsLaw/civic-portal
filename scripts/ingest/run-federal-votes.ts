import { Client } from "pg";
import { getDirectDatabaseUrl, loadLocalEnvFiles } from "./load-env";
import { ingestFederalRollCallVotes } from "./federal-votes";

async function main() {
  loadLocalEnvFiles();
  const databaseUrl = getDirectDatabaseUrl();
  if (!databaseUrl) {
    console.error("Error: DATABASE_URL_STAGING (with --staging) or DATABASE_URL must be set.");
    process.exit(1);
  }

  const limitArg = process.argv.find((a) => a.startsWith("--limit="));
  const limitPerChamber = limitArg
    ? Math.max(20, Number(limitArg.slice("--limit=".length)) || 200)
    : 200;

  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    const res = await ingestFederalRollCallVotes(client, limitPerChamber);
    console.log("Federal roll-call votes sync complete:", res);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("Federal roll-call votes ingestion failed:", err);
  process.exit(1);
});
