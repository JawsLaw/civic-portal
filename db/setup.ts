import fs from "node:fs";
import path from "node:path";
import { Client } from "pg";
import { PGlite } from "@electric-sql/pglite";

async function main() {
  const dbDir = path.join(process.cwd(), "db");
  const schemaSql = fs.readFileSync(path.join(dbDir, "schema.sql"), "utf8");
  const seedSql = fs.readFileSync(path.join(dbDir, "seed.sql"), "utf8");
  const databaseUrl = process.env.DATABASE_URL?.trim();

  if (databaseUrl) {
    console.log("Connecting to PostgreSQL via DATABASE_URL...");
    const requiresSsl =
      databaseUrl.includes("sslmode=require") ||
      databaseUrl.includes("neon.tech");
    const client = new Client({
      connectionString: databaseUrl,
      ssl: requiresSsl ? { rejectUnauthorized: false } : undefined,
    });
    await client.connect();
    try {
      await client.query(schemaSql);
      await client.query(seedSql);
      const countRes = await client.query<{
        jurisdictions: string;
        officials: string;
        elections: string;
        bills: string;
      }>(
        `SELECT
           (SELECT COUNT(*) FROM jurisdictions) AS jurisdictions,
           (SELECT COUNT(*) FROM officials) AS officials,
           (SELECT COUNT(*) FROM elections) AS elections,
           (SELECT COUNT(*) FROM bills_and_votes) AS bills`
      );
      console.log("PostgreSQL schema and seed applied successfully:", countRes.rows[0]);
    } finally {
      await client.end();
    }
    return;
  }

  console.log(
    "DATABASE_URL is not set. Verifying schema.sql and seed.sql with embedded PostgreSQL (PGlite)..."
  );
  const db = new PGlite();
  await db.exec(schemaSql);
  await db.exec(seedSql);
  const res = await db.query<{
    jurisdictions: string;
    officials: string;
    elections: string;
    bills: string;
  }>(
    `SELECT
       (SELECT COUNT(*) FROM jurisdictions) AS jurisdictions,
       (SELECT COUNT(*) FROM officials) AS officials,
       (SELECT COUNT(*) FROM elections) AS elections,
       (SELECT COUNT(*) FROM bills_and_votes) AS bills`
  );
  console.log("Embedded PostgreSQL dry-run verification succeeded:", res.rows[0]);
  console.log(
    "Note: When DATABASE_URL is unset, the app automatically loads schema.sql and seed.sql into embedded PostgreSQL on startup."
  );
}

main().catch((err) => {
  console.error("Database setup failed:", err);
  process.exit(1);
});
