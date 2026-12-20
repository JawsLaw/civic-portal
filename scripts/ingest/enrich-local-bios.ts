import type { Client } from "pg";

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

async function fetchJson<T>(url: string, timeoutMs = 10000): Promise<T | null> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: {
          "User-Agent":
            "CivicLookupPortal/0.1 (https://civic-portal-eta.vercel.app; nonpartisan-civic-directory)",
          Accept: "application/json",
        },
      });
      if (res.status === 429 || res.status === 503) {
        await sleep(3000 * (attempt + 1));
        continue;
      }
      if (!res.ok) return null;
      return (await res.json()) as T;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

interface WikiSummary {
  title?: string;
  extract?: string;
  description?: string;
  type?: string;
  wikibase_item?: string;
  content_urls?: { desktop?: { page?: string } };
}

async function fetchVerifiedPersonBio(
  name: string,
  stateCode: string,
  jurisdictionName: string
): Promise<{
  bio: string | null;
  wikiUrl: string | null;
  birthDate: string | null;
  education: string[];
}> {
  const nameTokens = name
    .replace(/\b(Jr|Sr|II|III|IV)\.?/gi, "")
    .trim()
    .split(/\s+/)
    .filter((t) => t.length >= 2);
  const firstToken = (nameTokens[0] ?? "").toLowerCase();
  const lastToken = (nameTokens[nameTokens.length - 1] ?? "").toLowerCase();
  const cityWord = jurisdictionName
    .replace(/\b(city of|county|board of (?:county )?commissioners|board of supervisors|city council|common council|metro council)\b/gi, "")
    .trim()
    .toLowerCase();

  const isMatch = (s: WikiSummary | null): boolean => {
    if (!s || !s.extract || !s.title || s.extract.length < 40) return false;
    if (s.type === "disambiguation") return false;
    const titleLower = s.title.toLowerCase();
    if (/^(list of|\d{4}\s)/.test(titleLower)) return false;
    if (!lastToken || !titleLower.includes(lastToken)) return false;
    const extLower = s.extract.toLowerCase();
    if (extLower.includes("may refer to:") || extLower.includes("is a surname")) return false;
    if (firstToken && !titleLower.includes(firstToken) && !extLower.slice(0, 120).includes(firstToken)) {
      return false;
    }
    if (/\b(is a city in|is a town in|is a county in|is an unincorporated)\b/.test(extLower.slice(0, 150))) {
      return false;
    }
    const text = `${s.description ?? ""} ${extLower}`;
    const hasCivic = /\b(mayor|sheriff|politician|councilor|councilman|councilwoman|councilmember|alderman|alderperson|supervisor|commissioner|police|attorney|prosecutor|legislator|representative|senator)\b/.test(text);
    const hasGeo =
      (cityWord.length >= 4 && text.includes(cityWord)) ||
      text.includes(stateCode.toLowerCase());
    return hasCivic && hasGeo;
  };

  const cleanTitle = encodeURIComponent(name.replace(/\s+/g, "_"));
  let summary = await fetchJson<WikiSummary>(
    `https://en.wikipedia.org/api/rest_v1/page/summary/${cleanTitle}`
  );

  if (!isMatch(summary)) {
    return { bio: null, wikiUrl: null, birthDate: null, education: [] };
  }

  const bio = summary!.extract!.slice(0, 700).trim();
  const wikiUrl = summary!.content_urls?.desktop?.page ?? null;
  let birthDate: string | null = null;
  const education: string[] = [];

  if (summary!.wikibase_item) {
    const wd = await fetchJson<{
      entities?: Record<
        string,
        {
          claims?: {
            P569?: Array<{ mainsnak?: { datavalue?: { value?: { time?: string } } } }>;
            P69?: Array<{ mainsnak?: { datavalue?: { value?: { id?: string } } } }>;
          };
        }
      >;
    }>(`https://www.wikidata.org/wiki/Special:EntityData/${summary!.wikibase_item}.json`);
    const entity = wd?.entities?.[summary!.wikibase_item];
    const dobRaw = entity?.claims?.P569?.[0]?.mainsnak?.datavalue?.value?.time;
    if (dobRaw) {
      const m = dobRaw.match(/^\+?(\d{4})-(\d{2})-(\d{2})/);
      if (m && m[2] !== "00" && m[3] !== "00") {
        const year = Number(m[1]);
        if (year >= 1930 && year <= 2005) {
          birthDate = `${m[1]}-${m[2]}-${m[3]}`;
        }
      }
    }
    const eduIds = (entity?.claims?.P69 ?? [])
      .map((c) => c.mainsnak?.datavalue?.value?.id)
      .filter((id): id is string => Boolean(id))
      .slice(0, 3);
    if (eduIds.length > 0) {
      const labelsRes = await fetchJson<{
        entities?: Record<string, { labels?: { en?: { value?: string } } }>;
      }>(
        `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${eduIds.join("|")}&props=labels&languages=en&format=json`
      );
      for (const id of eduIds) {
        const lbl = labelsRes?.entities?.[id]?.labels?.en?.value;
        if (lbl) education.push(lbl);
      }
    }
  }

  return { bio, wikiUrl, birthDate, education };
}

export async function enrichLocalBiosBatch(
  client: Client,
  limit = 100
): Promise<void> {
  const rowsRes = await client.query<{
    id: number;
    full_name: string;
    state_code: string;
    jurisdiction_name: string;
    category: string;
  }>(
    `SELECT o.id, o.full_name, TRIM(j.state_code) AS state_code, j.name AS jurisdiction_name, j.category
     FROM officials o
     JOIN jurisdictions j ON j.id = o.jurisdiction_id
     WHERE j.level = 'municipal'
       AND j.category IN ('county_sheriff', 'mayor', 'county_commission', 'city_council', 'county_executive')
       AND o.bio_summary IS NULL
     ORDER BY
       CASE j.category
         WHEN 'county_sheriff' THEN 1
         WHEN 'mayor' THEN 2
         WHEN 'county_executive' THEN 3
         WHEN 'county_commission' THEN 4
         ELSE 5
       END,
       o.id DESC
     LIMIT $1`,
    [limit]
  );

  let bios = 0;
  let dobs = 0;
  for (const r of rowsRes.rows) {
    const info = await fetchVerifiedPersonBio(r.full_name, r.state_code, r.jurisdiction_name);
    if (info.bio || info.birthDate || info.education.length > 0) {
      await client.query(
        `UPDATE officials
         SET bio_summary = COALESCE(bio_summary, $2),
             bio_source_url = COALESCE(bio_source_url, $3),
             birth_date = COALESCE(birth_date, $4::date),
             education = CASE WHEN education IS NULL AND $5::jsonb <> '[]'::jsonb THEN $5::jsonb ELSE education END,
             last_synced_at = NOW()
         WHERE id = $1`,
        [r.id, info.bio, info.wikiUrl, info.birthDate, JSON.stringify(info.education)]
      );
      if (info.bio) bios++;
      if (info.birthDate) dobs++;
      console.log(`[Wiki ${r.state_code}] ${r.full_name} (${r.category}): dob=${info.birthDate ?? "—"} edu=${info.education.length}`);
    }
    await sleep(600);
  }

  console.log(`Nationwide local bio enrichment complete: ${bios} bios, ${dobs} birth dates (checked ${rowsRes.rows.length}).`);
}
