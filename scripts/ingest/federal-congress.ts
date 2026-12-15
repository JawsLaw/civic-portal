import type { Client } from "pg";
import {
  STATE_BY_ABBR,
  stateOcdPrefix,
} from "./state-fips";

interface LegislatorTerm {
  type: "sen" | "rep";
  start: string;
  end: string;
  state: string;
  district?: number;
  class?: number;
  party?: string;
  url?: string;
  contact_form?: string;
  phone?: string;
}

interface LegislatorEntry {
  name: {
    first?: string;
    last?: string;
    official_full?: string;
  };
  terms: LegislatorTerm[];
}

function nextNovemberElectionDate(
  termEnd: string | null,
  chamber: "sen" | "rep"
): string {
  const endYear = termEnd ? Number.parseInt(termEnd.slice(0, 4), 10) : 2029;
  const termLength = chamber === "sen" ? 6 : 2;
  let electionYear = Number.isFinite(endYear) ? endYear - 1 : 2028;
  while (electionYear < 2028) {
    electionYear += termLength;
  }
  const nov1 = new Date(Date.UTC(electionYear, 10, 1));
  const dayOfWeek = nov1.getUTCDay();
  const firstMonday = dayOfWeek <= 1 ? 1 + (1 - dayOfWeek) : 1 + (8 - dayOfWeek);
  const electionDay = firstMonday + 1;
  return `${electionYear}-11-${String(electionDay).padStart(2, "0")}`;
}

