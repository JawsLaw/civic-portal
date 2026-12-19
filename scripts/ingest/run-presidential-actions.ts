import { Client } from "pg";
import { getDirectDatabaseUrl, loadLocalEnvFiles } from "./load-env";
import { ingestPresidentialBillActions } from "./presidential-actions";

async function main() {
  loadLocalEnvFiles();
  const databaseUrl = getDirectDatabaseUrl();

  if (!databaseUrl) {
    console.error(
      "Error: DATABASE_URL_STAGING (with --staging) or DATABASE_URL must be set."
    );
    process.exit(1);
  }

  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await ingestPresidentialBillActions(client);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("Presidential bill actions ingestion failed:", err);
  process.exit(1);
});
