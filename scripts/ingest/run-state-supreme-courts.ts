import { Client } from "pg";
import { getDirectDatabaseUrl, loadLocalEnvFiles } from "./load-env";
import {
  fetchAllStateSupremeCourts,
  ingestStateSupremeCourts,
} from "./state-supreme-courts";

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  if (dryRun) {
    const { byState, missingStates } = await fetchAllStateSupremeCourts();
    let total = 0;
    const summary: Array<{
      state: string;
      count: number;
      chief: string;
      sample: string;
    }> = [];
    for (const [st, list] of [...byState.entries()].sort((a, b) =>
      a[0].localeCompare(b[0])
    )) {
      total += list.length;
      const chief = list.find((j) => j.isChief)?.fullName ?? "(none)";
      summary.push({
        state: st,
        count: list.length,
        chief,
        sample: list.map((j) => j.fullName).slice(0, 3).join(", "),
      });
    }
    console.table(summary);
    console.log(
      `Dry-run complete: ${byState.size}/50 states, ${total} justices.`
    );
    if (missingStates.length > 0) {
      console.log("Missing states:", missingStates);
    }
    return;
  }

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
    await ingestStateSupremeCourts(client);

    const summary = await client.query<{
      selection_method: string;
      states: string;
      justices: string;
      with_dob: string;
    }>(`
      SELECT
        o.selection_method,
        COUNT(DISTINCT TRIM(j.state_code)) AS states,
        COUNT(*) AS justices,
        COUNT(o.birth_date) AS with_dob
      FROM officials o
      JOIN jurisdictions j ON j.id = o.jurisdiction_id
      WHERE j.category = 'state_supreme_court'
      GROUP BY o.selection_method
      ORDER BY o.selection_method
    `);
    console.log("\nState Supreme Court Summary:");
    console.table(summary.rows);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("State Supreme Court ingestion failed:", err);
  process.exit(1);
});
