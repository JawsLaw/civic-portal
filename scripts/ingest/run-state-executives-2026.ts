import { Client } from "pg";
import { getDirectDatabaseUrl, loadLocalEnvFiles } from "./load-env";
import { ingestStateExecutives2026 } from "./state-executives-2026";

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
    await ingestStateExecutives2026(client);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("2026 state executives sync failed:", err);
  process.exit(1);
});
