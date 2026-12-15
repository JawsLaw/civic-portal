import fs from "node:fs";
import path from "node:path";
import { Client } from "pg";
import { getDirectDatabaseUrl, loadLocalEnvFiles } from "./load-env";
import { ingestFederalCongress } from "./federal-congress";
import { ingestOpenStates } from "./openstates";
import { ingestGovernorsAndTopMayors } from "./top-mayors";
import { ingestCensusZctaCrosswalks } from "./census-zcta";
import { loadFederalIncumbentIndex } from "./incumbency";
import { ingestMedslSenateElections } from "./medsl-senate-elections";
import { ingestMedsl2024Elections } from "./medsl-2024-elections";
import { ingestFederalRollCallVotes } from "./federal-votes";
import { ingestIncoming120thCongress } from "./incoming-congress";
import { ingestFederal2026Elections } from "./federal-2026-elections";
import { ingestGovernors2026 } from "./governors-2026";
import { ingestFederalCampaignFinance } from "./federal-campaign-finance";
import { ingestFederalPacContributions } from "./federal-pac-contributions";
import { ingestOfficialBirthDates } from "./birth-dates";
import { ingestFederalExternalIds } from "./external-ids";

function parseStatesArg(): Set<string> | null {
  const arg = process.argv.find((a) => a.startsWith("--states="));
  if (!arg) return null;
  const parts = arg
    .slice("--states=".length)
    .split(",")
    .map((s) => s.trim().toUpperCase())
    .filter((s) => /^[A-Z]{2}$/.test(s));
  return parts.length > 0 ? new Set(parts) : null;
}

async function main() {
  loadLocalEnvFiles();
  const databaseUrl = getDirectDatabaseUrl();
  if (!databaseUrl) {
    console.error(
      "Error: DATABASE_URL_UNPOOLED or DATABASE_URL must be set (or present in .env.local)."
    );
    process.exit(1);
  }

  const allowedStates = parseStatesArg();
  const skipZcta = process.argv.includes("--skip-zcta");
  const skipMayors = process.argv.includes("--skip-mayors");

  console.log(
    allowedStates
      ? `Starting targeted ingestion for states: ${Array.from(allowedStates).join(", ")}`
      : "Starting full nationwide ingestion (all 50 states + DC)..."
  );

  const requiresSsl =
    databaseUrl.includes("sslmode=require") ||
    databaseUrl.includes("neon.tech");
  const client = new Client({
    connectionString: databaseUrl,
    ssl: requiresSsl ? { rejectUnauthorized: false } : undefined,
  });

  await client.connect();
  try {
    // Ensure core 6 public tables exist
    const schemaSql = fs.readFileSync(
      path.join(process.cwd(), "db", "schema.sql"),
      "utf8"
    );
    await client.query(schemaSql);

    await client.query(`
      ALTER TABLE elections ADD COLUMN IF NOT EXISTS candidate_party TEXT;
      ALTER TABLE elections ADD COLUMN IF NOT EXISTS is_incumbent BOOLEAN;
    `);

    await ingestFederalCongress(client, allowedStates);
    await ingestOpenStates(client, allowedStates);
    if (!skipMayors) {
      await ingestGovernorsAndTopMayors(client, allowedStates);
    }
    if (!skipZcta) {
      await ingestCensusZctaCrosswalks(client, allowedStates);
    }
    const incumbentIndex = await loadFederalIncumbentIndex();
    await ingestMedslSenateElections(client, allowedStates, incumbentIndex);
    await ingestMedsl2024Elections(client, allowedStates, incumbentIndex);
    await ingestFederalRollCallVotes(client, 60);
    await ingestIncoming120thCongress(client, allowedStates);
    await ingestFederal2026Elections(client, allowedStates);
    await ingestGovernors2026(client, allowedStates);
    await ingestFederalCampaignFinance(client, allowedStates);
    await ingestFederalPacContributions(client);
    await ingestOfficialBirthDates(client, allowedStates);
    await ingestFederalExternalIds(client, allowedStates);

    const summary = await client.query<{
      jurisdictions: string;
      zips: string;
      officials: string;
      elections: string;
    }>(
      `SELECT
         (SELECT COUNT(*) FROM jurisdictions) AS jurisdictions,
         (SELECT COUNT(DISTINCT zip5) FROM zip_jurisdiction_map) AS zips,
         (SELECT COUNT(*) FROM officials) AS officials,
         (SELECT COUNT(*) FROM elections) AS elections`
    );
    console.log("\nNationwide ingestion complete:", summary.rows[0]);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("Nationwide ingestion failed:", err);
  process.exit(1);
});
