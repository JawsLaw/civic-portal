import type { Client } from "pg";
import {
  STATE_BY_ABBR,
  ensureJurisdiction,
  ensureUpcomingElection,
  stateOcdPrefix,
} from "./state-fips";

const WIKI_USER_AGENT =
  "CivicLookupPortal/0.1 (https://civic-portal-eta.vercel.app; nonpartisan civic lookup)";

const STATE_NAME_TO_ABBR = new Map<string, string>(
  Array.from(STATE_BY_ABBR.values()).map((s) => [s.name.toLowerCase(), s.abbr])
);

function stripWikiMarkup(raw: string): string {
  let s = raw
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, "")
    .replace(/<ref[^>]*\/>/gi, "");

  for (let i = 0; i < 4; i++) {
    s = s
      .replace(/\{\{(?:efn|note|sfn|cite [a-z]+)[^}]*\}\}/gi, "")
      .replace(/\{\{sortname\|([^|}]+)\|([^|}]+)(?:\|[^}]*)?\}\}/gi, "$1 $2")
      .replace(/\{\{sort\|[^|}]+\|([^}]+)\}\}/gi, "$1")
      .replace(/\{\{(?:nowrap|small|abbr)\|([^|}]+)(?:\|[^}]*)?\}\}/gi, "$1")
      .replace(/\{\{party shading\/[^}]*\}\}/gi, "")
      .replace(/\{\{dts\|[^}]*\}\}/gi, "")
      .replace(/\{\{n\/a(?:\|[^}]*)?\}\}/gi, "");
  }

  return s
    .replace(/\[\[(?:[^|\]]+\|)?([^\]]+)\]\]/g, "$1")
    .replace(/'''?/g, "")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function parseDtsDate(raw: string): string | null {
  const m = raw.match(/\{\{dts\|(?:format=[a-z]+\|)?(\d{4})\|(\d{1,2})\|(\d{1,2})/i);
  if (m) {
    return `${m[1]}-${String(Number(m[2])).padStart(2, "0")}-${String(Number(m[3])).padStart(2, "0")}`;
  }
  const iso = stripWikiMarkup(raw).match(/\b(\d{4}-\d{2}-\d{2})\b/);
  return iso ? iso[1] : null;
}

function parseParty(raw: string): string | null {
  const lower = raw.toLowerCase();
  if (lower.includes("democratic") || lower.includes("democrat") || lower.includes("dfl")) {
    return "Democratic";
  }
  if (lower.includes("republican")) return "Republican";
  if (lower.includes("independent")) return "Independent";
  if (lower.includes("nonpartisan")) return "Nonpartisan";
  return null;
}

function extractUrl(raw: string): string | null {
  const cleaned = raw.replace(/<!--[\s\S]*?-->/g, "");
  const tmpl = cleaned.match(/\{\{(?:url|official website)\s*\|(?:1=)?([^|}\s]+)/i);
  if (tmpl) {
    const v = tmpl[1].trim();
    if (/^https?:\/\//i.test(v)) return v;
    if (/^[a-z0-9.-]+\.[a-z]{2,}/i.test(v)) return `https://${v}`;
  }
  const ext = cleaned.match(/\[(https?:\/\/[^\s\]]+)/i);
  if (ext) return ext[1].trim();
  const bare = cleaned.match(/(https?:\/\/[^\s<>\]|}]+)/i);
  return bare ? bare[1].trim() : null;
}

interface ParsedStateOfficer {
  stateCode: string;
  stateName: string;
  category: "state_treasurer" | "state_auditor";
  fullName: string;
  roleTitle: string;
  party: string | null;
  termStart: string | null;
  selectionMethod: "elected" | "appointed";
  appointedBy: string | null;
  websiteUrl: string | null;
}

function parseWikiTableRows(wikitext: string): { headers: string[]; rows: string[][] } | null {
  const cleaned = wikitext.replace(/<!--[\s\S]*?-->/g, "");
  const tblMatch = cleaned.match(/\{\|[^\n]*wikitable[\s\S]*?\|\}/i);
  if (!tblMatch) return null;

  const blocks = tblMatch[0].split(/\n\|-[^\n]*/);
  let headers: string[] = [];
  const rows: string[][] = [];

  for (const block of blocks) {
    const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
    const hCells: string[] = [];
    const dCells: string[] = [];

    for (const line of lines) {
      if (line.startsWith("{|") || line.startsWith("|+") || line.startsWith("|}")) continue;
      if (line.startsWith("!")) {
        for (const p of line.slice(1).split("!!")) {
          const stripped = p.replace(/^\s*(?:scope|style|class|align|width|rowspan|colspan)[^|]*\|/i, "");
          hCells.push(stripWikiMarkup(stripped).toLowerCase());
        }
      } else if (line.startsWith("|")) {
        for (const p of line.slice(1).split("||")) {
          let cell = p.trim();
          // Skip pure color-swatch cells like `style="background-color:..." |`
          if (/^style\s*=\s*"[^"]*background-color[^"]*"\s*\|\s*$/i.test(cell)) {
            continue;
          }
          if (
            /^(?:style|align|class|scope|rowspan|colspan|data-sort-value)/i.test(cell) ||
            /^\{\{party shading/i.test(cell)
          ) {
            const pipeIdx = cell.indexOf("|");
            if (pipeIdx >= 0) {
              const prefix = cell.slice(0, pipeIdx);
              const rest = cell.slice(pipeIdx + 1).trim();
              cell = /party shading/i.test(prefix) ? `${prefix} ${rest}` : rest;
            }
          }
          dCells.push(cell);
        }
      }
    }

    if (hCells.length >= 3 && headers.length === 0) {
      headers = hCells;
    } else if (dCells.length >= 3 && headers.length > 0) {
      rows.push(dCells);
    }
  }

  return headers.length > 0 ? { headers, rows } : null;
}

async function fetchSecondaryStatewideOfficers(): Promise<ParsedStateOfficer[]> {
  const url =
    "https://en.wikipedia.org/w/api.php?action=query&prop=revisions&rvprop=content&rvslots=main&redirects=1&format=json&titles=State_treasurer|State_auditor";
  const res = await fetch(url, { headers: { "User-Agent": WIKI_USER_AGENT } });
  if (!res.ok) {
    throw new Error(`Wikipedia fetch failed: HTTP ${res.status}`);
  }
  const json = (await res.json()) as {
    query?: {
      pages?: Record<
        string,
        { title: string; revisions?: Array<{ slots?: { main?: { "*": string } } }> }
      >;
    };
  };

  const results: ParsedStateOfficer[] = [];

  for (const page of Object.values(json.query?.pages ?? {})) {
    const text = page.revisions?.[0]?.slots?.main?.["*"];
    if (!text) continue;
    const isTreasurer = /treasurer/i.test(page.title);
    const category: "state_treasurer" | "state_auditor" = isTreasurer
      ? "state_treasurer"
      : "state_auditor";

    const parsed = parseWikiTableRows(text);
    if (!parsed) continue;
    const { headers, rows } = parsed;

    const nameIdx = headers.findIndex((h) => /name|incumbent/i.test(h));
    const stateIdx = headers.findIndex((h) => /^state$/i.test(h));
    const partyIdx = headers.findIndex((h) => /party/i.test(h));
    const startIdx = headers.findIndex((h) => /start|assumed/i.test(h));
    const termEndIdx = headers.findIndex((h) => /term end/i.test(h));
    const modeIdx = headers.findIndex((h) => /mode of election|selection/i.test(h));
    const titleIdx = headers.findIndex((h) => /^title$/i.test(h));
    const webIdx = headers.findIndex((h) => /website/i.test(h));

    if (nameIdx < 0 || stateIdx < 0) continue;

    const seenStates = new Set<string>();
    for (const row of rows) {
      const stateRaw = stripWikiMarkup(row[stateIdx] ?? "");
      const stateCode = STATE_NAME_TO_ABBR.get(stateRaw.toLowerCase());
      if (!stateCode || seenStates.has(stateCode)) continue;
      const stMeta = STATE_BY_ABBR.get(stateCode);
      if (!stMeta) continue;

      const rawName = stripWikiMarkup(row[nameIdx] ?? "")
        .replace(/\b(?:Acting|Interim|Designate)\b/gi, "")
        .replace(/\s*\([^)]*\)\s*/g, " ")
        .replace(/\s+/g, " ")
        .trim();
      if (
        !rawName ||
        rawName.length < 4 ||
        !rawName.includes(" ") ||
        /\b(?:vacant|none|tbd|n\/a)\b/i.test(rawName)
      ) {
        continue;
      }

      const rawTitle = titleIdx >= 0 ? stripWikiMarkup(row[titleIdx] ?? "") : "";
      const cleanTitle =
        rawTitle && rawTitle.length <= 55
          ? rawTitle
          : isTreasurer
            ? "State Treasurer"
            : "State Auditor";
      const roleTitle = cleanTitle.toLowerCase().includes(stMeta.name.toLowerCase())
        ? cleanTitle
        : `${cleanTitle} of ${stMeta.name}`;

      const modeText = `${termEndIdx >= 0 ? stripWikiMarkup(row[termEndIdx] ?? "") : ""} ${
        modeIdx >= 0 ? stripWikiMarkup(row[modeIdx] ?? "") : ""
      }`.toLowerCase();

      const isAppointed =
        /appointed|legislature|general assembly|state senate|board|commission/i.test(modeText) &&
        !/elected by voters|popular/i.test(modeText);

      let appointedBy: string | null = null;
      if (isAppointed) {
        if (/legislature|general assembly|general court/i.test(modeText)) {
          appointedBy = `${stMeta.name} Legislature`;
        } else {
          appointedBy = `Governor of ${stMeta.name}`;
        }
      }

      seenStates.add(stateCode);
      results.push({
        stateCode,
        stateName: stMeta.name,
        category,
        fullName: rawName,
        roleTitle,
        party: partyIdx >= 0 ? parseParty(row[partyIdx] ?? "") : null,
        termStart: startIdx >= 0 ? parseDtsDate(row[startIdx] ?? "") : null,
        selectionMethod: isAppointed ? "appointed" : "elected",
        appointedBy,
        websiteUrl: webIdx >= 0 ? extractUrl(row[webIdx] ?? "") : null,
      });
    }
  }

  return results;
}

export async function ingestScotusJustices(client: Client): Promise<{
  scotusJustices: number;
  zipMappingsAdded: number;
}> {
  const scotusJurId = await ensureJurisdiction(client, {
    level: "federal",
    category: "us_supreme_court",
    stateCode: "US",
    name: "Supreme Court of the United States",
    externalOcdId: "ocd-division/country:us",
  });

  const sharedPhone = "202-479-3000";
  const sharedAddress = "1 First Street NE, Washington, DC 20543";
  const sharedWebsite = "https://www.supremecourt.gov/about/biographies.aspx";
  const sharedContact = "https://www.supremecourt.gov/contact/contactus.aspx";
  const sharedNote =
    "Serves on the Supreme Court of the United States under an Article III lifetime appointment (nominated by the President and confirmed by the U.S. Senate). Decides federal constitutional and statutory questions through written opinions rather than legislative votes.";

  const justices = [
    {
      fullName: "John G. Roberts Jr.",
      roleTitle: "Chief Justice of the United States",
      termStart: "2005-09-29",
      birthDate: "1955-01-27",
      appointedBy: "George W. Bush (Senate confirmed)",
    },
    {
      fullName: "Clarence Thomas",
      roleTitle: "Associate Justice of the Supreme Court",
      termStart: "1991-10-23",
      birthDate: "1948-06-23",
      appointedBy: "George H. W. Bush (Senate confirmed)",
    },
    {
      fullName: "Samuel A. Alito Jr.",
      roleTitle: "Associate Justice of the Supreme Court",
      termStart: "2006-01-31",
      birthDate: "1950-04-01",
      appointedBy: "George W. Bush (Senate confirmed)",
    },
    {
      fullName: "Sonia Sotomayor",
      roleTitle: "Associate Justice of the Supreme Court",
      termStart: "2009-08-08",
      birthDate: "1954-06-25",
      appointedBy: "Barack Obama (Senate confirmed)",
    },
    {
      fullName: "Elena Kagan",
      roleTitle: "Associate Justice of the Supreme Court",
      termStart: "2010-08-07",
      birthDate: "1960-04-28",
      appointedBy: "Barack Obama (Senate confirmed)",
    },
    {
      fullName: "Neil M. Gorsuch",
      roleTitle: "Associate Justice of the Supreme Court",
      termStart: "2017-04-10",
      birthDate: "1967-08-29",
      appointedBy: "Donald Trump (Senate confirmed)",
    },
    {
      fullName: "Brett M. Kavanaugh",
      roleTitle: "Associate Justice of the Supreme Court",
      termStart: "2018-10-06",
      birthDate: "1965-02-12",
      appointedBy: "Donald Trump (Senate confirmed)",
    },
    {
      fullName: "Amy Coney Barrett",
      roleTitle: "Associate Justice of the Supreme Court",
      termStart: "2020-10-27",
      birthDate: "1972-01-28",
      appointedBy: "Donald Trump (Senate confirmed)",
    },
    {
      fullName: "Ketanji Brown Jackson",
      roleTitle: "Associate Justice of the Supreme Court",
      termStart: "2022-06-30",
      birthDate: "1970-09-14",
      appointedBy: "Joe Biden (Senate confirmed)",
    },
  ];

  for (const j of justices) {
    const existing = await client.query<{ id: number }>(
      `SELECT id FROM officials WHERE jurisdiction_id = $1 AND LOWER(full_name) = LOWER($2) LIMIT 1`,
      [scotusJurId, j.fullName]
    );
    if (existing.rows[0]) {
      await client.query(
        `UPDATE officials
         SET role_title = $1, party = NULL, term_start = $2, term_end = NULL,
             birth_date = $3, office_phone = $4, office_address = $5,
             website_url = $6, email_or_form = $7, governance_note = $8,
             selection_method = 'appointed', appointed_by = $9, last_synced_at = NOW()
         WHERE id = $10`,
        [
          j.roleTitle,
          j.termStart,
          j.birthDate,
          sharedPhone,
          sharedAddress,
          sharedWebsite,
          sharedContact,
          sharedNote,
          j.appointedBy,
          Number(existing.rows[0].id),
        ]
      );
    } else {
      await client.query(
        `INSERT INTO officials (
           jurisdiction_id, full_name, role_title, party, term_start, term_end,
           birth_date, office_phone, office_address, website_url, email_or_form,
           governance_note, selection_method, appointed_by, last_synced_at
         ) VALUES ($1,$2,$3,NULL,$4,NULL,$5,$6,$7,$8,$9,$10,'appointed',$11,NOW())`,
        [
          scotusJurId,
          j.fullName,
          j.roleTitle,
          j.termStart,
          j.birthDate,
          sharedPhone,
          sharedAddress,
          sharedWebsite,
          sharedContact,
          sharedNote,
          j.appointedBy,
        ]
      );
    }
  }

  const scotusZips = await client.query(
    `INSERT INTO zip_jurisdiction_map (zip5, jurisdiction_id, is_ambiguous, refinement_hint)
     SELECT DISTINCT z.zip5, $1::int, FALSE, NULL
     FROM (SELECT DISTINCT zip5 FROM zip_jurisdiction_map) z
     WHERE NOT EXISTS (
       SELECT 1 FROM zip_jurisdiction_map existing
       WHERE existing.zip5 = z.zip5 AND existing.jurisdiction_id = $1::int
     )`,
    [scotusJurId]
  );

  const zipMappingsAdded = scotusZips.rowCount ?? 0;
  console.log(
    `✓ Synced Supreme Court of the United States (${justices.length} justices, ${zipMappingsAdded} ZIP mappings added).`
  );
  return { scotusJustices: justices.length, zipMappingsAdded };
}

export async function ingestFederalAndStateOfficers(client: Client): Promise<{
  federalExecutive: number;
  scotusJustices: number;
  treasurers: number;
  auditors: number;
  zipMappingsAdded: number;
}> {
  // 1. President & Vice President of the United States (national executive offices)
  const presJurId = await ensureJurisdiction(client, {
    level: "federal",
    category: "us_president",
    stateCode: "US",
    name: "United States — Executive Branch",
    externalOcdId: "ocd-division/country:us",
  });
  const vpJurId = await ensureJurisdiction(client, {
    level: "federal",
    category: "us_vice_president",
    stateCode: "US",
    name: "United States — Executive Branch",
    externalOcdId: "ocd-division/country:us",
  });

  const federalExecs = [
    {
      jurisdictionId: presJurId,
      fullName: "Donald J. Trump",
      roleTitle: "President of the United States",
      party: "Republican",
      termStart: "2025-01-20",
      termEnd: "2029-01-20",
      birthDate: "1946-06-14",
      officePhone: "202-456-1111",
      officeAddress: "1600 Pennsylvania Ave NW, Washington, DC 20500",
      websiteUrl: "https://www.whitehouse.gov/",
      emailOrForm: "https://www.whitehouse.gov/contact/",
      socialLinks: { twitter: "POTUS", instagram: "potus", facebook: "WhiteHouse", youtube: "@WhiteHouse" },
      governanceNote:
        "Chief executive of the federal government and Commander-in-Chief. Signs or vetoes federal legislation and issues executive orders rather than casting congressional roll-call votes. Ineligible to seek a third term under the 22nd Amendment.",
    },
    {
      jurisdictionId: vpJurId,
      fullName: "JD Vance",
      roleTitle: "Vice President of the United States",
      party: "Republican",
      termStart: "2025-01-20",
      termEnd: "2029-01-20",
      birthDate: "1984-08-02",
      officePhone: "202-456-1111",
      officeAddress: "1600 Pennsylvania Ave NW, Washington, DC 20500",
      websiteUrl: "https://www.whitehouse.gov/",
      emailOrForm: "https://www.whitehouse.gov/contact/",
      socialLinks: { twitter: "VP", instagram: "vp", facebook: "WhiteHouse" },
      governanceNote:
        "Second-highest executive officer of the United States and President of the U.S. Senate (casting tie-breaking votes in the Senate when evenly divided).",
    },
  ];

  for (const exec of federalExecs) {
    const existing = await client.query<{ id: number }>(
      `SELECT id FROM officials WHERE jurisdiction_id = $1 AND LOWER(full_name) = LOWER($2) LIMIT 1`,
      [exec.jurisdictionId, exec.fullName]
    );
    let officialId: number;
    if (existing.rows[0]) {
      officialId = Number(existing.rows[0].id);
      await client.query(
        `UPDATE officials
         SET role_title = $1, party = $2, term_start = $3, term_end = $4,
             birth_date = $5, office_phone = $6, office_address = $7,
             website_url = $8, email_or_form = $9, social_links = $10::jsonb,
             governance_note = $11, selection_method = 'elected', last_synced_at = NOW()
         WHERE id = $12`,
        [
          exec.roleTitle, exec.party, exec.termStart, exec.termEnd,
          exec.birthDate, exec.officePhone, exec.officeAddress,
          exec.websiteUrl, exec.emailOrForm, JSON.stringify(exec.socialLinks),
          exec.governanceNote, officialId,
        ]
      );
    } else {
      const ins = await client.query<{ id: number }>(
        `INSERT INTO officials (
           jurisdiction_id, full_name, role_title, party, term_start, term_end,
           birth_date, office_phone, office_address, website_url, email_or_form,
           social_links, governance_note, selection_method, last_synced_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb,$13,'elected',NOW())
         RETURNING id`,
        [
          exec.jurisdictionId, exec.fullName, exec.roleTitle, exec.party,
          exec.termStart, exec.termEnd, exec.birthDate, exec.officePhone,
          exec.officeAddress, exec.websiteUrl, exec.emailOrForm,
          JSON.stringify(exec.socialLinks), exec.governanceNote,
        ]
      );
      officialId = Number(ins.rows[0].id);
    }

    await ensureUpcomingElection(client, {
      jurisdictionId: exec.jurisdictionId,
      officialId,
      electionDate: "2028-11-07",
      electionType: "general",
      status: "projected",
    });
  }

  // 2. Secondary Statewide Officers (State Treasurers & State Auditors/Comptrollers)
  console.log("Fetching 50-state Treasurers and Auditors from Wikipedia...");
  const stateOfficers = await fetchSecondaryStatewideOfficers();
  let treasurers = 0;
  let auditors = 0;

  for (const off of stateOfficers) {
    const stMeta = STATE_BY_ABBR.get(off.stateCode);
    if (!stMeta) continue;
    const officeTypeLabel =
      off.category === "state_treasurer" ? "State Treasurer" : "State Auditor / Comptroller";

    const jurisdictionId = await ensureJurisdiction(client, {
      level: "state",
      category: off.category,
      stateCode: off.stateCode,
      name: `State of ${off.stateName} — ${officeTypeLabel}`,
      externalOcdId: stateOcdPrefix(off.stateCode),
    });

    const governanceNote =
      off.category === "state_treasurer"
        ? `Chief financial / treasury officer for ${off.stateName}, overseeing state funds, investments, debt management, and unclaimed property.${
            off.appointedBy ? ` Selected by ${off.appointedBy}.` : ""
          }`
        : `Chief financial watchdog / auditor for ${off.stateName}, conducting independent audits of state agencies and public spending.${
            off.appointedBy ? ` Selected by ${off.appointedBy}.` : ""
          }`;

    const existing = await client.query<{ id: number }>(
      `SELECT id FROM officials WHERE jurisdiction_id = $1 AND LOWER(full_name) = LOWER($2) LIMIT 1`,
      [jurisdictionId, off.fullName]
    );
    let officialId: number;
    if (existing.rows[0]) {
      officialId = Number(existing.rows[0].id);
      await client.query(
        `UPDATE officials
         SET role_title = $1, party = COALESCE($2, party), term_start = COALESCE($3, term_start),
             website_url = COALESCE($4, website_url), governance_note = $5,
             selection_method = $6, appointed_by = $7, last_synced_at = NOW()
         WHERE id = $8`,
        [
          off.roleTitle, off.party, off.termStart, off.websiteUrl,
          governanceNote, off.selectionMethod, off.appointedBy, officialId,
        ]
      );
    } else {
      const ins = await client.query<{ id: number }>(
        `INSERT INTO officials (
           jurisdiction_id, full_name, role_title, party, term_start,
           website_url, governance_note, selection_method, appointed_by, last_synced_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,NOW())
         RETURNING id`,
        [
          jurisdictionId, off.fullName, off.roleTitle, off.party,
          off.termStart, off.websiteUrl, governanceNote,
          off.selectionMethod, off.appointedBy,
        ]
      );
      officialId = Number(ins.rows[0].id);
    }

    if (off.selectionMethod === "elected") {
      await ensureUpcomingElection(client, {
        jurisdictionId,
        officialId,
        electionDate: stMeta.nextGovElection,
        electionType: "general",
        status: "projected",
      });
    }

    if (off.category === "state_treasurer") treasurers++;
    else auditors++;
  }

  // 3. Clone all distinct ZIPs onto President & Vice President, and Governor ZIPs onto State Treasurers & Auditors
  const fedZips = await client.query(
    `INSERT INTO zip_jurisdiction_map (zip5, jurisdiction_id, is_ambiguous, refinement_hint)
     SELECT DISTINCT z.zip5, j.id, FALSE, NULL
     FROM (SELECT DISTINCT zip5 FROM zip_jurisdiction_map) z
     CROSS JOIN jurisdictions j
     WHERE j.id IN ($1, $2)
       AND NOT EXISTS (
         SELECT 1 FROM zip_jurisdiction_map existing
         WHERE existing.zip5 = z.zip5 AND existing.jurisdiction_id = j.id
       )`,
    [presJurId, vpJurId]
  );

  const stateZips = await client.query(
    `INSERT INTO zip_jurisdiction_map (zip5, jurisdiction_id, is_ambiguous, refinement_hint)
     SELECT DISTINCT z.zip5, off_j.id, FALSE, NULL
     FROM zip_jurisdiction_map z
     JOIN jurisdictions gov_j
       ON gov_j.id = z.jurisdiction_id
      AND gov_j.category = 'governor'
     JOIN jurisdictions off_j
       ON TRIM(off_j.state_code) = TRIM(gov_j.state_code)
      AND off_j.category IN ('state_treasurer', 'state_auditor')
     WHERE NOT EXISTS (
       SELECT 1 FROM zip_jurisdiction_map existing
       WHERE existing.zip5 = z.zip5 AND existing.jurisdiction_id = off_j.id
     )`
  );

  const scotusResult = await ingestScotusJustices(client);

  const zipMappingsAdded =
    (fedZips.rowCount ?? 0) +
    (stateZips.rowCount ?? 0) +
    scotusResult.zipMappingsAdded;
  console.log(
    `✓ Synced President/VP (2), SCOTUS (${scotusResult.scotusJustices}), ${treasurers} State Treasurers, ${auditors} State Auditors (${zipMappingsAdded} ZIP mappings added).`
  );

  return {
    federalExecutive: 2,
    scotusJustices: scotusResult.scotusJustices,
    treasurers,
    auditors,
    zipMappingsAdded,
  };
}
