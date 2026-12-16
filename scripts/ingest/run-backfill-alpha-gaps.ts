import { Client } from "pg";
import { getDirectDatabaseUrl, loadLocalEnvFiles } from "./load-env";
import { runAlphaGapBackfills } from "./backfill-alpha-gaps";

async function main() {
  loadLocalEnvFiles();
  const databaseUrl = getDirectDatabaseUrl();
  if (!databaseUrl) {
    console.error("Error: DATABASE_URL_UNPOOLED or DATABASE_URL must be set.");
    process.exit(1);
  }

  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await runAlphaGapBackfills(client);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("Alpha gap backfill failed:", err);
  process.exit(1);
});
