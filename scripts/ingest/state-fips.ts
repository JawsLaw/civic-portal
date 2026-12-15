import type { Client } from "pg";

export interface StateMeta {
  fips: string;
  abbr: string;
  name: string;
  nextGovElection: string; // Next general election date (YYYY-MM-DD)
}

export const US_STATES: StateMeta[] = [
  { fips: "01", abbr: "AL", name: "Alabama", nextGovElection: "2030-11-05" },
  { fips: "02", abbr: "AK", name: "Alaska", nextGovElection: "2030-11-05" },
  { fips: "04", abbr: "AZ", name: "Arizona", nextGovElection: "2030-11-05" },
  { fips: "05", abbr: "AR", name: "Arkansas", nextGovElection: "2030-11-05" },
  { fips: "06", abbr: "CA", name: "California", nextGovElection: "2030-11-05" },
  { fips: "08", abbr: "CO", name: "Colorado", nextGovElection: "2030-11-05" },
  { fips: "09", abbr: "CT", name: "Connecticut", nextGovElection: "2030-11-05" },
  { fips: "10", abbr: "DE", name: "Delaware", nextGovElection: "2028-11-07" },
  { fips: "11", abbr: "DC", name: "District of Columbia", nextGovElection: "2030-11-05" },
  { fips: "12", abbr: "FL", name: "Florida", nextGovElection: "2030-11-05" },
  { fips: "13", abbr: "GA", name: "Georgia", nextGovElection: "2030-11-05" },
  { fips: "15", abbr: "HI", name: "Hawaii", nextGovElection: "2030-11-05" },
  { fips: "16", abbr: "ID", name: "Idaho", nextGovElection: "2030-11-05" },
  { fips: "17", abbr: "IL", name: "Illinois", nextGovElection: "2030-11-05" },
  { fips: "18", abbr: "IN", name: "Indiana", nextGovElection: "2028-11-07" },
  { fips: "19", abbr: "IA", name: "Iowa", nextGovElection: "2030-11-05" },
  { fips: "20", abbr: "KS", name: "Kansas", nextGovElection: "2030-11-05" },
  { fips: "21", abbr: "KY", name: "Kentucky", nextGovElection: "2027-11-02" },
  { fips: "22", abbr: "LA", name: "Louisiana", nextGovElection: "2027-10-09" },
  { fips: "23", abbr: "ME", name: "Maine", nextGovElection: "2030-11-05" },
  { fips: "24", abbr: "MD", name: "Maryland", nextGovElection: "2030-11-05" },
  { fips: "25", abbr: "MA", name: "Massachusetts", nextGovElection: "2030-11-05" },
  { fips: "26", abbr: "MI", name: "Michigan", nextGovElection: "2030-11-05" },
  { fips: "27", abbr: "MN", name: "Minnesota", nextGovElection: "2030-11-05" },
  { fips: "28", abbr: "MS", name: "Mississippi", nextGovElection: "2027-11-02" },
  { fips: "29", abbr: "MO", name: "Missouri", nextGovElection: "2028-11-07" },
  { fips: "30", abbr: "MT", name: "Montana", nextGovElection: "2028-11-07" },
  { fips: "31", abbr: "NE", name: "Nebraska", nextGovElection: "2030-11-05" },
  { fips: "32", abbr: "NV", name: "Nevada", nextGovElection: "2030-11-05" },
  { fips: "33", abbr: "NH", name: "New Hampshire", nextGovElection: "2028-11-07" },
  { fips: "34", abbr: "NJ", name: "New Jersey", nextGovElection: "2029-11-06" },
  { fips: "35", abbr: "NM", name: "New Mexico", nextGovElection: "2030-11-05" },
  { fips: "36", abbr: "NY", name: "New York", nextGovElection: "2030-11-05" },
  { fips: "37", abbr: "NC", name: "North Carolina", nextGovElection: "2028-11-07" },
  { fips: "38", abbr: "ND", name: "North Dakota", nextGovElection: "2028-11-07" },
  { fips: "39", abbr: "OH", name: "Ohio", nextGovElection: "2030-11-05" },
  { fips: "40", abbr: "OK", name: "Oklahoma", nextGovElection: "2030-11-05" },
  { fips: "41", abbr: "OR", name: "Oregon", nextGovElection: "2030-11-05" },
  { fips: "42", abbr: "PA", name: "Pennsylvania", nextGovElection: "2030-11-05" },
  { fips: "44", abbr: "RI", name: "Rhode Island", nextGovElection: "2030-11-05" },
  { fips: "45", abbr: "SC", name: "South Carolina", nextGovElection: "2030-11-05" },
  { fips: "46", abbr: "SD", name: "South Dakota", nextGovElection: "2030-11-05" },
  { fips: "47", abbr: "TN", name: "Tennessee", nextGovElection: "2030-11-05" },
  { fips: "48", abbr: "TX", name: "Texas", nextGovElection: "2030-11-05" },
  { fips: "49", abbr: "UT", name: "Utah", nextGovElection: "2028-11-07" },
  { fips: "50", abbr: "VT", name: "Vermont", nextGovElection: "2028-11-07" },
  { fips: "51", abbr: "VA", name: "Virginia", nextGovElection: "2029-11-06" },
  { fips: "53", abbr: "WA", name: "Washington", nextGovElection: "2028-11-07" },
  { fips: "54", abbr: "WV", name: "West Virginia", nextGovElection: "2028-11-07" },
  { fips: "55", abbr: "WI", name: "Wisconsin", nextGovElection: "2030-11-05" },
  { fips: "56", abbr: "WY", name: "Wyoming", nextGovElection: "2030-11-05" },
];

