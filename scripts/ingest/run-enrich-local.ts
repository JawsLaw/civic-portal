import { Client } from "pg";
import { getDirectDatabaseUrl, loadLocalEnvFiles } from "./load-env";
import { enrichLocalBiosBatch } from "./enrich-local-bios";

async function main() {
  loadLocalEnvFiles();
  const databaseUrl = getDirectDatabaseUrl();
  if (!databaseUrl) {
    console.error("Error: DATABASE_URL_STAGING (with --staging) or DATABASE_URL must be set.");
    process.exit(1);
  }
  const limitArg = process.argv.find((a) => a.startsWith("--limit="));
  const limit = limitArg ? Math.max(1, Number(limitArg.slice("--limit=".length)) || 100) : 100;

  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await enrichLocalBiosBatch(client, limit);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("Nationwide local bio enrichment failed:", err);
  process.exit(1);
});
