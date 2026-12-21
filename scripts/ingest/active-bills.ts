import type { Client } from "pg";
import { STATE_BY_ABBR } from "./state-fips";

interface ActiveBillInput {
  level: "federal" | "state";
  stateCode: string;
  chamber: string; // 'us_house' | 'us_senate' | 'both' | 'upper' | 'lower'
  session: string;
  billNumber: string;
  title: string;
  stage: string;
  latestAction: string | null;
  latestActionDate: string;
  sponsorName: string | null;
  sourceUrl: string | null;
}

const FINISHED_BILL_RE =
  /\b(?:became\s+public\s+law|signed\s+by\s+(?:the\s+)?(?:president|governor)|approved\s+by\s+(?:the\s+)?governor|chapter\s+\d+|effective\s+date|enacted|public\s+law\s+no\.|vetoed|failed|died\s+in|indefinitely\s+postponed|withdrawn|pocket\s+veto)\b/i;

function classifyFederalStage(
  actionText: string,
  originChamber: string
): { stage: string; targetChamber: "us_house" | "us_senate" | "both" } | null {
  if (FINISHED_BILL_RE.test(actionText)) return null;

  const lower = actionText.toLowerCase();
  if (
    lower.includes("presented to president") ||
    lower.includes("cleared for white house")
  ) {
    return { stage: "Sent to Executive", targetChamber: "both" };
  }
  if (
    lower.includes("passed house") ||
    lower.includes("received in the senate") ||
    lower.includes("message on house action")
  ) {
    return { stage: "Passed House · Awaiting Senate", targetChamber: "us_senate" };
  }
  if (
    lower.includes("passed senate") ||
    lower.includes("received in the house") ||
    lower.includes("held at the desk") ||
    lower.includes("message on senate action")
  ) {
    return { stage: "Passed Senate · Awaiting House", targetChamber: "us_house" };
  }
  if (
    lower.includes("placed on") &&
    lower.includes("calendar")
  ) {
    return {
      stage: "Floor Calendar",
      targetChamber: originChamber === "Senate" ? "us_senate" : "us_house",
    };
  }
  if (
    lower.includes("reported") ||
    lower.includes("ordered to be reported")
  ) {
    return {
      stage: "Reported from Committee",
      targetChamber: originChamber === "Senate" ? "us_senate" : "us_house",
    };
  }
  if (lower.includes("referred to") || lower.includes("committee")) {
    return {
      stage: "In Committee",
      targetChamber: originChamber === "Senate" ? "us_senate" : "us_house",
    };
  }
  return {
    stage: "Proposed / Active",
    targetChamber: originChamber === "Senate" ? "us_senate" : "us_house",
  };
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

function classifyStateStage(actionText: string, originChamber: string): string | null {
  if (FINISHED_BILL_RE.test(actionText)) return null;
  const lower = actionText.toLowerCase();
  if (lower.includes("sent to governor") || lower.includes("enrolled")) {
    return "Sent to Governor";
  }
  if (lower.includes("passed") && (lower.includes("house") || lower.includes("assembly") || lower.includes("senate"))) {
    return "Passed Chamber";
  }
  if (lower.includes("calendar") || lower.includes("second reading") || lower.includes("third reading") || lower.includes("floor")) {
    return "Floor Calendar";
  }
  if (lower.includes("reported") || lower.includes("do pass") || lower.includes("favorable")) {
    return "Reported from Committee";
  }
  if (lower.includes("referred") || lower.includes("committee") || lower.includes("hearing")) {
    return "In Committee";
  }
  return originChamber === "upper" || originChamber === "lower"
    ? "Proposed / Active"
    : "Proposed / Active";
}

async function fetchFederalActiveBills(): Promise<ActiveBillInput[]> {
  const apiKey = process.env.CONGRESS_API_KEY?.trim() || "DEMO_KEY";
  const congress = 119;
  const url = `https://api.congress.gov/v3/bill/${congress}?format=json&limit=250&sort=updateDate+desc&api_key=${encodeURIComponent(
    apiKey
  )}`;
  console.log(`Fetching active 119th Congress bills from Congress.gov API...`);
  const res = await fetch(url, {
    headers: {
      "User-Agent": "CivicLookupPortal/0.1 (nonpartisan civic lookup)",
      Accept: "application/json",
    },
  });
  if (!res.ok) {
    console.warn(`Congress.gov API HTTP ${res.status}`);
    return [];
  }
  const json = (await res.json()) as {
    bills?: Array<{
      type?: string;
      number?: string;
      title?: string;
      originChamber?: string;
      latestAction?: { actionDate?: string; text?: string };
    }>;
  };

  const houseBills: ActiveBillInput[] = [];
  const senateBills: ActiveBillInput[] = [];

  for (const b of json.bills ?? []) {
    const type = (b.type ?? "").toUpperCase();
    // Keep actual substantive bills and joint resolutions (skip ceremonial simple/concurrent resolutions)
    if (!["HR", "S", "HJRES", "SJRES"].includes(type)) continue;
    const num = (b.number ?? "").trim();
    const title = (b.title ?? "").trim();
    const actionText = (b.latestAction?.text ?? "").trim();
    const actionDate = (b.latestAction?.actionDate ?? "").slice(0, 10);
    if (!num || !title || !/^\d{4}-\d{2}-\d{2}$/.test(actionDate)) continue;

    const classified = classifyFederalStage(actionText, b.originChamber ?? "House");
    if (!classified) continue;

    const item: ActiveBillInput = {
      level: "federal",
      stateCode: "US",
      chamber: classified.targetChamber,
      session: String(congress),
      billNumber: formatCongressBillNumber(type, num),
      title: title.length > 260 ? `${title.slice(0, 257)}...` : title,
      stage: classified.stage,
      latestAction: actionText.length > 260 ? `${actionText.slice(0, 257)}...` : actionText,
      latestActionDate: actionDate,
      sponsorName: null,
      sourceUrl: congressBillUrl(congress, type, num),
    };

    if (classified.targetChamber === "us_house") {
      houseBills.push(item);
    } else if (classified.targetChamber === "us_senate") {
      senateBills.push(item);
    } else {
      houseBills.push(item);
    }
  }

  // Prioritize advancing/floor bills first, then newest date; keep top 25 per chamber
  const priority = (stage: string) =>
    stage.startsWith("Passed") || stage === "Floor Calendar" || stage === "Sent to Executive"
      ? 0
      : stage === "Reported from Committee"
        ? 1
        : 2;

  const sortBills = (arr: ActiveBillInput[]) =>
    arr
      .sort(
        (a, b) =>
          priority(a.stage) - priority(b.stage) ||
          b.latestActionDate.localeCompare(a.latestActionDate)
      )
      .slice(0, 25);

  const combined = [...sortBills(houseBills), ...sortBills(senateBills)];
  console.log(`✓ Fetched ${combined.length} active federal bills from Congress.gov.`);
  return combined;
}

async function fetchStateActiveBills(
  openStatesKey: string,
  stateFilter?: Set<string>
): Promise<ActiveBillInput[]> {
  const states = Array.from(STATE_BY_ABBR.keys())
    .filter((st) => st !== "DC")
    .filter((st) => !stateFilter || stateFilter.has(st))
    .sort();

  console.log(`Fetching active state bills from Open States API for ${states.length} states...`);
  const allBills: ActiveBillInput[] = [];

  for (const stateCode of states) {
    const url = `https://v3.openstates.org/bills?jurisdiction=${stateCode.toLowerCase()}&sort=updated_desc&per_page=20&include=sponsorships`;
    let res: Response | null = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      res = await fetch(url, {
        headers: { "X-API-KEY": openStatesKey, Accept: "application/json" },
      });
      if (res.status !== 429) break;
      await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
    }
    if (!res || !res.ok) {
      console.warn(`Open States bills ${stateCode}: HTTP ${res?.status ?? "err"}`);
      continue;
    }

    const json = (await res.json()) as {
      results?: Array<{
        identifier?: string;
        title?: string;
        session?: string;
        classification?: string[];
        from_organization?: { classification?: string };
        latest_action_description?: string;
        latest_action_date?: string;
        openstates_url?: string;
        sponsorships?: Array<{ name?: string; primary?: boolean }>;
      }>;
    };

    const stateItems: ActiveBillInput[] = [];
    for (const b of json.results ?? []) {
      const cls = (b.classification ?? []).map((c) => c.toLowerCase());
      if (cls.length > 0 && !cls.includes("bill") && !cls.includes("joint resolution")) {
        continue;
      }
      const billNumber = (b.identifier ?? "").trim();
      const title = (b.title ?? "").trim();
      const actionText = (b.latest_action_description ?? "").trim();
      const actionDate = (b.latest_action_date ?? "").slice(0, 10);
      if (!billNumber || !title || !/^\d{4}-\d{2}-\d{2}$/.test(actionDate)) {
        continue;
      }

      const rawChamber = (b.from_organization?.classification ?? "lower").toLowerCase();
      const chamber = rawChamber === "upper" ? "upper" : "lower";
      const stage = classifyStateStage(actionText, chamber);
      if (!stage) continue;

      const primarySponsor =
        b.sponsorships?.find((s) => s.primary)?.name ??
        b.sponsorships?.[0]?.name ??
        null;

      stateItems.push({
        level: "state",
        stateCode,
        chamber,
        session: (b.session ?? "").trim(),
        billNumber,
        title: title.length > 260 ? `${title.slice(0, 257)}...` : title,
        stage,
        latestAction:
          actionText.length > 260 ? `${actionText.slice(0, 257)}...` : actionText || null,
        latestActionDate: actionDate,
        sponsorName: primarySponsor ? primarySponsor.trim() : null,
        sourceUrl: b.openstates_url ?? null,
      });
    }

    // Keep up to 12 most recent active bills per state
    allBills.push(...stateItems.slice(0, 12));
    // Stay well inside Open States rate limits (~1 req/sec)
    await new Promise((r) => setTimeout(r, 1100));
  }

  console.log(`✓ Fetched ${allBills.length} active state bills across ${states.length} states.`);
  return allBills;
}

