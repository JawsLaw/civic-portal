import { gunzipSync } from "node:zlib";
import type { Client } from "pg";

const OPENSTATES_TARBALL_URL =
  "https://codeload.github.com/openstates/people/tar.gz/refs/heads/main";

interface ParsedRole {
  type: string;
  district: string | null;
  startDate: string | null;
  endDate: string | null;
}

interface ParsedPersonYaml {
  stateCode: string;
  folder: "legislature" | "executive" | "municipalities";
  name: string;
  birthDate: string | null;
  officePhone: string | null;
  email: string | null;
  websiteUrl: string | null;
  roles: ParsedRole[];
}

function normalizeNameKey(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\b(jr|sr|ii|iii|iv|v)\b\.?/g, "")
    .replace(/[^a-z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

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
  // Full YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) {
    const year = Number(cleaned.slice(0, 4));
    const month = Number(cleaned.slice(5, 7));
    const day = Number(cleaned.slice(8, 10));
    if (year >= 1900 && year <= 2040 && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return cleaned;
    }
    return null;
  }
  // YYYY-MM -> YYYY-MM-01 (formatMonthYear renders exact "Mon YYYY")
  if (/^\d{4}-\d{2}$/.test(cleaned)) {
    const year = Number(cleaned.slice(0, 4));
    const month = Number(cleaned.slice(5, 7));
    if (year >= 1900 && year <= 2040 && month >= 1 && month <= 12) {
      return `${cleaned}-01`;
    }
  }
  return null;
}

