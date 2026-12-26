import type { Client } from "pg";

interface ParsedBillSlug {
  congress: number;
  apiType: "hr" | "s" | "hjres" | "sjres" | "hconres" | "sconres" | "hres" | "sres";
  number: string;
}

const CONGRESS_NUMBER = 119;

function parseBillNumber(raw: string): ParsedBillSlug | null {
  const clean = raw.trim().replace(/\s+/g, " ");
  const m = clean.match(
    /^(H\.?\s*R\.?|S\.?|H\.?\s*J\.?\s*RES\.?|S\.?\s*J\.?\s*RES\.?|H\.?\s*CON\.?\s*RES\.?|S\.?\s*CON\.?\s*RES\.?|H\.?\s*RES\.?|S\.?\s*RES\.?)\s*(\d+)$/i
  );
  if (!m) return null;
  const compact = m[1].toLowerCase().replace(/[^a-z]/g, "");
  const typeMap: Record<string, ParsedBillSlug["apiType"]> = {
    hr: "hr",
    s: "s",
    hjres: "hjres",
    sjres: "sjres",
    hconres: "hconres",
    sconres: "sconres",
    hres: "hres",
    sres: "sres",
  };
  const apiType = typeMap[compact];
  if (!apiType) return null;
  return { congress: CONGRESS_NUMBER, apiType, number: m[2] };
}

function stripHtml(raw: string): string {
  return raw
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

/**
 * Incrementally enriches `bills_and_votes` rows (WHERE `crs_synced_at IS NULL`)
 * with official Library of Congress policy area, legislative subjects, and CRS summary.
 * Respects `DEMO_KEY` rate limits (~30 req/hr => default 14 bills = 28 requests/run).
 */
export async function enrichBillMetadata(
  client: Client,
  explicitLimit?: number
): Promise<{ enriched: number; remaining: number; rateLimited: boolean }> {
  const apiKey = process.env.CONGRESS_API_KEY?.trim() || "DEMO_KEY";
  const isDemo = apiKey === "DEMO_KEY";
  const batchLimit = explicitLimit ?? (isDemo ? 14 : 250);

  const countRes = await client.query<{ cnt: number }>(
    `SELECT COUNT(DISTINCT LOWER(REGEXP_REPLACE(bill_number, '[^a-zA-Z0-9]+', '', 'g')))::int AS cnt
     FROM bills_and_votes
     WHERE crs_synced_at IS NULL`
  );
  const totalUnenriched = countRes.rows[0]?.cnt ?? 0;

  const billRes = await client.query<{
    bill_key: string;
    bill_number: string;
    latest_date: string;
  }>(
    `SELECT
       LOWER(REGEXP_REPLACE(bill_number, '[^a-zA-Z0-9]+', '', 'g')) AS bill_key,
       MIN(bill_number) AS bill_number,
       MAX(vote_date)::text AS latest_date
     FROM bills_and_votes
     WHERE crs_synced_at IS NULL
     GROUP BY LOWER(REGEXP_REPLACE(bill_number, '[^a-zA-Z0-9]+', '', 'g'))
     ORDER BY MAX(vote_date) DESC, bill_key ASC
     LIMIT $1`,
    [batchLimit]
  );

  let enriched = 0;
  let rateLimited = false;

  for (const row of billRes.rows) {
    const parsed = parseBillNumber(row.bill_number);
    if (!parsed) {
      await client.query(
        `UPDATE bills_and_votes
         SET crs_synced_at = NOW()
         WHERE LOWER(REGEXP_REPLACE(bill_number, '[^a-zA-Z0-9]+', '', 'g')) = $1`,
        [row.bill_key]
      );
      continue;
    }

    const baseUrl = `https://api.congress.gov/v3/bill/${parsed.congress}/${parsed.apiType}/${parsed.number}`;
    const headers = {
      "User-Agent": "CivicLookupPortal/0.1 (nonpartisan civic lookup)",
      Accept: "application/json",
    };

    try {
      const [subjRes, sumRes] = await Promise.all([
        fetch(`${baseUrl}/subjects?format=json&api_key=${encodeURIComponent(apiKey)}`, { headers }),
        fetch(`${baseUrl}/summaries?format=json&api_key=${encodeURIComponent(apiKey)}`, { headers }),
      ]);

      if (subjRes.status === 429 || sumRes.status === 429) {
        console.warn(`Rate limited (HTTP 429) at ${row.bill_number}; stopping cleanly so progress is saved.`);
        rateLimited = true;
        break;
      }

      let policyArea: string | null = null;
      const subjects: string[] = [];
      if (subjRes.ok) {
        const sj = (await subjRes.json()) as {
          subjects?: {
            policyArea?: { name?: string };
            legislativeSubjects?: Array<{ name?: string }>;
          };
        };
        policyArea = sj.subjects?.policyArea?.name?.trim() || null;
        const seen = new Set<string>();
        for (const item of sj.subjects?.legislativeSubjects ?? []) {
          const name = item.name?.trim();
          if (name && !seen.has(name.toLowerCase())) {
            seen.add(name.toLowerCase());
            subjects.push(name);
          }
        }
      }

      let crsSummary: string | null = null;
      if (sumRes.ok) {
        const sm = (await sumRes.json()) as {
          summaries?: Array<{ text?: string; actionDate?: string }>;
        };
        const sorted = [...(sm.summaries ?? [])].sort((a, b) =>
          (b.actionDate ?? "").localeCompare(a.actionDate ?? "")
        );
        const latest = sorted.find((x) => x.text && x.text.trim().length > 0);
        if (latest?.text) {
          const cleaned = stripHtml(latest.text);
          crsSummary = cleaned.length > 1800 ? `${cleaned.slice(0, 1797)}...` : cleaned;
        }
      }

      await client.query(
        `UPDATE bills_and_votes
         SET policy_area = $2,
             subjects = $3::text[],
             crs_summary = $4,
             crs_synced_at = NOW()
         WHERE LOWER(REGEXP_REPLACE(bill_number, '[^a-zA-Z0-9]+', '', 'g')) = $1`,
        [row.bill_key, policyArea, subjects.length > 0 ? subjects : null, crsSummary]
      );

      enriched++;
      console.log(
        `[CRS] ${row.bill_number}: policy="${policyArea ?? "—"}" subjects=${subjects.length} summary=${crsSummary ? `${crsSummary.length}c` : "—"}`
      );
    } catch (err) {
      console.warn(`Failed enriching ${row.bill_number}:`, err);
    }

    await sleep(isDemo ? 600 : 120);
  }

  const remaining = Math.max(0, totalUnenriched - enriched);
  console.log(
    `Bill metadata enrichment complete (${isDemo ? "DEMO_KEY" : "CONGRESS_API_KEY"}): enriched=${enriched}, remaining=${remaining}${rateLimited ? " (rate-limited)" : ""}.`
  );
  return { enriched, remaining, rateLimited };
}
