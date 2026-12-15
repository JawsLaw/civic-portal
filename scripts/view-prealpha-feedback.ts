import fs from "node:fs";
import path from "node:path";
import { Client } from "pg";
import { getDirectDatabaseUrl, loadLocalEnvFiles } from "./ingest/load-env";

interface StoredAttachment {
  mimeType: string;
  dataUrl: string;
}

async function main() {
  loadLocalEnvFiles();
  const databaseUrl = getDirectDatabaseUrl();
  if (!databaseUrl) {
    console.log("DATABASE_URL is not set. Configure .env.local to inspect Neon feedback.");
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
         WHERE table_schema = 'public' AND table_name = 'prealpha_feedback'
       ) AS exists`
    );
    if (!exists.rows[0]?.exists) {
      console.log("No prealpha_feedback table exists yet (zero submissions received).");
      return;
    }

    const res = await client.query<{
      id: number;
      category: string;
      message: string;
      page_path: string;
      attachments_json: string | null;
      created_at: Date;
    }>(
      `SELECT id, category, message, page_path, attachments_json, created_at
       FROM prealpha_feedback
       ORDER BY id DESC
       LIMIT $1`,
      [limit]
    );

    if (res.rows.length === 0) {
      console.log("No pre-alpha feedback submissions yet.");
      return;
    }

    const exportDir = path.join(process.cwd(), "feedback-exports");
    console.log(`Showing latest ${res.rows.length} anonymized pre-alpha feedback submissions:\n`);

    for (const row of res.rows) {
      console.log(
        `#${row.id} [${row.created_at.toISOString()}] (${row.category}) | page: ${row.page_path}`
      );
      console.log(`   Message: ${row.message}`);

      if (row.attachments_json) {
        try {
          const parsed = JSON.parse(row.attachments_json) as StoredAttachment[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            fs.mkdirSync(exportDir, { recursive: true });
            parsed.forEach((att, idx) => {
              const ext =
                att.mimeType === "image/png"
                  ? "png"
                  : att.mimeType === "image/webp"
                    ? "webp"
                    : "jpg";
              const base64 = att.dataUrl.split(",")[1];
              if (!base64) return;
              const outFile = path.join(
                exportDir,
                `feedback-${row.id}-img-${idx + 1}.${ext}`
              );
              fs.writeFileSync(outFile, Buffer.from(base64, "base64"));
              console.log(`   Image ${idx + 1}: ${outFile}`);
            });
          }
        } catch {
          console.log("   Images:  (unable to parse attachment)");
        }
      }
      console.log("");
    }
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("Failed to read pre-alpha feedback:", err);
  process.exit(1);
});
