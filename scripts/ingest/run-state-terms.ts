import { Client } from "pg";
import { getDirectDatabaseUrl, loadLocalEnvFiles } from "./load-env";
import { ingestOpenStatesTermDates } from "./state-term-dates";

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
    await ingestOpenStatesTermDates(client);

    const summary = await client.query<{
      level: string;
      category: string;
      total: string;
      with_term_start: string;
      with_phone: string;
    }>(
      `SELECT
         j.level,
         j.category,
         COUNT(*) AS total,
         COUNT(o.term_start) AS with_term_start,
         COUNT(o.office_phone) AS with_phone
       FROM officials o
       JOIN jurisdictions j ON j.id = o.jurisdiction_id
       GROUP BY j.level, j.category
       ORDER BY j.level, j.category`
    );
    console.log("\nTerm date & office phone coverage by category:");
    console.table(summary.rows);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("State term date backfill failed:", err);
  process.exit(1);
});
