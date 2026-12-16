import { Client } from "pg";
import { getDirectDatabaseUrl, loadLocalEnvFiles } from "./ingest/load-env";

async function main() {
  loadLocalEnvFiles();
  const databaseUrl = getDirectDatabaseUrl();
  if (!databaseUrl) {
    console.error("Error: DATABASE_URL_UNPOOLED or DATABASE_URL must be set.");
    process.exit(1);
  }

  const daysArg = process.argv.find((a) => a.startsWith("--days="));
  const days = daysArg ? Math.max(1, Math.min(90, Number(daysArg.split("=")[1]) || 14)) : 14;

  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    const res = await client.query<{
      day: string;
      metric: string;
      count: number;
    }>(
      `SELECT TO_CHAR(day, 'YYYY-MM-DD') AS day, metric, count
       FROM daily_traffic_counts
       WHERE day >= CURRENT_DATE - ($1::int * INTERVAL '1 day')
       ORDER BY day DESC, metric ASC`,
      [days]
    );

    if (res.rows.length === 0) {
      console.log(`No aggregate traffic counts recorded in the last ${days} days yet.`);
      return;
    }

    const byDay = new Map<string, Record<string, number>>();
    for (const row of res.rows) {
      const rec = byDay.get(row.day) ?? {};
      rec[row.metric] = Number(row.count) || 0;
      byDay.set(row.day, rec);
    }

    console.log(`\nAnonymous Aggregate Daily Traffic (last ${days} days — zero PII/IPs/cookies):\n`);
    for (const [day, metrics] of byDay.entries()) {
      const parts = Object.entries(metrics)
        .map(([k, v]) => `${k}=${v}`)
        .join("  |  ");
      console.log(`  ${day}:  ${parts}`);
    }
    console.log("");
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("Failed to read daily traffic stats:", err);
  process.exit(1);
});
