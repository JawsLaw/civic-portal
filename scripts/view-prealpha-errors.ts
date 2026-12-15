import { Client } from "pg";
import { getDirectDatabaseUrl, loadLocalEnvFiles } from "./ingest/load-env";

async function main() {
  loadLocalEnvFiles();
  const databaseUrl = getDirectDatabaseUrl();
  if (!databaseUrl) {
    console.log(
      "DATABASE_URL is not set. In embedded PGlite mode, pre-alpha errors are printed directly to server stdout."
    );
    return;
  }

  const limitArg = process.argv.find((a) => a.startsWith("--limit="));
  const limit = Math.min(
    200,
    Math.max(1, Number.parseInt(limitArg?.split("=")[1] ?? "30", 10) || 30)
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
    const exists = await client.query<{ exists: boolean }>(
      `SELECT EXISTS (
         SELECT 1 FROM information_schema.tables
         WHERE table_schema = 'public' AND table_name = 'prealpha_error_logs'
       ) AS exists`
    );
    if (!exists.rows[0]?.exists) {
      console.log("No prealpha_error_logs table exists yet (zero errors recorded).");
      return;
    }

    const res = await client.query<{
      id: number;
      occurred_minute: Date;
      error_kind: string;
      route_pattern: string;
      browser_family: string;
      theme_mode: string;
      app_version: string;
      message: string;
      stack_excerpt: string | null;
    }>(
      `SELECT id, occurred_minute, error_kind, route_pattern, browser_family, theme_mode, app_version, message, stack_excerpt
       FROM prealpha_error_logs
       ORDER BY id DESC
       LIMIT $1`,
      [limit]
    );

    if (res.rows.length === 0) {
      console.log("No pre-alpha errors recorded yet.");
      return;
    }

    console.log(`Showing latest ${res.rows.length} anonymized pre-alpha technical errors:\n`);
    for (const row of res.rows) {
      console.log(
        `#${row.id} [${row.occurred_minute.toISOString()}] ${row.error_kind} | ${row.route_pattern} | ${row.browser_family} (${row.theme_mode}) | ${row.app_version}`
      );
      console.log(`   Message: ${row.message}`);
      if (row.stack_excerpt) {
        const firstLines = row.stack_excerpt.split("\n").slice(0, 4).join("\n   ");
        console.log(`   Stack:   ${firstLines}`);
      }
      console.log("");
    }
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("Failed to read pre-alpha error logs:", err);
  process.exit(1);
});
