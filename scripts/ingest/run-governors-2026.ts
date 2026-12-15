import { Client } from "pg";
import { getDirectDatabaseUrl, loadLocalEnvFiles } from "./load-env";
import { ingestGovernors2026 } from "./governors-2026";
import { ingestOfficialBirthDates } from "./birth-dates";

async function main() {
  loadLocalEnvFiles();
  const databaseUrl = getDirectDatabaseUrl();
  if (!databaseUrl) {
    console.error("DATABASE_URL_UNPOOLED or DATABASE_URL is required.");
    process.exit(1);
  }

  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    const govs = await ingestGovernors2026(client, null);
    console.log("2026 Gubernatorial ingestion complete:", govs);
    await ingestOfficialBirthDates(client, null);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("2026 Gubernatorial ingestion failed:", err);
  process.exit(1);
});
