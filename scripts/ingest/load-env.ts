import fs from "node:fs";
import path from "node:path";

/**
 * Loads `.env.local` (and `.env` if present) into `process.env` using Node's native loader
 * without printing or exposing any secret values.
 */
export function loadLocalEnvFiles(): void {
  const candidates = [".env.local", ".env"];
  for (const filename of candidates) {
    const fullPath = path.join(process.cwd(), filename);
    if (fs.existsSync(fullPath)) {
      if (typeof process.loadEnvFile === "function") {
        process.loadEnvFile(fullPath);
      } else {
        const content = fs.readFileSync(fullPath, "utf8");
        for (const line of content.split(/\r?\n/)) {
          const trimmed = line.trim();
          if (!trimmed || trimmed.startsWith("#")) continue;
          const eqIdx = trimmed.indexOf("=");
          if (eqIdx === -1) continue;
          const key = trimmed.slice(0, eqIdx).trim();
          let val = trimmed.slice(eqIdx + 1).trim();
          if (
            (val.startsWith('"') && val.endsWith('"')) ||
            (val.startsWith("'") && val.endsWith("'"))
          ) {
            val = val.slice(1, -1);
          }
          if (!(key in process.env)) {
            process.env[key] = val;
          }
        }
      }
    }
  }
}

/**
 * Returns the direct/unpooled URL for migrations and bulk ingestion when available,
 * falling back to DATABASE_URL. Pass `--staging` (or set USE_STAGING_DB=1) to target
 * DATABASE_URL_STAGING safely without modifying production.
 */
export function getDirectDatabaseUrl(): string | null {
  const useStaging =
    process.argv.includes("--staging") || process.env.USE_STAGING_DB === "1";
  const raw = useStaging
    ? process.env.DATABASE_URL_STAGING?.trim() || null
    : process.env.DATABASE_URL_UNPOOLED?.trim() ||
      process.env.DATABASE_URL?.trim() ||
      null;
  if (!raw) return null;
  if (raw.includes("sslmode=require") && !raw.includes("uselibpqcompat=")) {
    return raw.replace(/sslmode=require\b/g, "sslmode=verify-full");
  }
  return raw;
}