export const STATE_BY_FIPS = new Map(US_STATES.map((s) => [s.fips, s]));
export const STATE_BY_ABBR = new Map(US_STATES.map((s) => [s.abbr, s]));

export function stateOcdPrefix(abbr: string): string {
  const lower = abbr.trim().toLowerCase();
  return lower === "dc"
    ? "ocd-division/country:us/district:dc"
    : `ocd-division/country:us/state:${lower}`;
}

export function slugifyDistrict(raw: string): string {
  const trimmed = raw.trim();
  if (/^\d+$/.test(trimmed)) {
    const n = Number.parseInt(trimmed, 10);
    return n === 0 || n === 98 ? "at-large" : String(n);
  }
  return trimmed
    .toLowerCase()
    .replace(/['’.]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

export function slugifyPlace(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\b(city|town|village|borough|municipality|cdp)\b$/i, "")
    .trim()
    .replace(/['’.]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

export async function ensureJurisdiction(
  client: Client,
  input: {
    level: "federal" | "state" | "municipal";
    category: string;
    stateCode: string;
    name: string;
    externalOcdId: string;
  }
): Promise<number> {
  const existing = await client.query<{ id: number }>(
    `SELECT id FROM jurisdictions
     WHERE level = $1 AND category = $2 AND external_ocd_id = $3
     LIMIT 1`,
    [input.level, input.category, input.externalOcdId]
  );
  if (existing.rows[0]) {
    return Number(existing.rows[0].id);
  }

  const inserted = await client.query<{ id: number }>(
    `INSERT INTO jurisdictions (level, category, state_code, name, external_ocd_id)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id`,
    [
      input.level,
      input.category,
      input.stateCode.toUpperCase(),
      input.name,
      input.externalOcdId,
    ]
  );
  return Number(inserted.rows[0].id);
}

export async function upsertOfficialByNameAndJurisdiction(
  client: Client,
  input: {
    jurisdictionId: number;
    fullName: string;
    roleTitle: string;
    party: string | null;
    termStart: string | null;
    termEnd: string | null;
    officePhone: string | null;
    websiteUrl: string | null;
    emailOrForm: string | null;
    governanceNote: string | null;
  }
): Promise<number> {
  const existing = await client.query<{ id: number }>(
    `SELECT id FROM officials
     WHERE jurisdiction_id = $1 AND LOWER(full_name) = LOWER($2)
     LIMIT 1`,
    [input.jurisdictionId, input.fullName]
  );

  if (existing.rows[0]) {
    const id = Number(existing.rows[0].id);
    await client.query(
      `UPDATE officials
       SET role_title = $2,
           party = $3,
           term_start = $4,
           term_end = $5,
           office_phone = $6,
           website_url = $7,
           email_or_form = $8,
           governance_note = $9,
           last_synced_at = NOW()
       WHERE id = $1`,
      [
        id,
        input.roleTitle,
        input.party,
        input.termStart,
        input.termEnd,
        input.officePhone,
        input.websiteUrl,
        input.emailOrForm,
        input.governanceNote,
      ]
    );
    return id;
  }

  const inserted = await client.query<{ id: number }>(
    `INSERT INTO officials (
       jurisdiction_id, full_name, role_title, party, term_start, term_end,
       office_phone, website_url, email_or_form, governance_note, last_synced_at
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW())
     RETURNING id`,
    [
      input.jurisdictionId,
      input.fullName,
      input.roleTitle,
      input.party,
      input.termStart,
      input.termEnd,
      input.officePhone,
      input.websiteUrl,
      input.emailOrForm,
      input.governanceNote,
    ]
  );
  return Number(inserted.rows[0].id);
}

export async function ensureUpcomingElection(
  client: Client,
  input: {
    jurisdictionId: number;
    officialId: number;
    electionDate: string;
    electionType?: "general" | "primary" | "runoff" | "special";
    status?: "scheduled" | "projected";
  }
): Promise<void> {
  const existing = await client.query<{ id: number }>(
    `SELECT id FROM elections
     WHERE jurisdiction_id = $1
       AND official_id = $2
       AND election_date = $3
       AND status IN ('scheduled', 'projected')
     LIMIT 1`,
    [input.jurisdictionId, input.officialId, input.electionDate]
  );
  if (existing.rows[0]) return;

  await client.query(
    `INSERT INTO elections (
       jurisdiction_id, official_id, election_date, election_type, status
     ) VALUES ($1, $2, $3, $4, $5)`,
    [
      input.jurisdictionId,
      input.officialId,
      input.electionDate,
      input.electionType ?? "general",
      input.status ?? "projected",
    ]
  );
}

/**
 * Simple RFC-4180 CSV parser (handles quoted commas and escaped quotes).
 */
export function parseCsvRecords(csvText: string): Array<Record<string, string>> {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    if (inQuotes) {
      if (ch === '"') {
        if (csvText[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (ch !== "\r") {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  if (rows.length < 2) return [];
  const headers = rows[0].map((h) => h.trim());
  const records: Array<Record<string, string>> = [];
  for (let r = 1; r < rows.length; r++) {
    const values = rows[r];
    if (values.length === 1 && values[0].trim() === "") continue;
    const obj: Record<string, string> = {};
    for (let c = 0; c < headers.length; c++) {
      obj[headers[c]] = (values[c] ?? "").trim();
    }
    records.push(obj);
  }
  return records;
}
