import fs from "node:fs";
import path from "node:path";
import { Pool } from "pg";
import { PGlite } from "@electric-sql/pglite";

type DbMode = "postgres" | "pglite-dry-run";

interface DbGlobalState {
  pgPool?: Pool;
  pglitePromise?: Promise<PGlite>;
}

const globalForDb = globalThis as unknown as DbGlobalState;

export function getDbMode(): DbMode {
  return process.env.DATABASE_URL && process.env.DATABASE_URL.trim().length > 0
    ? "postgres"
    : "pglite-dry-run";
}

/**
 * Normalizes `sslmode=require` to `sslmode=verify-full` for Neon/Postgres URLs so `pg` v8.14+
 * uses full certificate verification without emitting the libpq deprecation warning.
 */
export function normalizePostgresUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (
    trimmed.includes("sslmode=require") &&
    !trimmed.includes("uselibpqcompat=")
  ) {
    return trimmed.replace(/sslmode=require\b/g, "sslmode=verify-full");
  }
  return trimmed;
}

function getPgPool(): Pool {
  if (!globalForDb.pgPool) {
    const connectionString = normalizePostgresUrl(process.env.DATABASE_URL!);
    globalForDb.pgPool = new Pool({
      connectionString,
      max: 10,
    });
  }
  return globalForDb.pgPool;
}

async function getPglite(): Promise<PGlite> {
  if (!globalForDb.pglitePromise) {
    globalForDb.pglitePromise = (async () => {
      // In-memory PostgreSQL instance for zero-install local dry runs.
      // Runs the exact same PostgreSQL schema.sql and seed.sql with zero user data persistence.
      const db = new PGlite();
      const dbDir = path.join(process.cwd(), "db");
      const schemaSql = fs.readFileSync(path.join(dbDir, "schema.sql"), "utf8");
      const seedSql = fs.readFileSync(path.join(dbDir, "seed.sql"), "utf8");
      await db.exec(schemaSql);
      await db.exec(seedSql);
      return db;
    })();
  }
  return globalForDb.pglitePromise;
}

export async function query<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = []
): Promise<T[]> {
  if (getDbMode() === "postgres") {
    const pool = getPgPool();
    const result = await pool.query(text, params);
    return result.rows as T[];
  }

  const pglite = await getPglite();
  const result = await pglite.query<T>(text, params);
  return result.rows;
}
