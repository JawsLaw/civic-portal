import { Client } from "pg";
import { getDirectDatabaseUrl, loadLocalEnvFiles } from "./load-env";
import {
  backfillOfficialBios,
  backfillStateSupremeCourtContacts,
} from "./bios-and-court-contacts";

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
    await backfillStateSupremeCourtContacts(client);
    await backfillOfficialBios(client);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("Bios & court contacts backfill failed:", err);
  process.exit(1);
});
