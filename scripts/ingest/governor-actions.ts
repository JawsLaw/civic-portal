import type { Client } from "pg";
import { US_STATES } from "./state-fips";

const OPENSTATES_JURISDICTIONS_URL =
  "https://v3.openstates.org/jurisdictions?classification=state&include=legislative_sessions&per_page=52";
const OPENSTATES_GRAPHQL_URL = "https://openstates.org/graphql";

export type GovernorActionType =
  | "signed"
  | "vetoed"
  | "line_item_veto"
  | "became_law";

interface OpenStatesSession {
  identifier: string;
  name?: string;
  classification?: string;
  start_date?: string;
  end_date?: string;
}

interface OpenStatesJurisdiction {
  id: string;
  name: string;
  legislative_sessions?: OpenStatesSession[];
}

interface GqlBillAction {
  date?: string;
  description?: string;
  classification?: string[];
}

interface GqlBillNode {
  identifier: string;
  title: string;
  openstatesUrl?: string;
  sources?: Array<{ url?: string }>;
  actions?: GqlBillAction[];
}

interface ExtractedGovernorAction {
  billNumber: string;
  title: string;
  session: string;
  actionType: GovernorActionType;
  actionDate: string;
  actionDescription: string | null;
  sourceUrl: string | null;
}

const STATE_ABBR_BY_NAME = new Map(
  US_STATES.map((s) => [s.name.toLowerCase(), s.abbr])
);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalizeDate(raw: string | undefined): string | null {
  if (!raw) return null;
  const m = raw.match(/^(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : null;
}

function pickCandidateSessions(sessions: OpenStatesSession[]): string[] {
  const scored = sessions
    .filter((s) => {
      const start = s.start_date ?? "";
      const text = `${s.identifier} ${s.name ?? ""} ${start} ${s.end_date ?? ""}`;
      // Exclude future 2027 pre-file sessions (started Dec 2026+)
      if (start && start >= "2026-11-25") return false;
      if (/\b2027\b/.test(s.identifier) && (!start || start >= "2026-11-01")) {
        return false;
      }
      return /\b(2025|2026)\b/.test(text) || /^89|^104|^194|^2025|^2026/.test(s.identifier);
    })
    .map((s) => {
      const start = s.start_date ?? "";
      const isPrimary =
        s.classification === "primary" ||
        !/special|extra|veto|budget/i.test(`${s.name ?? ""} ${s.identifier}`);
      const is2026 = start.startsWith("2026") || /2026/.test(s.identifier);
      const score =
        (isPrimary ? 100 : 0) +
        (is2026 ? 30 : 10) +
        (start ? Number(start.slice(0, 4)) : 0);
      return { id: s.identifier, start, score };
    })
    .sort((a, b) => b.score - a.score || b.start.localeCompare(a.start));

  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of scored) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      out.push(item.id);
      if (out.length >= 2) break;
    }
  }
  return out;
}

function classifyBillAction(
  actions: GqlBillAction[]
): {
  actionType: GovernorActionType;
  actionDate: string;
  actionDescription: string | null;
} | null {
  let bestVeto: {
    actionType: "vetoed" | "line_item_veto";
    actionDate: string;
    actionDescription: string | null;
  } | null = null;
  let bestSigned: {
    actionType: "signed" | "became_law";
    actionDate: string;
    actionDescription: string | null;
  } | null = null;

  for (const act of actions) {
    const cls = act.classification ?? [];
    const date = normalizeDate(act.date);
    if (!date) continue;

    if (cls.includes("executive-veto-line-item")) {
      if (!bestVeto || date >= bestVeto.actionDate) {
        bestVeto = {
          actionType: "line_item_veto",
          actionDate: date,
          actionDescription: act.description?.trim() || null,
        };
      }
    } else if (cls.includes("executive-veto")) {
      if (!bestVeto || date >= bestVeto.actionDate) {
        bestVeto = {
          actionType: "vetoed",
          actionDate: date,
          actionDescription: act.description?.trim() || null,
        };
      }
    } else if (cls.includes("executive-signature")) {
      if (
        !bestSigned ||
        bestSigned.actionType !== "signed" ||
        date >= bestSigned.actionDate
      ) {
        bestSigned = {
          actionType: "signed",
          actionDate: date,
          actionDescription: act.description?.trim() || null,
        };
      }
    } else if (cls.includes("became-law")) {
      if (!bestSigned) {
        bestSigned = {
          actionType: "became_law",
          actionDate: date,
          actionDescription: act.description?.trim() || null,
        };
      }
    }
  }

  // If a bill has a veto action (even if later overridden or line-item vetoed),
  // surface the veto clearly; otherwise surface signed/became-law.
  return bestVeto ?? bestSigned;
}

