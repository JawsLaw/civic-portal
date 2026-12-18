import { Client } from "pg";
import { getDirectDatabaseUrl, loadLocalEnvFiles } from "./load-env";
import { ingestFederalCircuitCourts } from "./federal-circuit-courts";

async function main() {
  loadLocalEnvFiles();
  const databaseUrl = getDirectDatabaseUrl();
  if (!databaseUrl) {
    console.error("Error: DATABASE_URL (or DATABASE_URL_STAGING with --staging) must be set.");
    process.exit(1);
  }
  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await ingestFederalCircuitCourts(client);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("Federal circuit courts ingestion failed:", err);
  process.exit(1);
});
