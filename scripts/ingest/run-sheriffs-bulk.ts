import { Client } from "pg";
import { getDirectDatabaseUrl, loadLocalEnvFiles } from "./load-env";
import { ingestBulkStateSheriffs } from "./sheriffs-bulk";

async function main() {
  loadLocalEnvFiles();
  const databaseUrl = getDirectDatabaseUrl();
  if (!databaseUrl) {
    console.error("Error: DATABASE_URL_STAGING (with --staging) or DATABASE_URL must be set.");
    process.exit(1);
  }

  const statesArg = process.argv.find((a) => a.startsWith("--states="));
  const states = statesArg
    ? new Set(
        statesArg
          .slice("--states=".length)
          .split(",")
          .map((s) => s.trim().toUpperCase())
          .filter(Boolean)
      )
    : null;

  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await ingestBulkStateSheriffs(client, states);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("Bulk state sheriffs ingestion failed:", err);
  process.exit(1);
});
