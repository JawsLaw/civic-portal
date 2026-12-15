import { gunzipSync } from "node:zlib";
import type { Client } from "pg";
import {
  STATE_BY_ABBR,
  ensureJurisdiction,
  ensureUpcomingElection,
  stateOcdPrefix,
} from "./state-fips";

const OPENSTATES_TARBALL_URL =
  "https://codeload.github.com/openstates/people/tar.gz/refs/heads/main";

type ExecCategory =
  | "attorney_general"
  | "secretary_of_state"
  | "lieutenant_governor";

interface ParsedExecRole {
  type: string;
  startDate: string | null;
  endDate: string | null;
}

interface ParsedExecYaml {
  stateCode: string;
  name: string;
  party: string | null;
  birthDate: string | null;
  officePhone: string | null;
  email: string | null;
  websiteUrl: string | null;
  roles: ParsedExecRole[];
}

// States where Attorney General is appointed rather than popularly elected
const APPOINTED_AG_STATES: Record<string, string> = {
  AK: "Governor of Alaska",
  HI: "Governor of Hawaii",
  ME: "Maine Legislature",
  NH: "Governor of New Hampshire",
  NJ: "Governor of New Jersey",
  TN: "Tennessee Supreme Court",
  WY: "Governor of Wyoming",
};

// States where Secretary of State is appointed / legislature-selected rather than popularly elected
const APPOINTED_SOS_STATES: Record<string, string> = {
  DE: "Governor of Delaware",
  FL: "Governor of Florida",
  ME: "Maine Legislature",
  MD: "Governor of Maryland",
  NH: "New Hampshire General Court",
  NJ: "Governor of New Jersey",
  NY: "Governor of New York",
  OK: "Governor of Oklahoma",
  PA: "Governor of Pennsylvania",
  TN: "Tennessee General Assembly",
  TX: "Governor of Texas",
  VA: "Governor of Virginia",
};

