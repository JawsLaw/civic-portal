import type { Client } from "pg";

interface ParsedSheriff {
  stateCode: string;
  countyName: string;
  fullName: string;
  phone: string | null;
  address: string | null;
  websiteUrl: string;
  sourceLabel: string;
}

function decodeHtml(raw: string): string {
  return raw
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&#8217;|&#039;|&apos;/gi, "'")
    .replace(/&#8220;|&#8221;|&quot;/gi, '"')
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizePhone(raw: string | null): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10) {
    return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
  }
  return raw.trim() || null;
}

async function fetchHtml(url: string): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent":
          "CivicLookupPortal/0.1 (https://civic-portal-eta.vercel.app; nonpartisan-civic-directory)",
        Accept: "text/html",
      },
    });
    if (!res.ok) {
      console.warn(`HTTP ${res.status} fetching ${url}`);
      return null;
    }
    return await res.text();
  } catch (err) {
    console.warn(`Failed fetching ${url}:`, err);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function loadCountyZipLookup(
  client: Client,
  stateCode: string
): Promise<{
  byZip: Map<string, string>;
  zipsByCounty: Map<string, string[]>;
  canonicalCountyNames: Map<string, string>;
}> {
  const res = await client.query<{ name: string; zip5: string }>(
    `SELECT j.name, TRIM(zjm.zip5) AS zip5
     FROM jurisdictions j
     JOIN zip_jurisdiction_map zjm ON zjm.jurisdiction_id = j.id
     WHERE TRIM(j.state_code) = $1
       AND j.category IN ('district_attorney', 'county_executive', 'county_commission')
     ORDER BY j.name, zjm.zip5`,
    [stateCode]
  );

  const byZip = new Map<string, string>();
  const zipsByCounty = new Map<string, Set<string>>();
  const canonicalCountyNames = new Map<string, string>();

  for (const r of res.rows) {
    const countyName = r.name
      .replace(/\s+(?:Board of (?:County )?Commissioners|County Board of (?:Commissioners|Supervisors)|Board of Supervisors|County Council|County Board).*$/i, "")
      .trim();
    const key = countyName
      .toLowerCase()
      .replace(/\bcounty\b/gi, "")
      .replace(/[^a-z0-9]+/g, "")
      .trim();
    if (!key) continue;
    if (!canonicalCountyNames.has(key)) {
      canonicalCountyNames.set(key, countyName.includes("County") ? countyName : `${countyName} County`);
    }
    const set = zipsByCounty.get(key) ?? new Set<string>();
    set.add(r.zip5);
    zipsByCounty.set(key, set);
    if (!byZip.has(r.zip5)) {
      byZip.set(r.zip5, key);
    }
  }

  const zipsOut = new Map<string, string[]>();
  for (const [k, s] of zipsByCounty.entries()) {
    zipsOut.set(k, Array.from(s).sort());
  }
  return { byZip, zipsByCounty: zipsOut, canonicalCountyNames };
}

async function fetchCaliforniaSheriffs(client: Client): Promise<ParsedSheriff[]> {
  const url = "https://www.calsheriffs.org/sheriffs";
  const html = await fetchHtml(url);
  if (!html) return [];

  const lookup = await loadCountyZipLookup(client, "CA");
  const cards = [...html.matchAll(/<div class="sheriff-card"[^>]*>([\s\S]*?)<\/div>\s*<\/div>/gi)];
  const out: ParsedSheriff[] = [];
  const seenCounties = new Set<string>();

  for (const c of cards) {
    const body = c[1];
    const nameMatch = body.match(/<h3>([\s\S]*?)<\/h3>/i);
    const fullName = nameMatch ? decodeHtml(nameMatch[1]) : "";
    if (!fullName || fullName.length < 3) continue;

    const phoneMatch = body.match(/class="date-sheriff phone">([^<]+)</i);
    const phone = normalizePhone(phoneMatch ? phoneMatch[1] : null);

    const addrMatch = body.match(/direccion1[\s\S]*?\/map\.svg[^>]*>([\s\S]*?)<\/p>/i);
    const address = addrMatch ? decodeHtml(addrMatch[1]) : null;
    const zipMatch = (address ?? "").match(/\b(9\d{4})\b/);

    let countyKey: string | undefined = zipMatch ? lookup.byZip.get(zipMatch[1]) : undefined;
    if (!countyKey) {
      // Fallback: check image filename for e.g. "Alameda-County"
      const imgMatch = body.match(/src="([^"]+)"/i);
      const fname = (imgMatch?.[1] ?? "").toLowerCase();
      for (const [key] of lookup.canonicalCountyNames.entries()) {
        if (key.length >= 4 && fname.includes(key)) {
          countyKey = key;
          break;
        }
      }
    }
    if (!countyKey || seenCounties.has(countyKey)) continue;
    const countyName = lookup.canonicalCountyNames.get(countyKey);
    if (!countyName) continue;
    seenCounties.add(countyKey);

    out.push({
      stateCode: "CA",
      countyName,
      fullName,
      phone,
      address,
      websiteUrl: url,
      sourceLabel: "California State Sheriffs' Association (calsheriffs.org)",
    });
  }

  console.log(`Parsed ${out.length} California County Sheriffs from calsheriffs.org.`);
  return out;
}

