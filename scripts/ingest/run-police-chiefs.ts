import { Client } from "pg";
import { getDirectDatabaseUrl, loadLocalEnvFiles } from "./load-env";
import {
  collectCityPoliceChiefs,
  ingestCityPoliceChiefs,
} from "./police-chiefs";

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
    if (process.argv.includes("--dry-run")) {
      const chiefs = await collectCityPoliceChiefs(client);
      console.log(`\nPolice Chiefs Dry-Run: ${chiefs.length} matched cities.`);
      console.table(
        chiefs.slice(0, 25).map((c) => ({
          city: `${c.city.cityClean}, ${c.city.stateCode}`,
          name: c.fullName,
          role: c.roleTitle,
          appointedBy: c.appointedBy,
        }))
      );
      return;
    }

    await ingestCityPoliceChiefs(client);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("Police chiefs ingestion failed:", err);
  process.exit(1);
});
