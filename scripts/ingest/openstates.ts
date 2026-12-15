import type { Client } from "pg";
import {
  US_STATES,
  parseCsvRecords,
  slugifyDistrict,
  stateOcdPrefix,
} from "./state-fips";

/**
 * Ingests State Senators and State Representatives for all 50 states + DC
 * from Open States public bulk CSVs (no API key required) using fast batched SQL inserts.
 */
export async function ingestOpenStates(
  client: Client,
  allowedStates: Set<string> | null
): Promise<{ officials: number; statesProcessed: number }> {
  const targetStates = US_STATES.filter(
    (s) => !allowedStates || allowedStates.has(s.abbr)
  );

  // Pre-load existing state jurisdictions and officials once
  const jIdByKey = new Map<string, number>();
  const existingJ = await client.query<{
    id: number;
    category: string;
    external_ocd_id: string | null;
  }>(`SELECT id, category, external_ocd_id FROM jurisdictions WHERE level = 'state'`);
  for (const r of existingJ.rows) {
    if (r.external_ocd_id) {
      jIdByKey.set(`${r.category}|${r.external_ocd_id}`, Number(r.id));
    }
  }

  const offIdByKey = new Map<string, number>();
  const existingOff = await client.query<{
    id: number;
    jurisdiction_id: number;
    full_name: string;
  }>(
    `SELECT o.id, o.jurisdiction_id, o.full_name
     FROM officials o
     JOIN jurisdictions j ON j.id = o.jurisdiction_id
     WHERE j.level = 'state'`
  );
  for (const r of existingOff.rows) {
    offIdByKey.set(
      `${Number(r.jurisdiction_id)}|${r.full_name.toLowerCase()}`,
      Number(r.id)
    );
  }

  const pendingJ = new Map<
    string,
    {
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
    officePhone: string | null;
    websiteUrl: string | null;
    emailOrForm: string | null;
  }> = [];

  let statesProcessed = 0;

  // Fetch CSVs in parallel batches of 10 states for speed
  for (let i = 0; i < targetStates.length; i += 10) {
    const batch = targetStates.slice(i, i + 10);
    const results = await Promise.all(
      batch.map(async (state) => {
        const csvUrl = `https://data.openstates.org/people/current/${state.abbr.toLowerCase()}.csv`;
        try {
          const res = await fetch(csvUrl, {
            headers: { "User-Agent": "civic-portal-prealpha-ingest/0.1" },
          });
          if (!res.ok) return { state, rows: null };
          const text = await res.text();
          return { state, rows: parseCsvRecords(text) };
        } catch {
          return { state, rows: null };
        }
      })
    );

    for (const { state, rows } of results) {
      if (!rows) continue;
      statesProcessed++;
      const prefix = stateOcdPrefix(state.abbr);

      for (const row of rows) {
        const fullName = row.name?.trim();
        const chamber = (row.current_chamber || "").trim().toLowerCase();
        const district = (row.current_district || "").trim();
        if (!fullName || !district) continue;

        let category: string;
        let jurisdictionName: string;
        let ocdId: string;
        let roleTitle: string;

        if (chamber === "upper" || chamber === "legislature") {
          const slug = slugifyDistrict(district);
          category = "state_senate";
          jurisdictionName =
            state.abbr === "NE"
              ? `Nebraska Legislature District ${district}`
              : `${state.name} State Senate District ${district}`;
          ocdId = `${prefix}/sldu:${slug}`;
          roleTitle = "State Senator";
        } else if (chamber === "lower") {
          const slug = slugifyDistrict(district);
          category = "state_house";
          jurisdictionName = `${state.name} State House District ${district}`;
          ocdId = `${prefix}/sldl:${slug}`;
          roleTitle = "State Representative";
        } else {
          continue;
        }

        const jKey = `${category}|${ocdId}`;
        if (!jIdByKey.has(jKey) && !pendingJ.has(jKey)) {
          pendingJ.set(jKey, {
            category,
            stateCode: state.abbr,
            name: jurisdictionName,
            externalOcdId: ocdId,
          });
        }

        const phone = row.capitol_voice || row.district_voice || null;
        const website = (row.links || "").split(";")[0]?.trim() || null;
        const email = row.email || website || null;

        pendingOfficials.push({
          jKey,
          fullName,
          roleTitle,
          party: row.current_party || null,
          officePhone: phone,
          websiteUrl: website,
          emailOrForm: email,
        });
      }
    }
  }

  // Batch insert missing state legislative jurisdictions
  const jToInsert = Array.from(pendingJ.entries());
  for (let i = 0; i < jToInsert.length; i += 250) {
    const slice = jToInsert.slice(i, i + 250);
    const values: unknown[] = [];
    const ph: string[] = [];
    slice.forEach(([, item], idx) => {
      const b = idx * 4;
      ph.push(`('state', $${b + 1}, $${b + 2}, $${b + 3}, $${b + 4})`);
      values.push(item.category, item.stateCode, item.name, item.externalOcdId);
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

  // Batch insert missing state legislators + projected 2028 general election
  const dedupedNewOfficials: Array<{
    jurisdictionId: number;
    fullName: string;
    roleTitle: string;
    party: string | null;
    officePhone: string | null;
    websiteUrl: string | null;
    emailOrForm: string | null;
  }> = [];

  for (const o of pendingOfficials) {
    const jid = jIdByKey.get(o.jKey);
    if (jid == null) continue;
    const offKey = `${jid}|${o.fullName.toLowerCase()}`;
    if (offIdByKey.has(offKey)) continue;
    offIdByKey.set(offKey, -1);
    dedupedNewOfficials.push({
      jurisdictionId: jid,
      fullName: o.fullName,
      roleTitle: o.roleTitle,
      party: o.party,
      officePhone: o.officePhone,
      websiteUrl: o.websiteUrl,
      emailOrForm: o.emailOrForm,
    });
  }

  const newElections: Array<{ jurisdictionId: number; officialId: number }> = [];
  for (let i = 0; i < dedupedNewOfficials.length; i += 200) {
    const slice = dedupedNewOfficials.slice(i, i + 200);
    const values: unknown[] = [];
    const ph: string[] = [];
    slice.forEach((o, idx) => {
      const b = idx * 7;
      ph.push(
        `($${b + 1}, $${b + 2}, $${b + 3}, $${b + 4}, $${b + 5}, $${b + 6}, $${b + 7}, NOW())`
      );
      values.push(
        o.jurisdictionId,
        o.fullName,
        o.roleTitle,
        o.party,
        o.officePhone,
        o.websiteUrl,
        o.emailOrForm
      );
    });
    const inserted = await client.query<{
      id: number;
      jurisdiction_id: number;
    }>(
      `INSERT INTO officials (
         jurisdiction_id, full_name, role_title, party,
         office_phone, website_url, email_or_form, last_synced_at
       ) VALUES ${ph.join(", ")}
       RETURNING id, jurisdiction_id`,
      values
    );
    for (const r of inserted.rows) {
      newElections.push({
        jurisdictionId: Number(r.jurisdiction_id),
        officialId: Number(r.id),
      });
    }
  }

  for (let i = 0; i < newElections.length; i += 300) {
    const slice = newElections.slice(i, i + 300);
    const values: unknown[] = [];
    const ph: string[] = [];
    slice.forEach((e, idx) => {
      const b = idx * 2;
      ph.push(`($${b + 1}, $${b + 2}, '2028-11-07', 'general', 'projected')`);
      values.push(e.jurisdictionId, e.officialId);
    });
    await client.query(
      `INSERT INTO elections (jurisdiction_id, official_id, election_date, election_type, status)
       VALUES ${ph.join(", ")}`,
      values
    );
  }

  console.log(
    `✓ Open States synced: ${pendingOfficials.length} state legislators across ${statesProcessed} states (${dedupedNewOfficials.length} newly inserted)`
  );
  return { officials: pendingOfficials.length, statesProcessed };
}
