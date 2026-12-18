import type { Client } from "pg";
import { ensureJurisdiction, parseCsvRecords } from "./state-fips";

const FJC_JUDGES_CSV_URL =
  "https://www.fjc.gov/sites/default/files/history/judges.csv";

interface CircuitMeta {
  courtName: string;
  shortLabel: string;
  slug: string;
  courtListenerId: string;
  states: string[]; // Regional states mapped to this Circuit (empty for Federal Circuit)
  websiteUrl: string;
  opinionsUrl: string;
  phone: string;
  address: string;
}

export const FEDERAL_CIRCUIT_COURTS: CircuitMeta[] = [
  {
    courtName: "U.S. Court of Appeals for the First Circuit",
    shortLabel: "First Circuit",
    slug: "1st",
    courtListenerId: "ca1",
    states: ["ME", "MA", "NH", "RI"],
    websiteUrl: "https://www.ca1.uscourts.gov/",
    opinionsUrl: "https://www.ca1.uscourts.gov/opnmain",
    phone: "617-748-9057",
    address: "1 Courthouse Way, Suite 2500, Boston, MA 02210",
  },
  {
    courtName: "U.S. Court of Appeals for the Second Circuit",
    shortLabel: "Second Circuit",
    slug: "2nd",
    courtListenerId: "ca2",
    states: ["CT", "NY", "VT"],
    websiteUrl: "https://www.ca2.uscourts.gov/",
    opinionsUrl: "https://www.ca2.uscourts.gov/decisions.html",
    phone: "212-857-8500",
    address: "40 Foley Square, New York, NY 10007",
  },
  {
    courtName: "U.S. Court of Appeals for the Third Circuit",
    shortLabel: "Third Circuit",
    slug: "3rd",
    courtListenerId: "ca3",
    states: ["DE", "NJ", "PA"],
    websiteUrl: "https://www.ca3.uscourts.gov/",
    opinionsUrl: "https://www.ca3.uscourts.gov/opinions-and-oral-arguments",
    phone: "215-597-2995",
    address: "601 Market Street, Room 21400, Philadelphia, PA 19106",
  },
  {
    courtName: "U.S. Court of Appeals for the Fourth Circuit",
    shortLabel: "Fourth Circuit",
    slug: "4th",
    courtListenerId: "ca4",
    states: ["MD", "NC", "SC", "VA", "WV"],
    websiteUrl: "https://www.ca4.uscourts.gov/",
    opinionsUrl: "https://www.ca4.uscourts.gov/opinions",
    phone: "804-916-2700",
    address: "1100 East Main Street, Suite 501, Richmond, VA 23219",
  },
  {
    courtName: "U.S. Court of Appeals for the Fifth Circuit",
    shortLabel: "Fifth Circuit",
    slug: "5th",
    courtListenerId: "ca5",
    states: ["LA", "MS", "TX"],
    websiteUrl: "https://www.ca5.uscourts.gov/",
    opinionsUrl: "https://www.ca5.uscourts.gov/opinions",
    phone: "504-310-7700",
    address: "600 S. Maestri Place, New Orleans, LA 70130",
  },
  {
    courtName: "U.S. Court of Appeals for the Sixth Circuit",
    shortLabel: "Sixth Circuit",
    slug: "6th",
    courtListenerId: "ca6",
    states: ["KY", "MI", "OH", "TN"],
    websiteUrl: "https://www.ca6.uscourts.gov/",
    opinionsUrl: "https://www.opn.ca6.uscourts.gov/opinions/opinions.php",
    phone: "513-564-7000",
    address: "100 East Fifth Street, Room 540, Cincinnati, OH 45202",
  },
  {
    courtName: "U.S. Court of Appeals for the Seventh Circuit",
    shortLabel: "Seventh Circuit",
    slug: "7th",
    courtListenerId: "ca7",
    states: ["IL", "IN", "WI"],
    websiteUrl: "https://www.ca7.uscourts.gov/",
    opinionsUrl: "https://media.ca7.uscourts.gov/opinion.html",
    phone: "312-435-5850",
    address: "219 S. Dearborn Street, Room 2722, Chicago, IL 60604",
  },
  {
    courtName: "U.S. Court of Appeals for the Eighth Circuit",
    shortLabel: "Eighth Circuit",
    slug: "8th",
    courtListenerId: "ca8",
    states: ["AR", "IA", "MN", "MO", "NE", "ND", "SD"],
    websiteUrl: "https://www.ca8.uscourts.gov/",
    opinionsUrl: "https://www.ca8.uscourts.gov/opinions",
    phone: "314-244-2400",
    address: "111 South 10th Street, Room 24.329, St. Louis, MO 63102",
  },
  {
    courtName: "U.S. Court of Appeals for the Ninth Circuit",
    shortLabel: "Ninth Circuit",
    slug: "9th",
    courtListenerId: "ca9",
    states: ["AK", "AZ", "CA", "HI", "ID", "MT", "NV", "OR", "WA"],
    websiteUrl: "https://www.ca9.uscourts.gov/",
    opinionsUrl: "https://www.ca9.uscourts.gov/opinions/",
    phone: "415-355-8000",
    address: "95 Seventh Street, San Francisco, CA 94103",
  },
  {
    courtName: "U.S. Court of Appeals for the Tenth Circuit",
    shortLabel: "Tenth Circuit",
    slug: "10th",
    courtListenerId: "ca10",
    states: ["CO", "KS", "NM", "OK", "UT", "WY"],
    websiteUrl: "https://www.ca10.uscourts.gov/",
    opinionsUrl: "https://www.ca10.uscourts.gov/opinion/search",
    phone: "303-844-3157",
    address: "1823 Stout Street, Denver, CO 80257",
  },
  {
    courtName: "U.S. Court of Appeals for the Eleventh Circuit",
    shortLabel: "Eleventh Circuit",
    slug: "11th",
    courtListenerId: "ca11",
    states: ["AL", "FL", "GA"],
    websiteUrl: "https://www.ca11.uscourts.gov/",
    opinionsUrl: "https://www.ca11.uscourts.gov/published-opinions",
    phone: "404-335-6100",
    address: "56 Forsyth Street NW, Atlanta, GA 30303",
  },
  {
    courtName: "U.S. Court of Appeals for the District of Columbia Circuit",
    shortLabel: "D.C. Circuit",
    slug: "dc",
    courtListenerId: "cadc",
    states: ["DC"],
    websiteUrl: "https://www.cadc.uscourts.gov/",
    opinionsUrl: "https://www.cadc.uscourts.gov/internet/opinions.nsf",
    phone: "202-216-7000",
    address: "333 Constitution Avenue NW, Washington, DC 20001",
  },
  {
    courtName: "U.S. Court of Appeals for the Federal Circuit",
    shortLabel: "Federal Circuit",
    slug: "federal",
    courtListenerId: "cafc",
    states: [], // Nationwide specialized appellate jurisdiction (searchable by name)
    websiteUrl: "https://cafc.uscourts.gov/",
    opinionsUrl: "https://cafc.uscourts.gov/home/case-information/opinions-orders/",
    phone: "202-275-8000",
    address: "717 Madison Place NW, Washington, DC 20439",
  },
];