function normalizeYamlScalar(raw: string): string {
  const trimmed = raw.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function normalizeIsoDate(raw: string | null): string | null {
  if (!raw) return null;
  const cleaned = normalizeYamlScalar(raw);
  if (/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) return cleaned;
  if (/^\d{4}-\d{2}$/.test(cleaned)) return `${cleaned}-01`;
  return null;
}

function normalizeParty(raw: string | null): string | null {
  if (!raw) return null;
  const lower = raw.toLowerCase();
  if (lower.includes("democrat") || lower === "dfl") return "Democratic";
  if (lower.includes("republican")) return "Republican";
  if (lower.includes("independent")) return "Independent";
  if (lower.includes("nonpartisan")) return "Nonpartisan";
  return raw.trim();
}

function mapExecRoleType(rawType: string): ExecCategory | null {
  const t = rawType.toLowerCase().trim();
  if (t === "attorney general") return "attorney_general";
  if (t === "secretary of state") return "secretary_of_state";
  if (t === "lt_governor" || t === "lieutenant governor") {
    return "lieutenant_governor";
  }
  return null;
}

function parseExecYaml(content: string, stateCode: string): ParsedExecYaml | null {
  const lines = content.split(/\r?\n/);
  let name = "";
  let birthDate: string | null = null;
  let email: string | null = null;
  let websiteUrl: string | null = null;
  let party: string | null = null;

  const roles: ParsedExecRole[] = [];
  const offices: Array<{ classification: string; voice: string | null }> = [];

  let section: "none" | "roles" | "offices" | "links" | "party" = "none";
  let currentRole: ParsedExecRole | null = null;
  let currentOffice: { classification: string; voice: string | null } | null = null;

  for (const line of lines) {
    if (!line || line.startsWith("#")) continue;

    if (!/^\s/.test(line) && !line.startsWith("-")) {
      if (section === "roles" && currentRole) {
        roles.push(currentRole);
        currentRole = null;
      }
      if (section === "offices" && currentOffice) {
        offices.push(currentOffice);
        currentOffice = null;
      }
      section = "none";

      if (line.startsWith("name:")) {
        name = normalizeYamlScalar(line.slice(5));
      } else if (line.startsWith("birth_date:")) {
        birthDate = normalizeIsoDate(line.slice(11));
      } else if (line.startsWith("email:")) {
        const val = normalizeYamlScalar(line.slice(6));
        if (val.includes("@")) email = val;
      } else if (line.startsWith("roles:")) {
        section = "roles";
      } else if (line.startsWith("offices:")) {
        section = "offices";
      } else if (line.startsWith("links:")) {
        section = "links";
      } else if (line.startsWith("party:")) {
        section = "party";
      }
      continue;
    }

    if (section === "party" && !party) {
      const m = line.match(/^\s*(?:-\s+)?name:\s*(.*)$/);
      if (m) party = normalizeParty(normalizeYamlScalar(m[1]));
    } else if (section === "roles") {
      const itemMatch = line.match(/^\s*-\s+([a-z_]+):\s*(.*)$/);
      if (itemMatch) {
        if (currentRole) roles.push(currentRole);
        currentRole = { type: "", startDate: null, endDate: null };
        const key = itemMatch[1];
        const val = normalizeYamlScalar(itemMatch[2]);
        if (key === "type") currentRole.type = val.toLowerCase();
        else if (key === "start_date") currentRole.startDate = normalizeIsoDate(val);
        else if (key === "end_date") currentRole.endDate = normalizeIsoDate(val);
        continue;
      }
      const propMatch = line.match(/^\s+([a-z_]+):\s*(.*)$/);
      if (propMatch && currentRole) {
        const key = propMatch[1];
        const val = normalizeYamlScalar(propMatch[2]);
        if (key === "type") currentRole.type = val.toLowerCase();
        else if (key === "start_date") currentRole.startDate = normalizeIsoDate(val);
        else if (key === "end_date") currentRole.endDate = normalizeIsoDate(val);
      }
    } else if (section === "offices") {
      const itemMatch = line.match(/^\s*-\s+([a-z_]+):\s*(.*)$/);
      if (itemMatch) {
        if (currentOffice) offices.push(currentOffice);
        currentOffice = { classification: "", voice: null };
        const key = itemMatch[1];
        const val = normalizeYamlScalar(itemMatch[2]);
        if (key === "classification") currentOffice.classification = val.toLowerCase();
        else if (key === "voice" && val) currentOffice.voice = val;
        continue;
      }
      const propMatch = line.match(/^\s+([a-z_]+):\s*(.*)$/);
      if (propMatch && currentOffice) {
        const key = propMatch[1];
        const val = normalizeYamlScalar(propMatch[2]);
        if (key === "classification") currentOffice.classification = val.toLowerCase();
        else if (key === "voice" && val) currentOffice.voice = val;
      }
    } else if (section === "links" && !websiteUrl) {
      const urlMatch = line.match(/^\s*(?:-\s+)?url:\s*(.*)$/);
      if (urlMatch) {
        const val = normalizeYamlScalar(urlMatch[1]);
        if (/^https?:\/\//i.test(val)) websiteUrl = val;
      }
    }
  }

  if (section === "roles" && currentRole) roles.push(currentRole);
  if (section === "offices" && currentOffice) offices.push(currentOffice);
  if (!name) return null;

  const validOffices = offices.filter(
    (o) => o.voice && o.voice.replace(/\D/g, "").length >= 7
  );
  const capitolOffice = validOffices.find((o) =>
    o.classification.includes("capitol")
  );
  const officePhone = (capitolOffice ?? validOffices[0])?.voice ?? null;

  return {
    stateCode,
    name,
    party,
    birthDate,
    officePhone,
    email,
    websiteUrl,
    roles,
  };
}

function* iterateExecutiveYamlFiles(
  tarBuf: Buffer
): Generator<{ stateCode: string; content: string }> {
  let offset = 0;
  let paxPath: string | null = null;

  while (offset + 512 <= tarBuf.length) {
    const header = tarBuf.subarray(offset, offset + 512);
    let allZero = true;
    for (let i = 0; i < 512; i++) {
      if (header[i] !== 0) {
        allZero = false;
        break;
      }
    }
    if (allZero) break;

    const nameRaw = header.subarray(0, 100).toString("utf8").replace(/\0.*$/, "");
    const prefixRaw = header.subarray(345, 500).toString("utf8").replace(/\0.*$/, "");
    const sizeOctal = header.subarray(124, 136).toString("utf8").replace(/\0.*$/, "").trim();
    const typeFlag = String.fromCharCode(header[156]);
    const fileSize = Number.parseInt(sizeOctal || "0", 8) || 0;

    offset += 512;
    const dataStart = offset;
    const dataEnd = dataStart + fileSize;
    offset += Math.ceil(fileSize / 512) * 512;

    if (typeFlag === "x") {
      const paxText = tarBuf.subarray(dataStart, dataEnd).toString("utf8");
      const m = paxText.match(/\d+\s+path=([^\n]+)/);
      if (m) paxPath = m[1].trim();
      continue;
    }

    const fullPath = paxPath ?? (prefixRaw ? `${prefixRaw}/${nameRaw}` : nameRaw);
    paxPath = null;

    if (typeFlag === "0" || typeFlag === "\0") {
      const match = fullPath.match(/\/data\/([a-z]{2})\/executive\/[^/]+\.yml$/i);
      if (match) {
        yield {
          stateCode: match[1].toUpperCase(),
          content: tarBuf.subarray(dataStart, dataEnd).toString("utf8"),
        };
      }
    }
  }
}

function novemberElectionDate(year: number): string {
  const nov1 = new Date(Date.UTC(year, 10, 1));
  const dow = nov1.getUTCDay();
  const firstMonday = dow <= 1 ? 1 + (1 - dow) : 1 + (8 - dow);
  const electionDay = firstMonday + 1;
  return `${year}-11-${String(electionDay).padStart(2, "0")}`;
}

function deriveNextElectionDate(
  termEnd: string | null,
  fallbackDate: string
): string {
  if (termEnd && /^\d{4}-\d{2}-\d{2}$/.test(termEnd)) {
    const endYear = Number.parseInt(termEnd.slice(0, 4), 10);
    const endMonth = Number.parseInt(termEnd.slice(5, 7), 10);
    // Term ending in Jan/Feb -> general election is November of the previous year
    const candidateYear = endMonth <= 3 ? endYear - 1 : endYear;
    if (candidateYear >= 2027 && candidateYear <= 2032) {
      return novemberElectionDate(candidateYear);
    }
  }
  return fallbackDate;
}

function getOfficeMeta(category: ExecCategory, stateName: string, stateCode: string): {
  jurisdictionName: string;
  roleTitle: string;
  selectionMethod: "elected" | "appointed";
  appointedBy: string | null;
  governanceNote: string;
} {
  if (category === "attorney_general") {
    const appointer = APPOINTED_AG_STATES[stateCode] ?? null;
    return {
      jurisdictionName: `State of ${stateName} — Attorney General`,
      roleTitle: `Attorney General of ${stateName}`,
      selectionMethod: appointer ? "appointed" : "elected",
      appointedBy: appointer,
      governanceNote: appointer
        ? `The Attorney General serves as ${stateName}'s chief legal officer rather than a legislative roll-call voter, overseeing state litigation, consumer protection, and legal opinions. This office is selected by the ${appointer}.`
        : `The Attorney General serves as ${stateName}'s elected chief legal officer rather than a legislative roll-call voter, overseeing state litigation, consumer protection, and official legal opinions.`,
    };
  }

  if (category === "secretary_of_state") {
    const appointer = APPOINTED_SOS_STATES[stateCode] ?? null;
    return {
      jurisdictionName: `State of ${stateName} — Secretary of State`,
      roleTitle: `Secretary of State of ${stateName}`,
      selectionMethod: appointer ? "appointed" : "elected",
      appointedBy: appointer,
      governanceNote: appointer
        ? `The Secretary of State serves as a statewide executive officer rather than a legislative roll-call voter, typically overseeing election administration, business registries, and official public records. This office is selected by the ${appointer}.`
        : `The Secretary of State serves as an elected statewide executive officer rather than a legislative roll-call voter, typically overseeing election administration, business filings, and official public records.`,
    };
  }

  return {
    jurisdictionName: `State of ${stateName} — Lieutenant Governor`,
    roleTitle: `Lieutenant Governor of ${stateName}`,
    selectionMethod: "elected",
    appointedBy: null,
    governanceNote: `The Lieutenant Governor serves as ${stateName}'s second-highest executive officer (and in many states presides over the State Senate with tie-breaking authority) rather than a regular legislative roll-call voter.`,
  };
}

export async function ingestStatewideExecutives(
  client: Client
): Promise<{
  attorneysGeneral: number;
  secretariesOfState: number;
  lieutenantGovernors: number;
  zipMappingsAdded: number;
}> {
  console.log(`Downloading OpenStates people archive from ${OPENSTATES_TARBALL_URL}...`);
  const res = await fetch(OPENSTATES_TARBALL_URL, {
    headers: { "User-Agent": "civic-portal-prealpha-ingest/0.1" },
  });
  if (!res.ok) {
    throw new Error(`OpenStates tarball download failed: HTTP ${res.status}`);
  }
  const tarBuf = gunzipSync(Buffer.from(await res.arrayBuffer()));
  const todayIso = new Date().toISOString().slice(0, 10);

  // Pick the active executive per (stateCode, category)
  const bestBySeat = new Map<
    string,
    {
      stateCode: string;
      category: ExecCategory;
      person: ParsedExecYaml;
      termStart: string | null;
      termEnd: string | null;
    }
  >();

  for (const file of iterateExecutiveYamlFiles(tarBuf)) {
    if (!STATE_BY_ABBR.has(file.stateCode)) continue;
    const parsed = parseExecYaml(file.content, file.stateCode);
    if (!parsed) continue;

    for (const role of parsed.roles) {
      const cat = mapExecRoleType(role.type);
      if (!cat) continue;
      // Only active roles (no end_date or end_date >= today)
      if (role.endDate && role.endDate < todayIso) continue;

      const key = `${file.stateCode}|${cat}`;
      const existing = bestBySeat.get(key);
      // Prefer the entry with the latest start_date
      if (
        !existing ||
        (role.startDate ?? "") > (existing.termStart ?? "")
      ) {
        bestBySeat.set(key, {
          stateCode: file.stateCode,
          category: cat,
          person: parsed,
          termStart: role.startDate,
          termEnd: role.endDate && role.endDate >= todayIso ? role.endDate : null,
        });
      }
    }
  }

  let attorneysGeneral = 0;
  let secretariesOfState = 0;
  let lieutenantGovernors = 0;

  for (const item of bestBySeat.values()) {
    const stMeta = STATE_BY_ABBR.get(item.stateCode);
    if (!stMeta) continue;
    const meta = getOfficeMeta(item.category, stMeta.name, item.stateCode);

    const jurisdictionId = await ensureJurisdiction(client, {
      level: "state",
      category: item.category,
      stateCode: item.stateCode,
      name: meta.jurisdictionName,
      externalOcdId: stateOcdPrefix(item.stateCode),
    });

    // Upsert official into this statewide executive seat
    const existingOff = await client.query<{ id: number }>(
      `SELECT id FROM officials
       WHERE jurisdiction_id = $1 AND LOWER(full_name) = LOWER($2)
       LIMIT 1`,
      [jurisdictionId, item.person.name]
    );

    let officialId: number;
    if (existingOff.rows[0]) {
      officialId = Number(existingOff.rows[0].id);
      await client.query(
        `UPDATE officials
         SET role_title = $1,
             party = COALESCE($2, party),
             term_start = COALESCE($3, term_start),
             term_end = COALESCE($4, term_end),
             office_phone = COALESCE($5, office_phone),
             website_url = COALESCE($6, website_url),
             email_or_form = COALESCE($7, email_or_form),
             governance_note = $8,
             selection_method = $9,
             appointed_by = $10,
             birth_date = COALESCE($11, birth_date),
             last_synced_at = NOW()
         WHERE id = $12`,
        [
          meta.roleTitle,
          item.person.party,
          item.termStart,
          item.termEnd,
          item.person.officePhone,
          item.person.websiteUrl,
          item.person.email ?? item.person.websiteUrl,
          meta.governanceNote,
          meta.selectionMethod,
          meta.appointedBy,
          item.person.birthDate,
          officialId,
        ]
      );
    } else {
      const ins = await client.query<{ id: number }>(
        `INSERT INTO officials (
           jurisdiction_id, full_name, role_title, party, term_start, term_end,
           office_phone, website_url, email_or_form, governance_note,
           selection_method, appointed_by, birth_date, last_synced_at
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, NOW())
         RETURNING id`,
        [
          jurisdictionId,
          item.person.name,
          meta.roleTitle,
          item.person.party,
          item.termStart,
          item.termEnd,
          item.person.officePhone,
          item.person.websiteUrl,
          item.person.email ?? item.person.websiteUrl,
          meta.governanceNote,
          meta.selectionMethod,
          meta.appointedBy,
          item.person.birthDate,
        ]
      );
      officialId = Number(ins.rows[0].id);
    }

    // Add projected upcoming election for popularly elected seats only
    if (meta.selectionMethod === "elected") {
      const nextDate = deriveNextElectionDate(
        item.termEnd,
        stMeta.nextGovElection
      );
      await ensureUpcomingElection(client, {
        jurisdictionId,
        officialId,
        electionDate: nextDate,
        electionType: "general",
        status: "projected",
      });
    }

    if (item.category === "attorney_general") attorneysGeneral++;
    else if (item.category === "secretary_of_state") secretariesOfState++;
    else lieutenantGovernors++;
  }

  // Clone every ZIP mapping from each state's governor jurisdiction onto the new statewide executive jurisdictions
  const zipRes = await client.query(
    `INSERT INTO zip_jurisdiction_map (zip5, jurisdiction_id, is_ambiguous, refinement_hint)
     SELECT DISTINCT z.zip5, exec_j.id, FALSE, NULL
     FROM zip_jurisdiction_map z
     JOIN jurisdictions gov_j
       ON gov_j.id = z.jurisdiction_id
      AND gov_j.category = 'governor'
     JOIN jurisdictions exec_j
       ON TRIM(exec_j.state_code) = TRIM(gov_j.state_code)
      AND exec_j.category IN ('attorney_general', 'secretary_of_state', 'lieutenant_governor')
     WHERE NOT EXISTS (
       SELECT 1 FROM zip_jurisdiction_map existing
       WHERE existing.zip5 = z.zip5
         AND existing.jurisdiction_id = exec_j.id
     )`
  );

  const zipMappingsAdded = zipRes.rowCount ?? 0;
  console.log(
    `✓ Synced statewide executives: ${attorneysGeneral} Attorneys General, ${secretariesOfState} Secretaries of State, ${lieutenantGovernors} Lieutenant Governors (${zipMappingsAdded} ZIP mappings added).`
  );

  return {
    attorneysGeneral,
    secretariesOfState,
    lieutenantGovernors,
    zipMappingsAdded,
  };
}