export async function ingestActiveBills(
  client: Client,
  options?: { federalOnly?: boolean; stateFilter?: Set<string> }
): Promise<{ federalBills: number; stateBills: number }> {
  const federal = await fetchFederalActiveBills();
  let stateBills: ActiveBillInput[] = [];

  if (!options?.federalOnly) {
    const osKey = process.env.OPENSTATES_API_KEY?.trim();
    if (osKey) {
      stateBills = await fetchStateActiveBills(osKey, options?.stateFilter);
    } else {
      console.warn("OPENSTATES_API_KEY not set; skipping state active bills.");
    }
  }

  const all = [...federal, ...stateBills];
  for (const b of all) {
    await client.query(
      `INSERT INTO active_bills (
         level, state_code, chamber, session, bill_number, title, stage,
         latest_action, latest_action_date, sponsor_name, source_url, last_synced_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW())
       ON CONFLICT (level, state_code, session, bill_number)
       DO UPDATE SET
         chamber = EXCLUDED.chamber,
         title = EXCLUDED.title,
         stage = EXCLUDED.stage,
         latest_action = EXCLUDED.latest_action,
         latest_action_date = EXCLUDED.latest_action_date,
         sponsor_name = COALESCE(EXCLUDED.sponsor_name, active_bills.sponsor_name),
         source_url = COALESCE(EXCLUDED.source_url, active_bills.source_url),
         last_synced_at = NOW()
       WHERE (active_bills.chamber, active_bills.title, active_bills.stage, active_bills.latest_action, active_bills.latest_action_date, active_bills.sponsor_name, active_bills.source_url)
             IS DISTINCT FROM
             (EXCLUDED.chamber, EXCLUDED.title, EXCLUDED.stage, EXCLUDED.latest_action, EXCLUDED.latest_action_date, COALESCE(EXCLUDED.sponsor_name, active_bills.sponsor_name), COALESCE(EXCLUDED.source_url, active_bills.source_url))`,
      [
        b.level,
        b.stateCode,
        b.chamber,
        b.session,
        b.billNumber,
        b.title,
        b.stage,
        b.latestAction,
        b.latestActionDate,
        b.sponsorName,
        b.sourceUrl,
      ]
    );
  }

  console.log(
    `✓ Upserted ${federal.length} federal and ${stateBills.length} state active bills.`
  );
  return { federalBills: federal.length, stateBills: stateBills.length };
}
