import { Client } from "pg";
import { getDirectDatabaseUrl, loadLocalEnvFiles } from "./load-env";
import { ingestIncoming120thCongress } from "./incoming-congress";
import { ingestFederal2026Elections } from "./federal-2026-elections";
import { ingestGovernors2026 } from "./governors-2026";

async function main() {
  loadLocalEnvFiles();
  const databaseUrl = getDirectDatabaseUrl();
  if (!databaseUrl) {
    console.error("DATABASE_URL_UNPOOLED or DATABASE_URL is required.");
    process.exit(1);
  }

  const requiresSsl =
    databaseUrl.includes("sslmode=require") ||
    databaseUrl.includes("neon.tech");
  const client = new Client({
    connectionString: databaseUrl,
    ssl: requiresSsl ? { rejectUnauthorized: false } : undefined,
  });

  await client.connect();
  try {
    const incoming = await ingestIncoming120thCongress(client, null);
    const elections2026 = await ingestFederal2026Elections(client, null);
    const governors2026 = await ingestGovernors2026(client, null);
    console.log("Incoming & 2026 elections summary:", {
      ...incoming,
      ...elections2026,
      ...governors2026,
    });
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("Incoming Congress ingestion failed:", err);
  process.exit(1);
});
