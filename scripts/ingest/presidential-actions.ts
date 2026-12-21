import type { Client } from "pg";

const SENATE_VETOES_URL = "https://www.senate.gov/legislative/vetoes/TrumpDJ2.htm";
const CONGRESS_NUMBER = 119;
const SESSION_LABEL = `${CONGRESS_NUMBER}th Congress`;

interface PresidentialBillActionInput {
  billNumber: string;
  title: string;
  session: string;
  actionType: "signed" | "vetoed";
  actionDate: string;
  actionDescription: string | null;
  sourceUrl: string | null;
}

const MONTH_MAP: Record<string, string> = {
  jan: "01",
  january: "01",
  feb: "02",
  february: "02",
  mar: "03",
  march: "03",
  apr: "04",
  april: "04",
  may: "05",
  jun: "06",
  june: "06",
  jul: "07",
  july: "07",
  aug: "08",
  august: "08",
  sep: "09",
  sept: "09",
  september: "09",
  oct: "10",
  october: "10",
  nov: "11",
  november: "11",
  dec: "12",
  december: "12",
};

function decodeHtml(raw: string): string {
  return raw
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/<p\s*\/?>\s*<\/p>/gi, " ")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function parseMonthDayYear(raw: string, fallbackYear?: string | null): string | null {
  const clean = decodeHtml(raw).replace(/\./g, "");
  const full = clean.match(/^([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})$/);
  if (full) {
    const mm = MONTH_MAP[full[1].toLowerCase()];
    if (!mm) return null;
    return `${full[3]}-${mm}-${full[2].padStart(2, "0")}`;
  }
  const short = clean.match(/^([A-Za-z]+)\s+(\d{1,2})$/);
  if (short && fallbackYear) {
    const mm = MONTH_MAP[short[1].toLowerCase()];
    if (!mm) return null;
    return `${fallbackYear}-${mm}-${short[2].padStart(2, "0")}`;
  }
  return null;
}

function normalizeBillNumber(raw: string): string {
  const clean = decodeHtml(raw);
  // Normalize "H.R.185" -> "H.R. 185", "S.123" -> "S. 123", "H.J.Res.12" -> "H.J.Res. 12"
  return clean
    .replace(/^(H\.R\.|S\.|H\.J\.Res\.|S\.J\.Res\.)\s*(\d+)/i, "$1 $2")
    .replace(/\s+/g, " ")
    .trim();
}

function formatCongressBillNumber(type: string, num: string): string {
  const t = type.toUpperCase();
  if (t === "HR") return `H.R. ${num}`;
  if (t === "S") return `S. ${num}`;
  if (t === "HJRES") return `H.J.Res. ${num}`;
  if (t === "SJRES") return `S.J.Res. ${num}`;
  return `${t} ${num}`;
}

function congressBillUrl(congress: number, type: string, num: string): string {
  const t = type.toLowerCase();
  const slugMap: Record<string, string> = {
    hr: "house-bill",
    s: "senate-bill",
    hjres: "house-joint-resolution",
    sjres: "senate-joint-resolution",
  };
  const slug = slugMap[t] ?? "house-bill";
  return `https://www.congress.gov/bill/${congress}th-congress/${slug}/${num}`;
}

