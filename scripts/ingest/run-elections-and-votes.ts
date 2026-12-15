import { Client } from "pg";
import { getDirectDatabaseUrl, loadLocalEnvFiles } from "./load-env";
import { loadFederalIncumbentIndex } from "./incumbency";
import { ingestMedslSenateElections } from "./medsl-senate-elections";
import { ingestMedsl2024Elections } from "./medsl-2024-elections";
import { ingestFederalRollCallVotes } from "./federal-votes";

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
  const skipVotes = process.argv.includes("--skip-votes");
  const skipElections = process.argv.includes("--skip-elections");
  const refreshCompleted = process.argv.includes("--refresh-completed");

  const requiresSsl =
    databaseUrl.includes("sslmode=require") ||
    databaseUrl.includes("neon.tech");
  const client = new Client({
    connectionString: databaseUrl,
    ssl: requiresSsl ? { rejectUnauthorized: false } : undefined,
  });

  await client.connect();
  try {
    // Ensure additive columns exist on live Neon tables without touching existing data
    await client.query(`
      ALTER TABLE elections ADD COLUMN IF NOT EXISTS candidate_party TEXT;
      ALTER TABLE elections ADD COLUMN IF NOT EXISTS is_incumbent BOOLEAN;
    `);

    if (!skipElections) {
      if (refreshCompleted) {
        console.log("Refreshing completed elections with full multi-candidate rosters...");
        await client.query(`DELETE FROM elections WHERE status = 'completed'`);
      }
      const incumbentIndex = await loadFederalIncumbentIndex();
      await ingestMedslSenateElections(client, allowedStates, incumbentIndex);
      await ingestMedsl2024Elections(client, allowedStates, incumbentIndex);
    }

    if (!skipVotes) {
      await ingestFederalRollCallVotes(client, 60);
    }

    const summary = await client.query<{
      completed_candidate_rows: string;
      distinct_completed_races: string;
      incumbent_rows: string;
      upcoming_elections: string;
      bills: string;
      official_votes: string;
    }>(
      `SELECT
         (SELECT COUNT(*) FROM elections WHERE status = 'completed') AS completed_candidate_rows,
         (SELECT COUNT(DISTINCT (jurisdiction_id, election_date, election_type)) FROM elections WHERE status = 'completed') AS distinct_completed_races,
         (SELECT COUNT(*) FROM elections WHERE status = 'completed' AND is_incumbent = TRUE) AS incumbent_rows,
         (SELECT COUNT(*) FROM elections WHERE status IN ('scheduled', 'projected')) AS upcoming_elections,
         (SELECT COUNT(*) FROM bills_and_votes) AS bills,
         (SELECT COUNT(*) FROM official_votes) AS official_votes`
    );
    console.log("\nElections & roll-call enrichment complete:", summary.rows[0]);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("Elections & roll-call ingestion failed:", err);
  process.exit(1);
});
