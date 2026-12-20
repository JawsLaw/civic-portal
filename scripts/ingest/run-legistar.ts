import { Client } from "pg";
import { getDirectDatabaseUrl, loadLocalEnvFiles } from "./load-env";
import { ingestLegistarJurisdictions } from "./legistar";

async function main() {
  loadLocalEnvFiles();
  const databaseUrl = getDirectDatabaseUrl();

  if (!databaseUrl) {
    console.error(
      "Error: DATABASE_URL_STAGING (with --staging) or DATABASE_URL must be set."
    );
    process.exit(1);
  }

  const clientsArg = process.argv.find((a) => a.startsWith("--clients="));
  const filterClients = clientsArg
    ? new Set(
        clientsArg
          .slice("--clients=".length)
          .split(",")
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean)
      )
    : null;

  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await ingestLegistarJurisdictions(client, filterClients);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("Legistar ingestion failed:", err);
  process.exit(1);
});
