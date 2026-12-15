import { Client } from "pg";
import { getDirectDatabaseUrl, loadLocalEnvFiles } from "./load-env";
import { ingestFederalExternalIds } from "./external-ids";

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
    await ingestFederalExternalIds(client);
    const res = await client.query<{
      with_bioguide: string;
      with_opensecrets: string;
      with_govtrack: string;
      with_ballotpedia: string;
    }>(
      `SELECT
         COUNT(*) FILTER (WHERE external_ids ? 'bioguide') AS with_bioguide,
         COUNT(*) FILTER (WHERE external_ids ? 'opensecrets') AS with_opensecrets,
         COUNT(*) FILTER (WHERE external_ids ? 'govtrack') AS with_govtrack,
         COUNT(*) FILTER (WHERE external_ids ? 'ballotpedia') AS with_ballotpedia
       FROM officials`
    );
    console.log("\nExternal ID coverage:", res.rows[0]);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("External ID ingestion failed:", err);
  process.exit(1);
});