async function fetchPresidentialVetoes(): Promise<PresidentialBillActionInput[]> {
  console.log(`Fetching official Presidential Vetoes from ${SENATE_VETOES_URL}...`);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 150000);
  try {
    const res = await fetch(SENATE_VETOES_URL, {
      headers: {
        "User-Agent": "CivicLookupPortal/0.1 (nonpartisan civic lookup)",
        Accept: "text/html",
      },
      signal: controller.signal,
    });
    if (!res.ok) {
      console.warn(`Senate.gov vetoes HTTP ${res.status}`);
      return [];
    }
    const html = await res.text();
    const results: PresidentialBillActionInput[] = [];
    let currentSessionYear: string | null = null;

    const rowMatches = html.matchAll(/<tr\b([^>]*)>([\s\S]*?)<\/tr>/gi);
    for (const rowMatch of rowMatches) {
      const attrs = rowMatch[1] ?? "";
      const rowHtml = rowMatch[2] ?? "";

      const sessionHeader = decodeHtml(rowHtml).match(/Congress,.*\b(20\d{2})\b/i);
      if (sessionHeader) {
        currentSessionYear = sessionHeader[1];
        continue;
      }

      if (!/valign="top"/i.test(attrs) || /horiz_table_line\.gif/i.test(rowHtml)) {
        continue;
      }

      const cells = [...rowHtml.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(
        (m) => m[1]
      );
      // Senate.gov table uses spacer <td> cells between each of the 5 data columns -> 9 cells total
      const dataCells = cells.filter(
        (c) => !/^(&nbsp;|\s)*$/.test(c.trim())
      );
      if (dataCells.length < 4) continue;

      const billCell = dataCells[0];
      const subjectCell = dataCells[1];
      const dateCell = dataCells[2];
      // dataCells[3] is Presidential Message (H.Doc / S.Doc), dataCells[4] is Status
      const statusCell = dataCells[4] ?? "";

      const billNumber = normalizeBillNumber(billCell);
      const title = decodeHtml(subjectCell);
      const actionDate = parseMonthDayYear(dateCell, currentSessionYear);
      if (!billNumber || !title || !actionDate) continue;

      const hrefMatch = billCell.match(/href="([^"]+)"/i);
      let sourceUrl: string | null = hrefMatch ? hrefMatch[1].trim() : null;
      if (sourceUrl && sourceUrl.startsWith("http://www.congress.gov")) {
        sourceUrl = sourceUrl.replace("http://", "https://");
      }

      // Deduplicate trailing repeated phrase like "... (98-1). Veto overridden"
      let description = decodeHtml(statusCell)
        .replace(/\s+Veto overridden\s*$/i, "")
        .replace(/\s+Veto sustained\s*$/i, "")
        .trim();
      if (!description) {
        description = "Vetoed by the President.";
      }

      results.push({
        billNumber,
        title: title.length > 260 ? `${title.slice(0, 257)}...` : title,
        session: SESSION_LABEL,
        actionType: "vetoed",
        actionDate,
        actionDescription:
          description.length > 400 ? `${description.slice(0, 397)}...` : description,
        sourceUrl,
      });
    }

    console.log(`Parsed ${results.length} official Presidential Vetoes from Senate.gov.`);
    return results;
  } catch (err) {
    console.warn("Failed to fetch Senate.gov presidential vetoes:", err);
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchPresidentialSignedLaws(): Promise<PresidentialBillActionInput[]> {
  const apiKey = process.env.CONGRESS_API_KEY?.trim() || "DEMO_KEY";
  const url = `https://api.congress.gov/v3/law/${CONGRESS_NUMBER}?format=json&limit=25&api_key=${encodeURIComponent(
    apiKey
  )}`;
  console.log(`Fetching recent ${CONGRESS_NUMBER}th Congress Public Laws from Congress.gov API...`);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 150000);
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": "CivicLookupPortal/0.1 (nonpartisan civic lookup)",
        Accept: "application/json",
      },
      signal: controller.signal,
    });
    if (!res.ok) {
      console.warn(`Congress.gov laws API HTTP ${res.status}`);
      return [];
    }
    const json = (await res.json()) as {
      bills?: Array<{
        type?: string;
        number?: string;
        title?: string;
        latestAction?: { actionDate?: string; text?: string };
      }>;
    };

    const items: PresidentialBillActionInput[] = [];
    for (const b of json.bills ?? []) {
      const type = (b.type ?? "").toUpperCase();
      if (!["HR", "S", "HJRES", "SJRES"].includes(type)) continue;
      const num = (b.number ?? "").trim();
      const title = (b.title ?? "").trim();
      const actionText = (b.latestAction?.text ?? "").trim();
      const actionDate = (b.latestAction?.actionDate ?? "").slice(0, 10);
      if (!num || !title || !/^\d{4}-\d{2}-\d{2}$/.test(actionDate)) continue;
      // Skip laws enacted over presidential veto here (they are already recorded as vetoes)
      if (/over\s+presidential\s+veto/i.test(actionText)) continue;

      items.push({
        billNumber: formatCongressBillNumber(type, num),
        title: title.length > 260 ? `${title.slice(0, 257)}...` : title,
        session: SESSION_LABEL,
        actionType: "signed",
        actionDate,
        actionDescription: actionText
          ? actionText.length > 400
            ? `${actionText.slice(0, 397)}...`
            : actionText
          : "Signed by the President and enacted into Public Law.",
        sourceUrl: congressBillUrl(CONGRESS_NUMBER, type, num),
      });
    }

    items.sort((a, b) => b.actionDate.localeCompare(a.actionDate));
    const top = items.slice(0, 20);
    console.log(`Parsed ${top.length} recent Public Laws from Congress.gov.`);
    return top;
  } catch (err) {
    console.warn("Failed to fetch Congress.gov public laws:", err);
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

export async function ingestPresidentialBillActions(client: Client): Promise<void> {
  const presRes = await client.query<{
    id: number;
    jurisdiction_id: number;
    full_name: string;
  }>(
    `SELECT o.id, o.jurisdiction_id, o.full_name
     FROM officials o
     JOIN jurisdictions j ON j.id = o.jurisdiction_id
     WHERE j.category = 'us_president'
     ORDER BY o.term_start DESC NULLS LAST, o.id DESC
     LIMIT 1`
  );

  if (presRes.rows.length === 0) {
    console.warn("No us_president official found in database; skipping presidential bill actions.");
    return;
  }

  const president = presRes.rows[0];
  console.log(
    `Target President: ${president.full_name} (official_id=${president.id}, jurisdiction_id=${president.jurisdiction_id})`
  );

  const [vetoes, signedLaws] = await Promise.all([
    fetchPresidentialVetoes(),
    fetchPresidentialSignedLaws(),
  ]);

  const allActions = [...vetoes, ...signedLaws];
  if (allActions.length === 0) {
    console.warn("No presidential bill actions fetched; leaving existing records untouched.");
    return;
  }

  let upserted = 0;
  for (const item of allActions) {
    await client.query(
      `INSERT INTO governor_bill_actions (
         jurisdiction_id, official_id, bill_number, title, session,
         action_type, action_date, action_description, source_url, last_synced_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())
       ON CONFLICT (official_id, session, bill_number, action_type)
       DO UPDATE SET
         title = EXCLUDED.title,
         action_date = EXCLUDED.action_date,
         action_description = EXCLUDED.action_description,
         source_url = EXCLUDED.source_url,
         last_synced_at = NOW()
       WHERE (governor_bill_actions.title, governor_bill_actions.action_date, governor_bill_actions.action_description, governor_bill_actions.source_url)
             IS DISTINCT FROM
             (EXCLUDED.title, EXCLUDED.action_date, EXCLUDED.action_description, EXCLUDED.source_url)`,
      [
        president.jurisdiction_id,
        president.id,
        item.billNumber,
        item.title,
        item.session,
        item.actionType,
        item.actionDate,
        item.actionDescription,
        item.sourceUrl,
      ]
    );
    upserted++;
  }

  console.log(
    `Upserted ${upserted} presidential bill actions (${vetoes.length} vetoes, ${signedLaws.length} signed laws).`
  );
}