async function fetchSessionBillsPage(
  apiKey: string,
  stateName: string,
  session: string,
  afterCursor: string | null
): Promise<{
  nodes: GqlBillNode[];
  hasNextPage: boolean;
  endCursor: string | null;
}> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(OPENSTATES_GRAPHQL_URL, {
      method: "POST",
      headers: {
        "X-API-KEY": apiKey,
        "Content-Type": "application/json",
        "User-Agent": "civic-portal-prealpha-ingest/0.1",
      },
      body: JSON.stringify({
        query: `query($j: String!, $s: String!, $after: String) {
          bills(first: 100, jurisdiction: $j, session: $s, classification: "bill", after: $after) {
            pageInfo { hasNextPage endCursor }
            edges {
              node {
                identifier
                title
                openstatesUrl
                sources { url }
                actions { date description classification }
              }
            }
          }
        }`,
        variables: { j: stateName, s: session, after: afterCursor },
      }),
    });

    if (res.status === 429) {
      const waitMs = 3000 * (attempt + 1);
      console.warn(`  Rate limited on ${stateName} (${session}); waiting ${waitMs}ms...`);
      await sleep(waitMs);
      continue;
    }

    if (!res.ok) {
      console.warn(`  OpenStates GraphQL HTTP ${res.status} for ${stateName} (${session})`);
      return { nodes: [], hasNextPage: false, endCursor: null };
    }

    const json = (await res.json()) as {
      data?: {
        bills?: {
          pageInfo?: { hasNextPage?: boolean; endCursor?: string | null };
          edges?: Array<{ node: GqlBillNode }>;
        };
      };
      errors?: Array<{ message: string }>;
    };

    if (json.errors?.length) {
      console.warn(`  GraphQL error for ${stateName} (${session}): ${json.errors[0].message}`);
      return { nodes: [], hasNextPage: false, endCursor: null };
    }

    const bills = json.data?.bills;
    return {
      nodes: (bills?.edges ?? []).map((e) => e.node),
      hasNextPage: Boolean(bills?.pageInfo?.hasNextPage),
      endCursor: bills?.pageInfo?.endCursor ?? null,
    };
  }
  return { nodes: [], hasNextPage: false, endCursor: null };
}

