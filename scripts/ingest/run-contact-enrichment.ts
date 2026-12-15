import { Client } from "pg";
import { getDirectDatabaseUrl, loadLocalEnvFiles } from "./load-env";
import { ingestContactEnrichment } from "./contact-enrichment";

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
    await ingestContactEnrichment(client);
    const stats = await client.query<{
      level: string;
      with_address: string;
      with_socials: string;
    }>(`
      SELECT j.level,
             COUNT(o.office_address) AS with_address,
             COUNT(o.social_links) AS with_socials
      FROM officials o
      JOIN jurisdictions j ON j.id = o.jurisdiction_id
      GROUP BY j.level
      ORDER BY j.level
    `);
    console.log("\nContact Enrichment Coverage:");
    console.table(stats.rows);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("Contact enrichment failed:", err);
  process.exit(1);
});