function parseOpenStatesYaml(
  content: string,
  stateCode: string,
  folder: "legislature" | "executive" | "municipalities"
): ParsedPersonYaml | null {
  const lines = content.split(/\r?\n/);
  let name = "";
  let birthDate: string | null = null;
  let email: string | null = null;
  let websiteUrl: string | null = null;
  const roles: ParsedRole[] = [];
  const offices: Array<{ classification: string; voice: string | null }> = [];

  let section: "none" | "roles" | "offices" | "links" = "none";
  let currentRole: ParsedRole | null = null;
  let currentOffice: { classification: string; voice: string | null } | null = null;

  for (const line of lines) {
    if (!line || line.startsWith("#")) continue;

    // Top-level key (no leading whitespace and not a YAML sequence item "- ...")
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
      }
      continue;
    }

    if (section === "roles") {
      const itemMatch = line.match(/^\s*-\s+([a-z_]+):\s*(.*)$/);
      if (itemMatch) {
        if (currentRole) roles.push(currentRole);
        currentRole = {
          type: "",
          district: null,
          startDate: null,
          endDate: null,
        };
        const key = itemMatch[1];
        const val = normalizeYamlScalar(itemMatch[2]);
        if (key === "type") currentRole.type = val.toLowerCase();
        else if (key === "district") currentRole.district = val || null;
        else if (key === "start_date") currentRole.startDate = normalizeIsoDate(val);
        else if (key === "end_date") currentRole.endDate = normalizeIsoDate(val);
        continue;
      }

      const propMatch = line.match(/^\s+([a-z_]+):\s*(.*)$/);
      if (propMatch && currentRole) {
        const key = propMatch[1];
        const val = normalizeYamlScalar(propMatch[2]);
        if (key === "type") currentRole.type = val.toLowerCase();
        else if (key === "district") currentRole.district = val || null;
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

  if (section === "roles" && currentRole) {
    roles.push(currentRole);
  }
  if (section === "offices" && currentOffice) {
    offices.push(currentOffice);
  }

  if (!name) return null;

  // Prefer capitol office phone, then any office phone with digits
  const validOffices = offices.filter(
    (o) => o.voice && o.voice.replace(/\D/g, "").length >= 7
  );
  const capitolOffice = validOffices.find((o) =>
    o.classification.includes("capitol")
  );
  const officePhone = (capitolOffice ?? validOffices[0])?.voice ?? null;

  return { stateCode, folder, name, birthDate, officePhone, email, websiteUrl, roles };
}

function mapRoleTypeToCategory(
  roleType: string,
  folder: "legislature" | "executive" | "municipalities"
): string | null {
  if (roleType === "upper" || roleType === "legislature") return "state_senate";
  if (roleType === "lower") return "state_house";
  if (roleType === "governor") return "governor";
  if (roleType === "mayor" || folder === "municipalities") return "mayor";
  return null;
}

/**
 * Selects the best current/most recent term window for an official in a given category.
 * If an official has multiple consecutive roles in the same chamber/district with an active
 * latest role (no end_date or future end_date), we take the active role's start_date & end_date.
 */
function pickTermDatesForCategory(
  roles: ParsedRole[],
  targetCategory: string,
  folder: "legislature" | "executive" | "municipalities",
  todayIso: string
): { termStart: string | null; termEnd: string | null } {
  const matching = roles.filter(
    (r) => mapRoleTypeToCategory(r.type, folder) === targetCategory
  );
  if (matching.length === 0) return { termStart: null, termEnd: null };

  // Prefer active roles (no endDate or endDate >= todayIso)
  const active = matching.filter((r) => !r.endDate || r.endDate >= todayIso);
  const pool = active.length > 0 ? active : matching;

  // Pick the role with the latest startDate (falling back to first with startDate)
  const sorted = [...pool].sort((a, b) =>
    (b.startDate ?? "").localeCompare(a.startDate ?? "")
  );
  const current = sorted[0];
  let termStart = current.startDate;
  const termEnd = current.endDate && current.endDate >= todayIso ? current.endDate : null;

  // If the current role lacks startDate, fall back to earliest dated role in same chamber
  if (!termStart) {
    const dated = matching
      .filter((r) => Boolean(r.startDate))
      .sort((a, b) => (b.startDate ?? "").localeCompare(a.startDate ?? ""));
    termStart = dated[0]?.startDate ?? null;
  }

  return { termStart, termEnd };
}

/**
 * Iterates regular files inside an uncompressed POSIX/USTAR tar buffer in memory.
 */
function* iterateTarFiles(
  tarBuf: Buffer
): Generator<{ path: string; content: string }> {
  let offset = 0;
  let paxPath: string | null = null;

  while (offset + 512 <= tarBuf.length) {
    const header = tarBuf.subarray(offset, offset + 512);
    // End of archive is two zero blocks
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
    const paddedSize = Math.ceil(fileSize / 512) * 512;
    offset += paddedSize;

    // PAX extended header ('x') may specify long path
    if (typeFlag === "x") {
      const paxText = tarBuf.subarray(dataStart, dataEnd).toString("utf8");
      const m = paxText.match(/\d+\s+path=([^\n]+)/);
      if (m) paxPath = m[1].trim();
      continue;
    }

    const fullPath = paxPath ?? (prefixRaw ? `${prefixRaw}/${nameRaw}` : nameRaw);
    paxPath = null;

    if (typeFlag === "0" || typeFlag === "\0") {
      if (
        fullPath.endsWith(".yml") &&
        /\/data\/[a-z]{2}\/(legislature|executive|municipalities)\/[^/]+\.yml$/i.test(
          fullPath
        )
      ) {
        yield {
          path: fullPath,
          content: tarBuf.subarray(dataStart, dataEnd).toString("utf8"),
        };
      }
    }
  }
}

export async function ingestOpenStatesTermDates(
  client: Client
): Promise<{
  yamlParsed: number;
  termsUpdated: number;
  phonesUpdated: number;
  birthsUpdated: number;
}> {
  console.log(`Downloading OpenStates people archive from ${OPENSTATES_TARBALL_URL}...`);
  const res = await fetch(OPENSTATES_TARBALL_URL, {
    headers: {
      "User-Agent": "civic-portal-prealpha-ingest/0.1 (nonpartisan civic directory)",
    },
  });
  if (!res.ok) {
    throw new Error(`OpenStates tarball download failed: HTTP ${res.status}`);
  }

  const gzBuf = Buffer.from(await res.arrayBuffer());
  console.log(
    `Downloaded ${(gzBuf.length / (1024 * 1024)).toFixed(1)} MB gzipped; decompressing...`
  );
  const tarBuf = gunzipSync(gzBuf);
  console.log(`Decompressed ${(tarBuf.length / (1024 * 1024)).toFixed(1)} MB tar archive; parsing YAMLs...`);

  const todayIso = new Date().toISOString().slice(0, 10);

  interface IndexedRecord {
    termStart: string | null;
    termEnd: string | null;
    birthDate: string | null;
    officePhone: string | null;
    email: string | null;
    websiteUrl: string | null;
  }

  // Index parsed YAML records by `${stateCode}|${category}|${normName}`
  const byKey = new Map<string, IndexedRecord>();
  // Also fallback index by `${stateCode}|${normName}` for cross-folder matches
  const byStateName = new Map<string, IndexedRecord>();

  let yamlParsed = 0;

  for (const file of iterateTarFiles(tarBuf)) {
    const match = file.path.match(
      /\/data\/([a-z]{2})\/(legislature|executive|municipalities)\/[^/]+\.yml$/i
    );
    if (!match) continue;
    const stateCode = match[1].toUpperCase();
    const folder = match[2].toLowerCase() as
      | "legislature"
      | "executive"
      | "municipalities";

    const parsed = parseOpenStatesYaml(file.content, stateCode, folder);
    if (!parsed) continue;
    yamlParsed++;

    const normName = normalizeNameKey(parsed.name);
    if (!normName) continue;

    const categories = new Set<string>();
    for (const r of parsed.roles) {
      const cat = mapRoleTypeToCategory(r.type, folder);
      if (cat) categories.add(cat);
    }

    for (const cat of categories) {
      const dates = pickTermDatesForCategory(parsed.roles, cat, folder, todayIso);
      if (
        !dates.termStart &&
        !dates.termEnd &&
        !parsed.birthDate &&
        !parsed.officePhone &&
        !parsed.email
      ) {
        continue;
      }
      const key = `${stateCode}|${cat}|${normName}`;
      const existing = byKey.get(key);
      byKey.set(key, {
        termStart: existing?.termStart ?? dates.termStart ?? null,
        termEnd: existing?.termEnd ?? dates.termEnd ?? null,
        birthDate: existing?.birthDate ?? parsed.birthDate ?? null,
        officePhone: existing?.officePhone ?? parsed.officePhone ?? null,
        email: existing?.email ?? parsed.email ?? null,
        websiteUrl: existing?.websiteUrl ?? parsed.websiteUrl ?? null,
      });

      const snKey = `${stateCode}|${normName}`;
      const existingSn = byStateName.get(snKey);
      byStateName.set(snKey, {
        termStart: existingSn?.termStart ?? dates.termStart ?? null,
        termEnd: existingSn?.termEnd ?? dates.termEnd ?? null,
        birthDate: existingSn?.birthDate ?? parsed.birthDate ?? null,
        officePhone: existingSn?.officePhone ?? parsed.officePhone ?? null,
        email: existingSn?.email ?? parsed.email ?? null,
        websiteUrl: existingSn?.websiteUrl ?? parsed.websiteUrl ?? null,
      });
    }
  }

  console.log(`Parsed ${yamlParsed} OpenStates YAML files (${byKey.size} indexed role records).`);

  // Load all state + municipal officials to backfill missing term dates, phones, emails, websites, or birth dates
  const officialsRes = await client.query<{
    id: number;
    full_name: string;
    state_code: string;
    category: string;
    term_start: Date | string | null;
    term_end: Date | string | null;
    office_phone: string | null;
    email_or_form: string | null;
    website_url: string | null;
    birth_date: Date | string | null;
  }>(
    `SELECT o.id, o.full_name, TRIM(j.state_code) AS state_code, j.category,
            o.term_start, o.term_end, o.office_phone, o.email_or_form, o.website_url, o.birth_date
     FROM officials o
     JOIN jurisdictions j ON j.id = o.jurisdiction_id
     WHERE j.level IN ('state', 'municipal')
       AND o.role_title NOT ILIKE '%-elect%'`
  );

  const termUpdates: Array<{
    id: number;
    termStart: string | null;
    termEnd: string | null;
  }> = [];
  const contactUpdates: Array<{
    id: number;
    officePhone: string | null;
    email: string | null;
    websiteUrl: string | null;
  }> = [];
  const birthUpdates: Array<{ id: number; birthDate: string }> = [];

  for (const row of officialsRes.rows) {
    const normName = normalizeNameKey(row.full_name);
    const exact = byKey.get(`${row.state_code}|${row.category}|${normName}`);
    const fallback = !exact ? byStateName.get(`${row.state_code}|${normName}`) : undefined;
    const hit = exact ?? fallback;
    if (!hit) continue;

    const needsTermStart = !row.term_start && Boolean(hit.termStart);
    const needsTermEnd = !row.term_end && Boolean(hit.termEnd);
    if (needsTermStart || needsTermEnd) {
      termUpdates.push({
        id: Number(row.id),
        termStart: needsTermStart ? hit.termStart : null,
        termEnd: needsTermEnd ? hit.termEnd : null,
      });
    }

    const needsPhone = !row.office_phone && Boolean(hit.officePhone);
    const needsEmail = !row.email_or_form && Boolean(hit.email);
    const needsSite = !row.website_url && Boolean(hit.websiteUrl);
    if (needsPhone || needsEmail || needsSite) {
      contactUpdates.push({
        id: Number(row.id),
        officePhone: needsPhone ? hit.officePhone : null,
        email: needsEmail ? hit.email : null,
        websiteUrl: needsSite ? hit.websiteUrl : null,
      });
    }

    if (!row.birth_date && hit.birthDate) {
      birthUpdates.push({
        id: Number(row.id),
        birthDate: hit.birthDate,
      });
    }
  }

  // Batch update term_start / term_end
  for (let i = 0; i < termUpdates.length; i += 250) {
    const slice = termUpdates.slice(i, i + 250);
    const values: unknown[] = [];
    const tuples: string[] = [];
    slice.forEach((u, idx) => {
      const b = idx * 3;
      tuples.push(`($${b + 1}::int, $${b + 2}::date, $${b + 3}::date)`);
      values.push(u.id, u.termStart, u.termEnd);
    });

    await client.query(
      `UPDATE officials AS o
       SET term_start = COALESCE(o.term_start, v.term_start),
           term_end = COALESCE(o.term_end, v.term_end),
           last_synced_at = NOW()
       FROM (VALUES ${tuples.join(", ")}) AS v(id, term_start, term_end)
       WHERE o.id = v.id`,
      values
    );
  }

  // Batch update missing office_phone / email_or_form / website_url
  for (let i = 0; i < contactUpdates.length; i += 250) {
    const slice = contactUpdates.slice(i, i + 250);
    const values: unknown[] = [];
    const tuples: string[] = [];
    slice.forEach((u, idx) => {
      const b = idx * 4;
      tuples.push(`($${b + 1}::int, $${b + 2}::text, $${b + 3}::text, $${b + 4}::text)`);
      values.push(u.id, u.officePhone, u.email, u.websiteUrl);
    });

    await client.query(
      `UPDATE officials AS o
       SET office_phone = COALESCE(o.office_phone, v.office_phone),
           email_or_form = COALESCE(o.email_or_form, v.email_or_form),
           website_url = COALESCE(o.website_url, v.website_url),
           last_synced_at = NOW()
       FROM (VALUES ${tuples.join(", ")}) AS v(id, office_phone, email_or_form, website_url)
       WHERE o.id = v.id`,
      values
    );
  }

  // Bonus: batch update missing birth_date for state/municipal officials
  for (let i = 0; i < birthUpdates.length; i += 250) {
    const slice = birthUpdates.slice(i, i + 250);
    const values: unknown[] = [];
    const tuples: string[] = [];
    slice.forEach((u, idx) => {
      const b = idx * 2;
      tuples.push(`($${b + 1}::int, $${b + 2}::date)`);
      values.push(u.id, u.birthDate);
    });

    await client.query(
      `UPDATE officials AS o
       SET birth_date = COALESCE(o.birth_date, v.birth_date)
       FROM (VALUES ${tuples.join(", ")}) AS v(id, birth_date)
       WHERE o.id = v.id`,
      values
    );
  }

  const phonesUpdated = contactUpdates.filter((u) => Boolean(u.officePhone)).length;
  console.log(
    `✓ Backfilled term dates for ${termUpdates.length} officials, phones for ${phonesUpdated} officials (${contactUpdates.length} total contact rows), and birth dates for ${birthUpdates.length} officials.`
  );
  return {
    yamlParsed,
    termsUpdated: termUpdates.length,
    phonesUpdated,
    birthsUpdated: birthUpdates.length,
  };
}
