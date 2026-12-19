import { Client } from "pg";
import { getDirectDatabaseUrl, loadLocalEnvFiles } from "./load-env";
import { ingestGovernorBillActions } from "./governor-actions";
import { ingestPresidentialBillActions } from "./presidential-actions";

async function main() {
  loadLocalEnvFiles();
  const databaseUrl = getDirectDatabaseUrl();
  const apiKey = process.env.OPENSTATES_API_KEY?.trim();

  if (!databaseUrl) {
    console.error(
      "Error: DATABASE_URL_UNPOOLED or DATABASE_URL must be set (or present in .env.local)."
    );
    process.exit(1);
  }
  if (!apiKey) {
    console.error("Error: OPENSTATES_API_KEY must be set in .env.local or environment.");
    process.exit(1);
  }

  const statesArg = process.argv.find((a) => a.startsWith("--states="));
  const allowedStates = statesArg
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
    await ingestGovernorBillActions(client, apiKey, allowedStates);
    if (!allowedStates) {
      await ingestPresidentialBillActions(client);
    }
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("Governor bill actions ingestion failed:", err);
  process.exit(1);
});
