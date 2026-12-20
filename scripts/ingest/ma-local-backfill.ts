import type { Client } from "pg";

interface MaSheriffSeed {
  countyName: string;
  fullName: string;
  websiteUrl: string;
  selectionNote?: string;
}

/**
 * Official 14 Massachusetts County Sheriffs sourced from Mass.gov /
 * Massachusetts Sheriffs' Association (MSA).
 */
export const MA_COUNTY_SHERIFFS: MaSheriffSeed[] = [
  { countyName: "Barnstable County", fullName: "Donna D. Buckley", websiteUrl: "https://www.bsheriff.net/" },
  { countyName: "Berkshire County", fullName: "Thomas Bowler", websiteUrl: "https://www.berkshiresheriff.com/" },
  { countyName: "Bristol County", fullName: "Paul Heroux", websiteUrl: "https://www.bcso-ma.us/" },
  { countyName: "Dukes County", fullName: "Robert W. Ogden", websiteUrl: "https://www.dcsoma.org/" },
  { countyName: "Essex County", fullName: "Kevin F. Coppinger", websiteUrl: "https://www.essexsheriffma.org/" },
  {
    countyName: "Franklin County",
    fullName: "Lori M. Streeter",
    websiteUrl: "https://www.fcso-ma.us/",
    selectionNote: "Serving as Interim Sheriff of Franklin County.",
  },
  { countyName: "Hampden County", fullName: "Nicholas Cocchi", websiteUrl: "https://hcsdma.org/" },
  { countyName: "Hampshire County", fullName: "Patrick J. Cahillane", websiteUrl: "https://www.hampshiresheriffs.com/" },
  { countyName: "Middlesex County", fullName: "Peter J. Koutoujian", websiteUrl: "https://www.middlesexsheriff.org/" },
  { countyName: "Nantucket County", fullName: "James A. Perelman", websiteUrl: "https://www.nantucket-ma.gov/" },
  { countyName: "Norfolk County", fullName: "Patrick W. McDermott", websiteUrl: "https://www.norfolksheriff.com/" },
  { countyName: "Plymouth County", fullName: "Joseph D. McDonald Jr.", websiteUrl: "https://www.pcsdma.org/" },
  { countyName: "Suffolk County", fullName: "Steven W. Tompkins", websiteUrl: "https://www.scsdma.org/" },
  { countyName: "Worcester County", fullName: "Lew Evangelidis", websiteUrl: "https://www.worcestercountysheriff.com/" },
];

export async function ingestMaCountySheriffs(client: Client): Promise<void> {
  let upserted = 0;
  let totalZips = 0;

  for (const s of MA_COUNTY_SHERIFFS) {
    // Reuse verified MA county ZIP codes from the matching district_attorney jurisdiction
    const zipRes = await client.query<{ zip5: string }>(
      `SELECT DISTINCT zjm.zip5
       FROM jurisdictions j
       JOIN zip_jurisdiction_map zjm ON zjm.jurisdiction_id = j.id
       WHERE TRIM(j.state_code) = 'MA'
         AND j.category = 'district_attorney'
         AND j.name = $1
       ORDER BY zjm.zip5`,
      [s.countyName]
    );
    const zips = zipRes.rows.map((r) => r.zip5.trim()).filter(Boolean);

    const existingJ = await client.query<{ id: number }>(
      `SELECT id FROM jurisdictions
       WHERE level = 'municipal'
         AND category = 'county_sheriff'
         AND TRIM(state_code) = 'MA'
         AND name = $1
       LIMIT 1`,
      [s.countyName]
    );

    let jurisdictionId: number;
    if (existingJ.rows.length > 0) {
      jurisdictionId = Number(existingJ.rows[0].id);
    } else {
      const ins = await client.query<{ id: number }>(
        `INSERT INTO jurisdictions (level, category, state_code, name)
         VALUES ('municipal', 'county_sheriff', 'MA', $1)
         RETURNING id`,
        [s.countyName]
      );
      jurisdictionId = Number(ins.rows[0].id);
    }

    for (const zip of zips) {
      const hasZip = await client.query(
        `SELECT 1 FROM zip_jurisdiction_map WHERE jurisdiction_id = $1 AND zip5 = $2 LIMIT 1`,
        [jurisdictionId, zip]
      );
      if (hasZip.rows.length === 0) {
        await client.query(
          `INSERT INTO zip_jurisdiction_map (zip5, jurisdiction_id, is_ambiguous)
           VALUES ($1, $2, FALSE)`,
          [zip, jurisdictionId]
        );
      }
    }

    const note =
      s.selectionNote ??
      `Elected Sheriff of ${s.countyName}, Massachusetts (source: Massachusetts Sheriffs' Association / Mass.gov).`;

    const existingOff = await client.query<{ id: number }>(
      `SELECT id FROM officials WHERE jurisdiction_id = $1 ORDER BY id ASC LIMIT 1`,
      [jurisdictionId]
    );

    if (existingOff.rows.length > 0) {
      await client.query(
        `UPDATE officials
         SET full_name = $2,
             role_title = $3,
             website_url = $4,
             governance_note = $5,
             selection_method = 'elected',
             last_synced_at = NOW()
         WHERE id = $1`,
        [existingOff.rows[0].id, s.fullName, `Sheriff, ${s.countyName}`, s.websiteUrl, note]
      );
    } else {
      await client.query(
        `INSERT INTO officials (
           jurisdiction_id, full_name, role_title, website_url,
           governance_note, selection_method, last_synced_at
         )
         VALUES ($1, $2, $3, $4, $5, 'elected', NOW())`,
        [jurisdictionId, s.fullName, `Sheriff, ${s.countyName}`, s.websiteUrl, note]
      );
    }

    upserted++;
    totalZips += zips.length;
    console.log(`[MA Sheriff] ${s.countyName}: ${s.fullName} (${zips.length} ZIPs)`);
  }

  console.log(`MA County Sheriffs complete: ${upserted}/14 sheriffs, ${totalZips} ZIP mappings.`);
}