async function fetchFloridaSheriffs(client: Client): Promise<ParsedSheriff[]> {
  const url = "https://www.flsheriffs.org/sheriffs/directory";
  const html = await fetchHtml(url);
  if (!html) return [];

  const lookup = await loadCountyZipLookup(client, "FL");
  const cards = [
    ...html.matchAll(
      /<a\s+href="([^"]+)"\s+class="card:post »staff">([\s\S]*?)<\/a>/gi
    ),
  ];
  const out: ParsedSheriff[] = [];
  const seenCounties = new Set<string>();

  for (const c of cards) {
    const profileUrl = c[1].trim();
    const body = c[2];
    const headingMatch = body.match(/card:post::heading">([\s\S]*?)<\/h2>/i);
    const roleMatch = body.match(/card:post::role">([\s\S]*?)<\/div>/i);
    if (!headingMatch || !roleMatch) continue;

    const fullName = decodeHtml(headingMatch[1]).replace(/^Sheriff\s+/i, "").trim();
    const rawCounty = decodeHtml(roleMatch[1]).replace(/\s+County$/i, "").trim();
    if (!fullName || !rawCounty || fullName.length < 3) continue;

    const countyKey = rawCounty.toLowerCase().replace(/[^a-z0-9]+/g, "");
    const countyName =
      lookup.canonicalCountyNames.get(countyKey) ?? `${rawCounty} County`;
    if (seenCounties.has(countyKey)) continue;
    seenCounties.add(countyKey);

    out.push({
      stateCode: "FL",
      countyName,
      fullName,
      phone: null,
      address: null,
      websiteUrl: profileUrl.startsWith("http") ? profileUrl : url,
      sourceLabel: "Florida Sheriffs Association (flsheriffs.org)",
    });
  }

  console.log(`Parsed ${out.length} Florida County Sheriffs from flsheriffs.org.`);
  return out;
}

export async function ingestBulkStateSheriffs(
  client: Client,
  states?: Set<string> | null
): Promise<void> {
  const runCA = !states || states.has("CA");
  const runFL = !states || states.has("FL");

  const parsed: ParsedSheriff[] = [];
  if (runCA) parsed.push(...(await fetchCaliforniaSheriffs(client)));
  if (runFL) parsed.push(...(await fetchFloridaSheriffs(client)));

  if (parsed.length === 0) {
    console.warn("No sheriffs parsed.");
    return;
  }

  const zipCache = new Map<string, Map<string, string[]>>();
  for (const st of new Set(parsed.map((p) => p.stateCode))) {
    const l = await loadCountyZipLookup(client, st);
    zipCache.set(st, l.zipsByCounty);
  }

  let upserted = 0;
  let totalZips = 0;
  for (const s of parsed) {
    const countyKey = s.countyName
      .toLowerCase()
      .replace(/\bcounty\b/gi, "")
      .replace(/[^a-z0-9]+/g, "")
      .trim();
    const zips = zipCache.get(s.stateCode)?.get(countyKey) ?? [];

    const existingJ = await client.query<{ id: number }>(
      `SELECT id FROM jurisdictions
       WHERE level = 'municipal'
         AND category = 'county_sheriff'
         AND TRIM(state_code) = $1
         AND name = $2
       LIMIT 1`,
      [s.stateCode, s.countyName]
    );

    let jurisdictionId: number;
    if (existingJ.rows.length > 0) {
      jurisdictionId = Number(existingJ.rows[0].id);
    } else {
      const ins = await client.query<{ id: number }>(
        `INSERT INTO jurisdictions (level, category, state_code, name)
         VALUES ('municipal', 'county_sheriff', $1, $2)
         RETURNING id`,
        [s.stateCode, s.countyName]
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

    const note = `Elected Sheriff of ${s.countyName}, ${s.stateCode} (source: ${s.sourceLabel}).`;
    const existingOff = await client.query<{ id: number }>(
      `SELECT id FROM officials WHERE jurisdiction_id = $1 ORDER BY id ASC LIMIT 1`,
      [jurisdictionId]
    );

    if (existingOff.rows.length > 0) {
      await client.query(
        `UPDATE officials
         SET full_name = $2,
             role_title = $3,
             office_phone = COALESCE($4, office_phone),
             office_address = COALESCE($5, office_address),
             website_url = COALESCE($6, website_url),
             governance_note = COALESCE(governance_note, $7),
             last_synced_at = NOW()
         WHERE id = $1
           AND (full_name, role_title, office_phone, office_address, website_url)
               IS DISTINCT FROM
               ($2, $3, COALESCE($4, office_phone), COALESCE($5, office_address), COALESCE($6, website_url))`,
        [
          existingOff.rows[0].id,
          s.fullName,
          `Sheriff, ${s.countyName}`,
          s.phone,
          s.address,
          s.websiteUrl,
          note,
        ]
      );
    } else {
      await client.query(
        `INSERT INTO officials (
           jurisdiction_id, full_name, role_title, office_phone, office_address,
           website_url, governance_note, selection_method, last_synced_at
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'elected', NOW())`,
        [
          jurisdictionId,
          s.fullName,
          `Sheriff, ${s.countyName}`,
          s.phone,
          s.address,
          s.websiteUrl,
          note,
        ]
      );
    }

    upserted++;
    totalZips += zips.length;
  }

  console.log(`Bulk State Sheriffs complete: ${upserted} sheriffs upserted (${totalZips} ZIP mappings).`);
}
