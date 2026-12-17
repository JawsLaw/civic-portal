import { Client } from "pg";
import { getDirectDatabaseUrl, loadLocalEnvFiles } from "./load-env";
import {
  ingestJudicialOpinions,
  ingestPerJusticeOpinions,
} from "./judicial-opinions";

async function main() {
  loadLocalEnvFiles();
  const databaseUrl = getDirectDatabaseUrl();
  const apiToken = process.env.COURTLISTENER_API_TOKEN?.trim();

  if (!databaseUrl) {
    console.error("Error: DATABASE_URL_UNPOOLED or DATABASE_URL must be set.");
    process.exit(1);
  }
  if (!apiToken) {
    console.error(
      "Error: COURTLISTENER_API_TOKEN is not set in .env.local.\n" +
        "Get a free token at https://www.courtlistener.com/profile/api/ and add COURTLISTENER_API_TOKEN=<token> to .env.local."
    );
    process.exit(1);
  }

  const statesArg = process.argv.find((a) => a.startsWith("--states="));
  const stateFilter = statesArg
    ? new Set(
        statesArg
          .slice("--states=".length)
          .split(",")
          .map((s) => s.trim().toUpperCase())
          .filter(Boolean)
      )
    : undefined;
  const perJustice = process.argv.includes("--per-justice");
  const limitArg = process.argv.find((a) => a.startsWith("--limit="));
  const limit = limitArg ? Number.parseInt(limitArg.slice("--limit=".length), 10) || 120 : 120;

  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    if (perJustice) {
      await ingestPerJusticeOpinions(client, apiToken, stateFilter, limit);
    } else {
      await ingestJudicialOpinions(client, apiToken, stateFilter);
    }
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("Judicial opinions ingestion failed:", err);
  process.exit(1);
});
