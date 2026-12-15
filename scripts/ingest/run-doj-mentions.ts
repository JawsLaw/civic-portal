import { Client } from "pg";
import { getDirectDatabaseUrl, loadLocalEnvFiles } from "./load-env";
import { ingestDojRecordMentions } from "./doj-mentions";

async function main() {
  loadLocalEnvFiles();
  const databaseUrl = getDirectDatabaseUrl();
  if (!databaseUrl) {
    console.error(
      "Error: DATABASE_URL_UNPOOLED or DATABASE_URL must be set (or present in .env.local)."
    );
    process.exit(1);
  }

  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await ingestDojRecordMentions(client);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("DOJ record mentions ingestion failed:", err);
  process.exit(1);
});
