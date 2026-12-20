import type { Client } from "pg";

interface MaSheriffSeed {
  countyName: string;
  fullName: string;
  websiteUrl: string;
  selectionNote?: string;
}

interface MaCountyCommissionerSeed {
  countyName: string;
  fullName: string;
  roleTitle: string;
  websiteUrl: string;
}

interface MaCitySeed {
  city: string;
  mayor?: string;
  mayorNote?: string;
  mayorUrl?: string;
  policeChief?: string;
  policeTitle?: string;
  policeUrl?: string;
  /** Optional explicit ZIP codes if city lookup needs override */
  zips?: string[];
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

/**
 * Active Massachusetts County Commissioners (the 8 abolished MA counties
 * no longer have county commissioner boards; Nantucket combines its Select Board
 * with County Commissioners).
 */
export const MA_COUNTY_COMMISSIONERS: MaCountyCommissionerSeed[] = [
  // Barnstable County (Cape Cod Regional Government)
  { countyName: "Barnstable County", fullName: "Mark Forest", roleTitle: "County Commissioner (Chair)", websiteUrl: "https://www.capecod.gov/" },
  { countyName: "Barnstable County", fullName: "Ronald Bergstrom", roleTitle: "County Commissioner (Vice Chair)", websiteUrl: "https://www.capecod.gov/" },
  { countyName: "Barnstable County", fullName: "Sheila Lyons", roleTitle: "County Commissioner", websiteUrl: "https://www.capecod.gov/" },
  // Bristol County
  { countyName: "Bristol County", fullName: "John T. Saunders", roleTitle: "County Commissioner (Chair)", websiteUrl: "https://www.countyofbristol.net/" },
  // Dukes County (Martha's Vineyard)
  { countyName: "Dukes County", fullName: "Christine Todd", roleTitle: "County Commissioner (Chair)", websiteUrl: "https://www.dukescounty.org/" },
  { countyName: "Dukes County", fullName: "Doug Ruskin", roleTitle: "County Commissioner", websiteUrl: "https://www.dukescounty.org/" },
  { countyName: "Dukes County", fullName: "Randy Milch", roleTitle: "County Commissioner", websiteUrl: "https://www.dukescounty.org/" },
  { countyName: "Dukes County", fullName: "Don Leopold", roleTitle: "County Commissioner", websiteUrl: "https://www.dukescounty.org/" },
  { countyName: "Dukes County", fullName: "Tristan Israel Sr.", roleTitle: "County Commissioner", websiteUrl: "https://www.dukescounty.org/" },
  { countyName: "Dukes County", fullName: "Peter Wharton", roleTitle: "County Commissioner", websiteUrl: "https://www.dukescounty.org/" },
  { countyName: "Dukes County", fullName: "Juli Vanderhoop", roleTitle: "County Commissioner", websiteUrl: "https://www.dukescounty.org/" },
  // Norfolk County
  { countyName: "Norfolk County", fullName: "Joseph P. Shea", roleTitle: "County Commissioner (Chair)", websiteUrl: "https://www.norfolkcounty.org/" },
  { countyName: "Norfolk County", fullName: "Peter H. Collins", roleTitle: "County Commissioner", websiteUrl: "https://www.norfolkcounty.org/" },
  { countyName: "Norfolk County", fullName: "Richard R. Staiti", roleTitle: "County Commissioner", websiteUrl: "https://www.norfolkcounty.org/" },
  // Plymouth County
  { countyName: "Plymouth County", fullName: "Sandra M. Wright", roleTitle: "County Commissioner (Chair)", websiteUrl: "https://www.plymouthcountyma.gov/" },
  { countyName: "Plymouth County", fullName: "Gregory M. Hanley", roleTitle: "County Commissioner", websiteUrl: "https://www.plymouthcountyma.gov/" },
  { countyName: "Plymouth County", fullName: "Jared L. Valanzola", roleTitle: "County Commissioner", websiteUrl: "https://www.plymouthcountyma.gov/" },
];

/**
 * All 47 Massachusetts Mayoral Cities (source: Massachusetts Municipal Association,
 * official municipal .gov sites) + 35 verified Police Chiefs / Commissioners.
 */
export const MA_CITIES: MaCitySeed[] = [
  { city: "Agawam", mayor: "Chris Johnson", mayorUrl: "https://www.agawam.ma.us/" },
  { city: "Amesbury", mayor: "Kassandra Gove", mayorUrl: "https://www.amesburyma.gov/" },
  { city: "Attleboro", mayor: "Cathleen DeSimone", mayorUrl: "https://www.cityofattleboro.us/", policeChief: "Kyle P. Heagney", policeUrl: "https://www.attleboropolice.org/" },
  { city: "Beverly", mayor: "Michael Cahill", mayorUrl: "https://www.beverlyma.gov/", policeChief: "John G. LeLacheur", policeUrl: "https://www.beverlypolice.org/" },
  { city: "Boston", mayor: "Michelle Wu", mayorUrl: "https://www.boston.gov/", policeChief: "Michael A. Cox", policeTitle: "Police Commissioner", policeUrl: "https://police.boston.gov/" },
  { city: "Braintree", mayor: "Erin Joyce", mayorUrl: "https://www.braintreema.gov/", policeChief: "Robert J. Kilroy Jr.", policeUrl: "https://www.braintreema.gov/212/Police" },
  { city: "Brockton", mayor: "Moises Rodrigues", mayorUrl: "https://www.brockton.gov/", policeChief: "Brenda I. Perez", policeUrl: "https://www.brocktonpolice.com/" },
  {
    city: "Cambridge",
    mayor: "Sumbul Siddiqui",
    mayorNote: "Council-Manager city: Mayor is chosen by the City Council from its elected members.",
    mayorUrl: "https://www.cambridgema.gov/",
    policeChief: "Pauline Wells",
    policeTitle: "Police Commissioner",
    policeUrl: "https://www.cambridgema.gov/departments/cambridgepolicedepartment",
  },
  { city: "Chicopee", mayor: "John Vieau", mayorUrl: "https://www.chicopeema.gov/", policeChief: "Eric Watson", policeTitle: "Acting Chief of Police", policeUrl: "https://www.chicopeema.gov/299/Police" },
  { city: "Easthampton", mayor: "Salem Derby", mayorUrl: "https://www.easthamptonma.gov/" },
  { city: "Everett", mayor: "Robert Van Campen", mayorUrl: "https://cityofeverett.com/", policeChief: "Paul Strong", policeUrl: "https://cityofeverett.com/departments/police/" },
  { city: "Fall River", mayor: "Paul Coogan", mayorUrl: "https://www.fallriverma.org/", policeChief: "J.T. Hoar", policeTitle: "Acting Chief of Police", policeUrl: "https://www.frpd.org/" },
  { city: "Fitchburg", mayor: "Samantha Squailia", mayorUrl: "https://www.fitchburgma.gov/", policeChief: "Steven D. Giannini", policeUrl: "https://www.fitchburgma.gov/452/Police-Department" },
  { city: "Framingham", mayor: "Charlie Sisitsky", mayorUrl: "https://www.framinghamma.gov/", policeChief: "Lester Baker", policeUrl: "https://www.framinghamma.gov/195/Police-Department" },
  { city: "Gardner", mayor: "Michael Nicholson", mayorUrl: "https://www.gardner-ma.gov/" },
  { city: "Gloucester", mayor: "Paul Lundberg", mayorUrl: "https://www.gloucester-ma.gov/", policeChief: "Scott Carola", policeUrl: "https://www.gloucester-ma.gov/238/Police" },
  { city: "Greenfield", mayor: "Virginia DeSorgher", mayorUrl: "https://greenfield-ma.gov/" },
  { city: "Haverhill", mayor: "Melinda Barrett", mayorUrl: "https://www.cityofhaverhill.com/", policeChief: "Wayne Tracy", policeUrl: "https://www.haverhillpolice.com/" },
  { city: "Holyoke", mayor: "Joshua Garcia", mayorUrl: "https://www.holyoke.org/", policeChief: "Brian Keenan", policeUrl: "https://www.holyokepd.org/" },
  { city: "Lawrence", mayor: "Brian De Peña", mayorUrl: "https://www.cityoflawrence.com/", policeChief: "Maurice Aguiler", policeUrl: "https://www.lawpd.com/" },
  { city: "Leominster", mayor: "Dean Mazzarella", mayorUrl: "https://www.leominster-ma.gov/", policeChief: "Ryan Malatos", policeUrl: "https://www.leominster-ma.gov/228/Police" },
  {
    city: "Lowell",
    mayor: "Erik Gitschier",
    mayorNote: "Council-Manager city: Mayor is chosen by the City Council from its elected members.",
    mayorUrl: "https://www.lowellma.gov/",
    policeChief: "Gregory C. Hudon",
    policeTitle: "Superintendent of Police",
    policeUrl: "https://www.lowellma.gov/527/Police",
  },
  { city: "Lynn", mayor: "Jared Nicholson", mayorUrl: "https://www.lynnma.gov/", policeChief: "Christopher Kelly", policeUrl: "https://www.lynnpolice.org/" },
  { city: "Malden", mayor: "Gary Christenson", mayorUrl: "https://www.cityofmalden.org/", policeChief: "Marc Gatcomb", policeUrl: "https://www.cityofmalden.org/245/Police" },
  { city: "Marlborough", mayor: "Christian Dumais", mayorUrl: "https://www.marlborough-ma.gov/", policeChief: "David Giorgi", policeUrl: "https://www.marlborough-ma.gov/police" },
  { city: "Medford", mayor: "Breanna Lungo-Koehn", mayorUrl: "https://www.medfordma.org/", policeChief: "Mark LeBlanc", policeUrl: "https://medfordpolice.com/" },
  { city: "Melrose", mayor: "Jen Grigoraitis", mayorUrl: "https://www.cityofmelrose.org/" },
  { city: "Methuen", mayor: "D.J. Beauregard", mayorUrl: "https://www.cityofmethuen.net/", policeChief: "James Moore", policeTitle: "Acting Chief of Police", policeUrl: "https://www.methuenpd.org/" },
  { city: "New Bedford", mayor: "Jon Mitchell", mayorUrl: "https://www.newbedford-ma.gov/", policeChief: "Jason Thody", policeUrl: "https://www.newbedfordpd.com/" },
  { city: "Newburyport", mayor: "Sean Reardon", mayorUrl: "https://www.cityofnewburyport.com/" },
  { city: "Newton", mayor: "Marc Laredo", mayorUrl: "https://www.newtonma.gov/", policeChief: "Timothy V. Cohoon", policeUrl: "https://www.newtonma.gov/government/police" },
  { city: "North Adams", mayor: "Jennifer Macksey", mayorUrl: "https://www.northadams-ma.gov/" },
  { city: "Northampton", mayor: "Gina-Louise Sciarra", mayorUrl: "https://www.northamptonma.gov/", policeChief: "John D. Cartledge", policeUrl: "https://www.northamptonpd.com/" },
  { city: "Peabody", mayor: "Edward A. Bettencourt Jr.", mayorUrl: "https://www.peabody-ma.gov/", policeChief: "Thomas M. Griffin", policeUrl: "https://www.peabodypd.org/" },
  { city: "Pittsfield", mayor: "Peter Marchetti", mayorUrl: "https://www.cityofpittsfield.org/", policeChief: "Marc Maddalena", policeUrl: "https://www.pittsfieldpd.org/" },
  { city: "Quincy", mayor: "Thomas Koch", mayorUrl: "https://www.quincyma.gov/", policeChief: "Mark Kennedy", policeUrl: "https://www.quincyma.gov/departments/police/" },
  { city: "Revere", mayor: "Patrick M. Keefe Jr.", mayorUrl: "https://www.revere.org/", policeChief: "Maria A. LaVita", policeUrl: "https://www.reverepolice.org/", zips: ["02151"] },
  { city: "Salem", mayor: "Dominick Pangallo", mayorUrl: "https://www.salemma.gov/", policeChief: "Brandon Ditto", policeUrl: "https://www.salempd.org/", zips: ["01970"] },
  { city: "Somerville", mayor: "Jake Wilson", mayorUrl: "https://www.somervillema.gov/", policeChief: "Shumeane Benford", policeUrl: "https://www.somervillepd.com/", zips: ["02143", "02144", "02145"] },
  { city: "Springfield", mayor: "Domenic Sarno", mayorUrl: "https://www.springfield-ma.gov/", policeChief: "Lawrence E. Akers", policeTitle: "Police Superintendent", policeUrl: "https://www.springfield-ma.gov/police/" },
  { city: "Taunton", mayor: "Shaunna O'Connell", mayorUrl: "https://www.taunton-ma.gov/", policeChief: "Eric P. Nichols", policeUrl: "https://www.tauntonpd.com/" },
  { city: "Waltham", mayor: "Jeannette McCarthy", mayorUrl: "https://www.city.waltham.ma.us/", policeChief: "Kevin O'Connell", policeUrl: "https://www.police.city.waltham.ma.us/" },
  { city: "West Springfield", mayor: "William Reichelt", mayorUrl: "https://www.townofwestspringfield.org/" },
  { city: "Westfield", mayor: "Michael McCabe", mayorUrl: "https://www.cityofwestfield.org/" },
  { city: "Weymouth", mayor: "Michael Molisse", mayorUrl: "https://www.weymouth.ma.us/", policeChief: "Richard M. Fuller", policeUrl: "https://www.weymouth.ma.us/police-department" },
  { city: "Woburn", mayor: "Michael Patrick Concannon", mayorUrl: "https://www.woburnma.gov/", policeChief: "Brian McManus", policeUrl: "https://www.woburnpd.com/" },
  { city: "Worcester", mayor: "Joseph Petty", mayorUrl: "https://www.worcesterma.gov/", policeChief: "Paul B. Saucier", policeUrl: "https://www.worcesterma.gov/police" },
];

async function fetchCityZips(city: string): Promise<string[]> {
  try {
    const slug = encodeURIComponent(city.toLowerCase());
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(`https://api.zippopotam.us/us/ma/${slug}`, {
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const data = (await res.json()) as { places?: Array<{ "post code"?: string }> };
    const set = new Set<string>();
    for (const p of data.places ?? []) {
      const z = (p["post code"] ?? "").trim();
      if (/^\d{5}$/.test(z)) set.add(z);
    }
    return Array.from(set).sort();
  } catch {
    return [];
  }
}

async function ensureJurisdiction(
  client: Client,
  category: string,
  name: string,
  zips: string[]
): Promise<number> {
  const existing = await client.query<{ id: number }>(
    `SELECT id FROM jurisdictions
     WHERE level = 'municipal'
       AND category = $1
       AND TRIM(state_code) = 'MA'
       AND name = $2
     LIMIT 1`,
    [category, name]
  );

  let jurisdictionId: number;
  if (existing.rows.length > 0) {
    jurisdictionId = Number(existing.rows[0].id);
  } else {
    const ins = await client.query<{ id: number }>(
      `INSERT INTO jurisdictions (level, category, state_code, name)
       VALUES ('municipal', $1, 'MA', $2)
       RETURNING id`,
      [category, name]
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
  return jurisdictionId;
}

export async function ingestMaCountySheriffs(client: Client): Promise<void> {
  let upserted = 0;
  let totalZips = 0;

  for (const s of MA_COUNTY_SHERIFFS) {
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
    const jurisdictionId = await ensureJurisdiction(client, "county_sheriff", s.countyName, zips);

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

export async function ingestMaCountyCommissioners(client: Client): Promise<void> {
  const byCounty = new Map<string, MaCountyCommissionerSeed[]>();
  for (const c of MA_COUNTY_COMMISSIONERS) {
    const arr = byCounty.get(c.countyName) ?? [];
    arr.push(c);
    byCounty.set(c.countyName, arr);
  }

  let total = 0;
  for (const [countyName, members] of byCounty.entries()) {
    const zipRes = await client.query<{ zip5: string }>(
      `SELECT DISTINCT zjm.zip5
       FROM jurisdictions j
       JOIN zip_jurisdiction_map zjm ON zjm.jurisdiction_id = j.id
       WHERE TRIM(j.state_code) = 'MA'
         AND j.category = 'district_attorney'
         AND j.name = $1
       ORDER BY zjm.zip5`,
      [countyName]
    );
    const zips = zipRes.rows.map((r) => r.zip5.trim()).filter(Boolean);
    const jName = `${countyName} Board of Commissioners`;
    const jurisdictionId = await ensureJurisdiction(client, "county_commission", jName, zips);

    for (const m of members) {
      const existing = await client.query<{ id: number }>(
        `SELECT id FROM officials WHERE jurisdiction_id = $1 AND LOWER(full_name) = LOWER($2) LIMIT 1`,
        [jurisdictionId, m.fullName]
      );
      const note = `Elected member of the ${jName}, Massachusetts (source: official county website).`;
      if (existing.rows.length > 0) {
        await client.query(
          `UPDATE officials
           SET role_title = $2, website_url = $3, governance_note = $4, last_synced_at = NOW()
           WHERE id = $1`,
          [existing.rows[0].id, m.roleTitle, m.websiteUrl, note]
        );
      } else {
        await client.query(
          `INSERT INTO officials (
             jurisdiction_id, full_name, role_title, party, website_url,
             governance_note, selection_method, last_synced_at
           )
           VALUES ($1, $2, $3, 'Nonpartisan', $4, $5, 'elected', NOW())`,
          [jurisdictionId, m.fullName, m.roleTitle, m.websiteUrl, note]
        );
      }
      total++;
    }
    console.log(`[MA County Commission] ${jName}: ${members.length} members (${zips.length} ZIPs)`);
  }

  console.log(`MA County Commissioners complete: ${total} members across ${byCounty.size} active counties.`);
}

export async function ingestMaCities(client: Client): Promise<void> {
  let mayorCount = 0;
  let chiefCount = 0;

  for (const c of MA_CITIES) {
    const jName = `City of ${c.city}`;

    // Reuse existing ZIPs if present, otherwise fetch official ZIPs for the MA city
    const existingZipRes = await client.query<{ zip5: string }>(
      `SELECT DISTINCT zjm.zip5
       FROM jurisdictions j
       JOIN zip_jurisdiction_map zjm ON zjm.jurisdiction_id = j.id
       WHERE TRIM(j.state_code) = 'MA'
         AND j.category IN ('mayor', 'police_chief')
         AND j.name = $1
       ORDER BY zjm.zip5`,
      [jName]
    );
    let zips = existingZipRes.rows.map((r) => r.zip5.trim()).filter(Boolean);
    if (zips.length === 0) {
      zips = c.zips && c.zips.length > 0 ? c.zips : await fetchCityZips(c.city);
    }

    if (c.mayor) {
      const mayorJId = await ensureJurisdiction(client, "mayor", jName, zips);
      const existingMayor = await client.query<{ id: number }>(
        `SELECT id FROM officials WHERE jurisdiction_id = $1 ORDER BY id ASC LIMIT 1`,
        [mayorJId]
      );
      const note =
        c.mayorNote ??
        `Chief elected municipal executive of ${jName}, Massachusetts (source: Massachusetts Municipal Association / official city website).`;
      if (existingMayor.rows.length > 0) {
        await client.query(
          `UPDATE officials
           SET full_name = $2,
               role_title = $3,
               website_url = COALESCE($4, website_url),
               governance_note = COALESCE(governance_note, $5),
               selection_method = 'elected',
               last_synced_at = NOW()
           WHERE id = $1`,
          [existingMayor.rows[0].id, c.mayor, `Mayor of ${c.city}`, c.mayorUrl ?? null, note]
        );
      } else {
        await client.query(
          `INSERT INTO officials (
             jurisdiction_id, full_name, role_title, party, website_url,
             governance_note, selection_method, last_synced_at
           )
           VALUES ($1, $2, $3, 'Nonpartisan', $4, $5, 'elected', NOW())`,
          [mayorJId, c.mayor, `Mayor of ${c.city}`, c.mayorUrl ?? null, note]
        );
      }
      mayorCount++;
    }

    if (c.policeChief) {
      const chiefJId = await ensureJurisdiction(client, "police_chief", jName, zips);
      const existingChief = await client.query<{ id: number }>(
        `SELECT id FROM officials WHERE jurisdiction_id = $1 ORDER BY id ASC LIMIT 1`,
        [chiefJId]
      );
      const title = c.policeTitle ?? "Chief of Police";
      const note = `Appointed head of law enforcement for ${jName}, Massachusetts (source: official municipal police portal).`;
      if (existingChief.rows.length > 0) {
        await client.query(
          `UPDATE officials
           SET full_name = $2,
               role_title = $3,
               website_url = COALESCE($4, website_url),
               governance_note = $5,
               selection_method = 'appointed',
               appointed_by = COALESCE(appointed_by, $6),
               last_synced_at = NOW()
           WHERE id = $1`,
          [
            existingChief.rows[0].id,
            c.policeChief,
            `${title}, ${c.city}`,
            c.policeUrl ?? null,
            note,
            `Mayor / City Manager of ${c.city}`,
          ]
        );
      } else {
        await client.query(
          `INSERT INTO officials (
             jurisdiction_id, full_name, role_title, website_url,
             governance_note, selection_method, appointed_by, last_synced_at
           )
           VALUES ($1, $2, $3, $4, $5, 'appointed', $6, NOW())`,
          [
            chiefJId,
            c.policeChief,
            `${title}, ${c.city}`,
            c.policeUrl ?? null,
            note,
            `Mayor / City Manager of ${c.city}`,
          ]
        );
      }
      chiefCount++;
    }

    console.log(
      `[MA City] ${c.city}: mayor=${c.mayor ?? "—"}, police=${c.policeChief ?? "—"} (${zips.length} ZIPs)`
    );
  }

  console.log(`MA Cities complete: ${mayorCount} mayors, ${chiefCount} police chiefs.`);
}

export async function runFullMaLocalBackfill(client: Client): Promise<void> {
  await ingestMaCountySheriffs(client);
  await ingestMaCountyCommissioners(client);
  await ingestMaCities(client);
}