export async function ingestGovernorBillActions(
  client: Client,
  apiKey: string,
  allowedStates: Set<string> | null = null
): Promise<{ statesWithActions: number; totalActions: number; vetoCount: number }> {
  const todayIso = new Date().toISOString().slice(0, 10);

  // 1. Load all sitting governors from Neon
  const govRes = await client.query<{
    id: number;
    jurisdiction_id: number;
    full_name: string;
    state_code: string;
    term_start: Date | string | null;
  }>(
    `SELECT o.id, o.jurisdiction_id, o.full_name, TRIM(j.state_code) AS state_code, o.term_start
     FROM officials o
     JOIN jurisdictions j ON j.id = o.jurisdiction_id
     WHERE j.category = 'governor'
       AND o.role_title NOT ILIKE '%-elect%'
       AND (o.term_start IS NULL OR o.term_start <= $1::date)
     ORDER BY j.state_code`,
    [todayIso]
  );

  const govByState = new Map<
    string,
    { id: number; jurisdictionId: number; fullName: string; termStart: string | null }
  >();
  for (const row of govRes.rows) {
    const ts =
      row.term_start instanceof Date
        ? row.term_start.toISOString().slice(0, 10)
        : row.term_start
          ? String(row.term_start).slice(0, 10)
          : null;
    govByState.set(row.state_code, {
      id: Number(row.id),
      jurisdictionId: Number(row.jurisdiction_id),
      fullName: row.full_name,
      termStart: ts,
    });
  }

  // 2. Fetch state legislative session metadata across all pages (max 50/page)
  console.log("Fetching 50-state legislative session metadata from OpenStates...");
  const allJurisdictions: OpenStatesJurisdiction[] = [];
  for (let page = 1; page <= 2; page++) {
    const jRes = await fetch(
      `https://v3.openstates.org/jurisdictions?classification=state&include=legislative_sessions&per_page=50&page=${page}`,
      {
        headers: { "X-API-KEY": apiKey, "User-Agent": "civic-portal-prealpha-ingest/0.1" },
      }
    );
    if (!jRes.ok) {
      if (page === 1) {
        throw new Error(`OpenStates jurisdictions fetch failed: HTTP ${jRes.status}`);
      }
      break;
    }
    const jJson = (await jRes.json()) as {
      results?: OpenStatesJurisdiction[];
      pagination?: { max_page?: number };
    };
    allJurisdictions.push(...(jJson.results ?? []));
    if (page >= (jJson.pagination?.max_page ?? 1)) break;
  }

  const jurisdictions = allJurisdictions.filter((j) => {
    const abbr = STATE_ABBR_BY_NAME.get(j.name.toLowerCase());
    if (!abbr) return false;
    return !allowedStates || allowedStates.has(abbr);
  });

  let statesWithActions = 0;
  let totalActions = 0;
  let vetoCount = 0;

  for (const jur of jurisdictions) {
    const stateCode = STATE_ABBR_BY_NAME.get(jur.name.toLowerCase());
    if (!stateCode) continue;
    const gov = govByState.get(stateCode);
    if (!gov) continue;

    const candidateSessions = pickCandidateSessions(jur.legislative_sessions ?? []);
    if (candidateSessions.length === 0) {
      console.log(`  ${stateCode} (${gov.fullName}): no 2025-2026 sessions found`);
      continue;
    }

    const collected = new Map<string, ExtractedGovernorAction>();

    for (const session of candidateSessions) {
      let cursor: string | null = null;
      // Up to 2 pages (200 bills) per session if first page had few governor actions
      for (let page = 0; page < 2; page++) {
        await sleep(650);
        const { nodes, hasNextPage, endCursor } = await fetchSessionBillsPage(
          apiKey,
          jur.name,
          session,
          cursor
        );

        for (const node of nodes) {
          const classified = classifyBillAction(node.actions ?? []);
          if (!classified) continue;
          // Strict attribution guard: never attribute actions before the governor took office
          if (gov.termStart && classified.actionDate < gov.termStart) continue;

          const dedupeKey = `${session}|${node.identifier}|${classified.actionType}`;
          if (!collected.has(dedupeKey)) {
            const officialSource =
              node.sources?.find((s) => s.url && /^https?:\/\//i.test(s.url))?.url ??
              node.openstatesUrl ??
              null;
            collected.set(dedupeKey, {
              billNumber: node.identifier.trim(),
              title: (node.title || node.identifier).trim().slice(0, 320),
              session,
              actionType: classified.actionType,
              actionDate: classified.actionDate,
              actionDescription: classified.actionDescription?.slice(0, 240) ?? null,
              sourceUrl: officialSource,
            });
          }
        }

        cursor = endCursor;
        if (!hasNextPage || collected.size >= 25) break;
      }

      if (collected.size >= 15) break;
    }

    // Prioritize keeping all vetoes + most recent signed/became_law up to 25 total
    const allItems = Array.from(collected.values()).sort((a, b) =>
      b.actionDate.localeCompare(a.actionDate)
    );
    const vetoes = allItems.filter(
      (i) => i.actionType === "vetoed" || i.actionType === "line_item_veto"
    );
    const signed = allItems.filter(
      (i) => i.actionType === "signed" || i.actionType === "became_law"
    );
    const selected = [
      ...vetoes.slice(0, 12),
      ...signed.slice(0, Math.max(13, 25 - Math.min(12, vetoes.length))),
    ]
      .sort((a, b) => b.actionDate.localeCompare(a.actionDate))
      .slice(0, 25);

    if (selected.length === 0) {
      console.log(`  ${stateCode} (${gov.fullName}): 0 attributed actions in ${candidateSessions.join(",")}`);
      continue;
    }

    // Replace existing synced actions for this governor cleanly
    await client.query(
      `DELETE FROM governor_bill_actions WHERE official_id = $1`,
      [gov.id]
    );

    const values: unknown[] = [];
    const tuples: string[] = [];
    selected.forEach((item, idx) => {
      const b = idx * 9;
      tuples.push(
        `($${b + 1}, $${b + 2}, $${b + 3}, $${b + 4}, $${b + 5}, $${b + 6}, $${b + 7}, $${b + 8}, $${b + 9}, NOW())`
      );
      values.push(
        gov.jurisdictionId,
        gov.id,
        item.billNumber,
        item.title,
        item.session,
        item.actionType,
        item.actionDate,
        item.actionDescription,
        item.sourceUrl
      );
    });

    await client.query(
      `INSERT INTO governor_bill_actions (
         jurisdiction_id, official_id, bill_number, title, session,
         action_type, action_date, action_description, source_url, last_synced_at
       ) VALUES ${tuples.join(", ")}
       ON CONFLICT (official_id, session, bill_number, action_type) DO UPDATE
       SET title = EXCLUDED.title,
           action_date = EXCLUDED.action_date,
           action_description = EXCLUDED.action_description,
           source_url = EXCLUDED.source_url,
           last_synced_at = NOW()
       WHERE (governor_bill_actions.title, governor_bill_actions.action_date, governor_bill_actions.action_description, governor_bill_actions.source_url)
             IS DISTINCT FROM
             (EXCLUDED.title, EXCLUDED.action_date, EXCLUDED.action_description, EXCLUDED.source_url)`,
      values
    );

    const stateVetoes = selected.filter(
      (i) => i.actionType === "vetoed" || i.actionType === "line_item_veto"
    ).length;
    statesWithActions++;
    totalActions += selected.length;
    vetoCount += stateVetoes;
    console.log(
      `  ✓ ${stateCode} (${gov.fullName}): ${selected.length} bills (${selected.length - stateVetoes} signed, ${stateVetoes} vetoed)`
    );
  }

  console.log(
    `\n✓ Governor bill actions synced: ${totalActions} actions (${vetoCount} vetoes) across ${statesWithActions} states.`
  );
  return { statesWithActions, totalActions, vetoCount };
}