export async function ingestFederalCongress(
  client: Client,
  allowedStates: Set<string> | null
): Promise<{ officials: number; jurisdictions: number }> {
  const url =
    "https://unitedstates.github.io/congress-legislators/legislators-current.json";
  console.log(`Fetching current U.S. Congress legislators from ${url}...`);

  const res = await fetch(url, {
    headers: { "User-Agent": "civic-portal-prealpha-ingest/0.1" },
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch congress-legislators: HTTP ${res.status}`);
  }
  const legislators = (await res.json()) as LegislatorEntry[];

  const jMap = new Map<
    string,
    {
      level: "federal";
      category: string;
      stateCode: string;
      name: string;
      externalOcdId: string;
    }
  >();

  const pendingOfficials: Array<{
    jKey: string;
    fullName: string;
    roleTitle: string;
    party: string | null;
    termStart: string | null;
    termEnd: string | null;
    officePhone: string | null;
    websiteUrl: string | null;
    emailOrForm: string | null;
    nextElectionDate: string;
  }> = [];

  for (const leg of legislators) {
    const latestTerm = leg.terms[leg.terms.length - 1];
    if (!latestTerm) continue;

    const stateAbbr = latestTerm.state.toUpperCase();
    const stateMeta = STATE_BY_ABBR.get(stateAbbr);
    if (!stateMeta) continue;
    if (allowedStates && !allowedStates.has(stateAbbr)) continue;

    const fullName =
      leg.name.official_full?.trim() ||
      `${leg.name.first ?? ""} ${leg.name.last ?? ""}`.trim();
    if (!fullName) continue;

    const prefix = stateOcdPrefix(stateAbbr);
    let category: string;
    let ocdId: string;
    let jName: string;
    let roleTitle: string;

    if (latestTerm.type === "sen") {
      category = "us_senate";
      ocdId = prefix;
      jName = `${stateMeta.name} — U.S. Senate`;
      roleTitle = "U.S. Senator";
    } else {
      const district = latestTerm.district ?? 0;
      const isAtLarge = district === 0;
      const cdSlug = isAtLarge ? "at-large" : String(district);
      category = "us_house";
      ocdId = `${prefix}/cd:${cdSlug}`;
      jName = isAtLarge
        ? `${stateMeta.name} At-Large Congressional District`
        : `${stateMeta.name} Congressional District ${district}`;
      roleTitle =
        stateAbbr === "DC" ? "U.S. House Delegate" : "U.S. Representative";
    }

    const jKey = `${category}|${ocdId}`;
    if (!jMap.has(jKey)) {
      jMap.set(jKey, {
        level: "federal",
        category,
        stateCode: stateAbbr,
        name: jName,
        externalOcdId: ocdId,
      });
    }

    const normalizedParty =
      latestTerm.party === "Democrat"
        ? "Democratic"
        : latestTerm.party ?? null;

    pendingOfficials.push({
      jKey,
      fullName,
      roleTitle,
      party: normalizedParty,
      termStart: latestTerm.start ?? null,
      termEnd: latestTerm.end ?? null,
      officePhone: latestTerm.phone ?? null,
      websiteUrl: latestTerm.url ?? null,
      emailOrForm: latestTerm.contact_form ?? latestTerm.url ?? null,
      nextElectionDate: nextNovemberElectionDate(
        latestTerm.end ?? null,
        latestTerm.type
      ),
    });
  }

  // Batch insert jurisdictions
  const jIdByKey = new Map<string, number>();
  const existingJ = await client.query<{
    id: number;
    category: string;
    external_ocd_id: string | null;
  }>(`SELECT id, category, external_ocd_id FROM jurisdictions WHERE level = 'federal'`);
  for (const r of existingJ.rows) {
    if (r.external_ocd_id) {
      jIdByKey.set(`${r.category}|${r.external_ocd_id}`, Number(r.id));
    }
  }

  const missingJ = Array.from(jMap.entries()).filter(([k]) => !jIdByKey.has(k));
  const BATCH = 200;
  for (let i = 0; i < missingJ.length; i += BATCH) {
    const slice = missingJ.slice(i, i + BATCH);
    const values: unknown[] = [];
    const ph: string[] = [];
    slice.forEach(([, item], idx) => {
      const b = idx * 5;
      ph.push(`($${b + 1}, $${b + 2}, $${b + 3}, $${b + 4}, $${b + 5})`);
      values.push(
        item.level,
        item.category,
        item.stateCode,
        item.name,
        item.externalOcdId
      );
    });
    const inserted = await client.query<{
      id: number;
      category: string;
      external_ocd_id: string;
    }>(
      `INSERT INTO jurisdictions (level, category, state_code, name, external_ocd_id)
       VALUES ${ph.join(", ")}
       RETURNING id, category, external_ocd_id`,
      values
    );
    for (const r of inserted.rows) {
      jIdByKey.set(`${r.category}|${r.external_ocd_id}`, Number(r.id));
    }
  }

  // Batch insert officials + upcoming elections
  const existingOff = await client.query<{
    id: number;
    jurisdiction_id: number;
    full_name: string;
  }>(
    `SELECT o.id, o.jurisdiction_id, o.full_name
     FROM officials o
     JOIN jurisdictions j ON j.id = o.jurisdiction_id
     WHERE j.level = 'federal'`
  );
  const offIdByKey = new Map<string, number>();
  for (const r of existingOff.rows) {
    offIdByKey.set(
      `${Number(r.jurisdiction_id)}|${r.full_name.toLowerCase()}`,
      Number(r.id)
    );
  }

  const toInsert = pendingOfficials.filter((o) => {
    const jid = jIdByKey.get(o.jKey);
    return jid != null && !offIdByKey.has(`${jid}|${o.fullName.toLowerCase()}`);
  });

  const newElections: Array<{
    jurisdictionId: number;
    officialId: number;
    electionDate: string;
  }> = [];

  for (let i = 0; i < toInsert.length; i += 100) {
    const slice = toInsert.slice(i, i + 100);
    const values: unknown[] = [];
    const ph: string[] = [];
    slice.forEach((o, idx) => {
      const jid = jIdByKey.get(o.jKey)!;
      const b = idx * 9;
      ph.push(
        `($${b + 1}, $${b + 2}, $${b + 3}, $${b + 4}, $${b + 5}, $${b + 6}, $${b + 7}, $${b + 8}, $${b + 9}, NOW())`
      );
      values.push(
        jid,
        o.fullName,
        o.roleTitle,
        o.party,
        o.termStart,
        o.termEnd,
        o.officePhone,
        o.websiteUrl,
        o.emailOrForm
      );
    });
    const inserted = await client.query<{
      id: number;
      jurisdiction_id: number;
      full_name: string;
    }>(
      `INSERT INTO officials (
         jurisdiction_id, full_name, role_title, party, term_start, term_end,
         office_phone, website_url, email_or_form, last_synced_at
       ) VALUES ${ph.join(", ")}
       RETURNING id, jurisdiction_id, full_name`,
      values
    );
    inserted.rows.forEach((r, idx) => {
      newElections.push({
        jurisdictionId: Number(r.jurisdiction_id),
        officialId: Number(r.id),
        electionDate: slice[idx].nextElectionDate,
      });
    });
  }

  for (let i = 0; i < newElections.length; i += 200) {
    const slice = newElections.slice(i, i + 200);
    const values: unknown[] = [];
    const ph: string[] = [];
    slice.forEach((e, idx) => {
      const b = idx * 3;
      ph.push(`($${b + 1}, $${b + 2}, $${b + 3}, 'general', 'projected')`);
      values.push(e.jurisdictionId, e.officialId, e.electionDate);
    });
    await client.query(
      `INSERT INTO elections (jurisdiction_id, official_id, election_date, election_type, status)
       VALUES ${ph.join(", ")}`,
      values
    );
  }

  console.log(
    `✓ Federal Congress synced: ${pendingOfficials.length} officials across ${jMap.size} jurisdictions (${toInsert.length} newly inserted)`
  );
  return { officials: pendingOfficials.length, jurisdictions: jMap.size };
}
