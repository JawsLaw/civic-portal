import { Client } from "pg";
import { getDirectDatabaseUrl, loadLocalEnvFiles } from "./load-env";
import { ingestOfficialBirthDates } from "./birth-dates";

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
    await ingestOfficialBirthDates(client);

    const summary = await client.query<{
      level: string;
      total: string;
      with_birth_date: string;
    }>(
      `SELECT
         j.level,
         COUNT(*) AS total,
         COUNT(o.birth_date) AS with_birth_date
       FROM officials o
       JOIN jurisdictions j ON j.id = o.jurisdiction_id
       GROUP BY j.level
       ORDER BY j.level`
    );
    console.log("\nBirth date coverage by level:", summary.rows);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("Birth date ingestion failed:", err);
  process.exit(1);
});
