import { Client } from "pg";
import { getDirectDatabaseUrl, loadLocalEnvFiles } from "./load-env";
import {
  ingestFederalAndStateOfficers,
  ingestScotusJustices,
} from "./federal-and-state-officers";

async function main() {
  loadLocalEnvFiles();
  const databaseUrl = getDirectDatabaseUrl();
  if (!databaseUrl) {
    console.error("Error: DATABASE_URL_UNPOOLED or DATABASE_URL must be set.");
    process.exit(1);
  }
  const scotusOnly = process.argv.includes("--scotus-only");
  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    if (scotusOnly) {
      await ingestScotusJustices(client);
    } else {
      await ingestFederalAndStateOfficers(client);
    }
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("Federal & state officers ingestion failed:", err);
  process.exit(1);
});