const CIRCUIT_BY_NAME = new Map(
  FEDERAL_CIRCUIT_COURTS.map((c) => [c.courtName.toLowerCase(), c])
);

function parseFjcDate(raw: string | undefined): string | null {
  const s = (raw ?? "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  return null;
}

function buildBirthDate(y?: string, m?: string, d?: string): string | null {
  const yr = Number.parseInt((y ?? "").trim(), 10);
  const mo = Number.parseInt((m ?? "").trim(), 10);
  const dy = Number.parseInt((d ?? "").trim(), 10);
  if (!Number.isInteger(yr) || yr < 1920 || yr > 2005) return null;
  if (!Number.isInteger(mo) || mo < 1 || mo > 12) return null;
  if (!Number.isInteger(dy) || dy < 1 || dy > 31) return null;
  return `${yr}-${String(mo).padStart(2, "0")}-${String(dy).padStart(2, "0")}`;
}

export async function ingestFederalCircuitCourts(client: Client): Promise<{
  circuits: number;
  judgesUpserted: number;
  zipMappingsAdded: number;
}> {
  console.log(`Downloading official FJC Article III Judges CSV (${FJC_JUDGES_CSV_URL})...`);
  const res = await fetch(FJC_JUDGES_CSV_URL, {
    headers: { "User-Agent": "CivicLookupPortal/0.1 (nonpartisan civic lookup)" },
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) {
    throw new Error(`FJC CSV fetch failed: HTTP ${res.status}`);
  }
  const rows = parseCsvRecords(await res.text());

  // Ensure all 13 Circuit jurisdictions exist
  const jurIdBySlug = new Map<string, number>();
  for (const c of FEDERAL_CIRCUIT_COURTS) {
    const jurId = await ensureJurisdiction(client, {
      level: "federal",
      category: "us_circuit_court",
      stateCode: "US",
      name: c.courtName,
      externalOcdId: `ocd-division/country:us/circuit:${c.slug}`,
    });
    jurIdBySlug.set(c.slug, jurId);
  }

  let judgesUpserted = 0;

  for (const row of rows) {
    // Check appointment slots (1)..(6) for an active U.S. Court of Appeals seat
    let activeSlot: { k: number; circuit: CircuitMeta } | null = null;
    for (let k = 1; k <= 6; k++) {
      const ct = (row[`Court Type (${k})`] ?? "").trim();
      const cn = (row[`Court Name (${k})`] ?? "").trim();
      const comm = (row[`Commission Date (${k})`] ?? "").trim();
      const senior = (row[`Senior Status Date (${k})`] ?? "").trim();
      const term = (row[`Termination Date (${k})`] ?? "").trim();
      if (ct === "U.S. Court of Appeals" && comm && !senior && !term) {
        const meta = CIRCUIT_BY_NAME.get(cn.toLowerCase());
        if (meta) activeSlot = { k, circuit: meta };
      }
    }
    if (!activeSlot) continue;

    const { k, circuit } = activeSlot;
    const jurisdictionId = jurIdBySlug.get(circuit.slug)!;

    const first = (row["First Name"] ?? "").trim();
    const middle = (row["Middle Name"] ?? "").trim();
    const last = (row["Last Name"] ?? "").trim();
    const suffix = (row["Suffix"] ?? "").trim();
    const middlePart = middle
      ? middle.length === 1
        ? `${middle}.`
        : middle
      : "";
    const fullName = [first, middlePart, last, suffix]
      .filter(Boolean)
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    if (!fullName || !last) continue;

    const chiefBegin = (row[`Service as Chief Judge, Begin (${k})`] ?? "").trim();
    const chiefEnd = (row[`Service as Chief Judge, End (${k})`] ?? "").trim();
    const isChief = Boolean(chiefBegin && !chiefEnd);
    const roleTitle = isChief
      ? `Chief Judge, ${circuit.shortLabel}`
      : `Circuit Judge, ${circuit.shortLabel}`;

    const pres = (row[`Appointing President (${k})`] ?? "").trim();
    const appointedBy = pres ? `${pres} (Senate confirmed)` : "President of the United States (Senate confirmed)";
    const termStart = parseFjcDate(row[`Commission Date (${k})`]);
    const birthDate = buildBirthDate(
      row["Birth Year"],
      row["Birth Month"],
      row["Birth Day"]
    );

    const schools: string[] = [];
    for (let s = 1; s <= 5; s++) {
      const sch = (row[`School (${s})`] ?? "").trim();
      if (sch && !schools.includes(sch)) schools.push(sch);
    }

    const priorOffices: string[] = [];
    for (let p = 1; p < k; p++) {
      const priorCourt = (row[`Court Name (${p})`] ?? "").trim();
      if (priorCourt && !priorOffices.includes(priorCourt)) {
        priorOffices.push(`Judge, ${priorCourt}`);
      }
    }

    const stateCoveragePhrase =
      circuit.states.length > 0
        ? `covering federal appeals from ${circuit.states.join(", ")}`
        : "with nationwide appellate jurisdiction over patents, federal claims, and international trade";
    const governanceNote = `Serves on the ${circuit.courtName} (${stateCoveragePhrase}) under an Article III lifetime appointment. Federal appellate judges review U.S. District Court rulings through written opinions rather than legislative votes.`;

    const fjcNid = (row["nid"] ?? "").trim();
    const bioSummary = `${fullName} is an active Article III federal appellate judge on the ${circuit.courtName}, appointed by President ${pres || "the President"} and commissioned${
      termStart ? ` on ${termStart}` : ""
    }.`;
    const bioSourceUrl = fjcNid
      ? `https://www.fjc.gov/history/judges/${encodeURIComponent(fjcNid)}`
      : "https://www.fjc.gov/history/judges";

    const existing = await client.query<{ id: number }>(
      `SELECT id FROM officials WHERE jurisdiction_id = $1 AND LOWER(full_name) = LOWER($2) LIMIT 1`,
      [jurisdictionId, fullName]
    );

    if (existing.rows[0]) {
      await client.query(
        `UPDATE officials
         SET role_title = $1, party = NULL, term_start = COALESCE($2::date, term_start),
             term_end = NULL, birth_date = COALESCE($3::date, birth_date),
             office_phone = COALESCE(office_phone, $4),
             office_address = COALESCE(office_address, $5),
             website_url = COALESCE(website_url, $6),
             email_or_form = COALESCE(email_or_form, $7),
             governance_note = $8, selection_method = 'appointed',
             appointed_by = $9,
             bio_summary = COALESCE(bio_summary, $10),
             bio_source_url = COALESCE(bio_source_url, $11),
             education = COALESCE(education, $12::jsonb),
             prior_offices = COALESCE(prior_offices, $13::jsonb),
             last_synced_at = NOW()
         WHERE id = $14`,
        [
          roleTitle,
          termStart,
          birthDate,
          circuit.phone,
          circuit.address,
          circuit.websiteUrl,
          circuit.opinionsUrl,
          governanceNote,
          appointedBy,
          bioSummary,
          bioSourceUrl,
          schools.length > 0 ? JSON.stringify(schools) : null,
          priorOffices.length > 0 ? JSON.stringify(priorOffices) : null,
          Number(existing.rows[0].id),
        ]
      );
    } else {
      await client.query(
        `INSERT INTO officials (
           jurisdiction_id, full_name, role_title, party, term_start, term_end,
           birth_date, office_phone, office_address, website_url, email_or_form,
           governance_note, selection_method, appointed_by,
           bio_summary, bio_source_url, education, prior_offices, last_synced_at
         ) VALUES ($1,$2,$3,NULL,$4::date,NULL,$5::date,$6,$7,$8,$9,$10,'appointed',$11,$12,$13,$14::jsonb,$15::jsonb,NOW())`,
        [
          jurisdictionId,
          fullName,
          roleTitle,
          termStart,
          birthDate,
          circuit.phone,
          circuit.address,
          circuit.websiteUrl,
          circuit.opinionsUrl,
          governanceNote,
          appointedBy,
          bioSummary,
          bioSourceUrl,
          schools.length > 0 ? JSON.stringify(schools) : null,
          priorOffices.length > 0 ? JSON.stringify(priorOffices) : null,
        ]
      );
    }
    judgesUpserted++;
  }

  // Clone each state's governor/us_senate ZIP mappings cleanly onto its regional Federal Circuit Court
  let zipMappingsAdded = 0;
  for (const circuit of FEDERAL_CIRCUIT_COURTS) {
    if (circuit.states.length === 0) continue;
    const circuitJurId = jurIdBySlug.get(circuit.slug)!;
    const zRes = await client.query(
      `INSERT INTO zip_jurisdiction_map (zip5, jurisdiction_id, is_ambiguous, refinement_hint)
       SELECT DISTINCT z.zip5, $1::int, FALSE, NULL
       FROM zip_jurisdiction_map z
       JOIN jurisdictions src_j ON src_j.id = z.jurisdiction_id
       WHERE src_j.category IN ('governor', 'us_house')
         AND TRIM(src_j.state_code) = ANY($2::text[])
         AND NOT EXISTS (
           SELECT 1 FROM zip_jurisdiction_map existing
           WHERE existing.zip5 = z.zip5 AND existing.jurisdiction_id = $1::int
         )`,
      [circuitJurId, circuit.states]
    );
    zipMappingsAdded += zRes.rowCount ?? 0;
  }

  console.log(
    `✓ Synced 13 U.S. Courts of Appeals: ${judgesUpserted} active Circuit judges (+${zipMappingsAdded} regional ZIP mappings)`
  );
  return {
    circuits: FEDERAL_CIRCUIT_COURTS.length,
    judgesUpserted,
    zipMappingsAdded,
  };
}
