import type { Client } from "pg";

interface MaOfficeContactSeed {
  category: "mayor" | "police_chief" | "county_sheriff";
  jurisdictionName: string;
  phone?: string;
  address?: string;
  termStart?: string;
  termEnd?: string;
  nextElectionDate?: string;
  party?: string;
  bioFallback?: string;
}

interface MaSheriffElectionSeed {
  countyName: string;
  electionDate: string;
  candidates: Array<{
    name: string;
    party: string;
    voteShare: number;
    isWinner: boolean;
    isIncumbent: boolean;
  }>;
}

/**
 * Verified official office contact details & statutory term cycles
 * sourced directly from municipal .gov portals and Mass.gov.
 */
const MA_CONTACT_AND_TERM_SEEDS: MaOfficeContactSeed[] = [
  {
    category: "mayor",
    jurisdictionName: "City of Salem",
    phone: "978-619-5600",
    address: "93 Washington Street, Salem, MA 01970",
    termStart: "2023-05-01",
    termEnd: "2027-12-31",
    nextElectionDate: "2027-11-02",
    party: "Democratic",
    bioFallback:
      "Dominick Pangallo is the 52nd Mayor of Salem, Massachusetts, first elected in 2023 after previously serving as Chief of Staff to former Salem Mayor Kim Driscoll.",
  },
  {
    category: "mayor",
    jurisdictionName: "City of Somerville",
    phone: "617-625-6600",
    address: "93 Highland Avenue, Somerville, MA 02143",
    termStart: "2026-01-05",
    termEnd: "2027-12-31",
    nextElectionDate: "2027-11-02",
    bioFallback:
      "Jake Wilson is the Mayor of Somerville, Massachusetts, sworn in in January 2026 after winning the November 2025 municipal election. He previously served as a Somerville City Councilor At-Large.",
  },
  {
    category: "mayor",
    jurisdictionName: "City of Revere",
    phone: "781-286-8111",
    address: "281 Broadway, Revere, MA 02151",
    termStart: "2024-01-01",
    termEnd: "2027-12-31",
    nextElectionDate: "2027-11-02",
  },
  {
    category: "mayor",
    jurisdictionName: "City of Cambridge",
    phone: "617-349-4321",
    address: "795 Massachusetts Avenue, Cambridge, MA 02139",
    termStart: "2026-01-05",
    termEnd: "2027-12-31",
    nextElectionDate: "2027-11-02",
  },
  {
    category: "mayor",
    jurisdictionName: "City of Newton",
    phone: "617-796-1100",
    address: "1000 Commonwealth Avenue, Newton, MA 02459",
    termStart: "2026-01-01",
    termEnd: "2029-12-31",
    nextElectionDate: "2029-11-06",
  },
  {
    category: "mayor",
    jurisdictionName: "City of Brockton",
    phone: "508-580-7123",
    address: "45 School Street, Brockton, MA 02301",
    termStart: "2026-01-05",
    termEnd: "2027-12-31",
    nextElectionDate: "2027-11-02",
    bioFallback:
      "Moises Rodrigues is the Mayor of Brockton, Massachusetts, sworn in in January 2026 following the November 2025 municipal election after serving on the Brockton City Council.",
  },
  {
    category: "mayor",
    jurisdictionName: "City of Lowell",
    phone: "978-674-4040",
    address: "375 Merrimack Street, Lowell, MA 01852",
    termStart: "2026-01-05",
    termEnd: "2027-12-31",
    nextElectionDate: "2027-11-02",
  },
  {
    category: "mayor",
    jurisdictionName: "City of Worcester",
    phone: "508-799-1153",
    address: "455 Main Street, Worcester, MA 01608",
    termStart: "2012-01-02",
    termEnd: "2027-12-31",
    nextElectionDate: "2027-11-02",
  },
  {
    category: "mayor",
    jurisdictionName: "City of Springfield",
    phone: "413-787-6100",
    address: "36 Court Street, Springfield, MA 01103",
    termStart: "2008-01-07",
    termEnd: "2027-12-31",
    nextElectionDate: "2027-11-02",
  },
  {
    category: "mayor",
    jurisdictionName: "City of Quincy",
    phone: "617-376-1990",
    address: "1305 Hancock Street, Quincy, MA 02169",
    termEnd: "2027-12-31",
    nextElectionDate: "2027-11-02",
  },
  {
    category: "mayor",
    jurisdictionName: "City of Lynn",
    phone: "781-598-4000",
    address: "3 City Hall Square, Lynn, MA 01901",
    termEnd: "2029-12-31",
    nextElectionDate: "2029-11-06",
  },
  {
    category: "mayor",
    jurisdictionName: "City of New Bedford",
    phone: "508-979-1410",
    address: "133 William Street, New Bedford, MA 02740",
    termEnd: "2027-12-31",
    nextElectionDate: "2027-11-02",
  },
  {
    category: "police_chief",
    jurisdictionName: "City of Springfield",
    phone: "413-787-6300",
    address: "130 Pearl Street, Springfield, MA 01105",
    termStart: "2024-04-01",
  },
  {
    category: "county_sheriff",
    jurisdictionName: "Worcester County",
    phone: "508-854-1800",
    address: "5 Paul X. Tivnan Drive, West Boylston, MA 01583",
    termStart: "2011-01-05",
    termEnd: "2029-01-03",
    nextElectionDate: "2028-11-07",
    party: "Republican",
  },
];

/**
 * Certified 2022 Massachusetts County Sheriff general election results
 * from Secretary of the Commonwealth (electionstats.state.ma.us / PD43+).
 */
const MA_SHERIFF_2022_ELECTIONS: MaSheriffElectionSeed[] = [
  {
    countyName: "Barnstable County",
    electionDate: "2022-11-08",
    candidates: [
      { name: "Donna D. Buckley", party: "Democratic", voteShare: 51.4, isWinner: true, isIncumbent: false },
      { name: "Timothy R. Whelan", party: "Republican", voteShare: 48.6, isWinner: false, isIncumbent: false },
    ],
  },
  {
    countyName: "Bristol County",
    electionDate: "2022-11-08",
    candidates: [
      { name: "Paul Heroux", party: "Democratic", voteShare: 50.9, isWinner: true, isIncumbent: false },
      { name: "Thomas M. Hodgson", party: "Republican", voteShare: 49.1, isWinner: false, isIncumbent: true },
    ],
  },
  {
    countyName: "Essex County",
    electionDate: "2022-11-08",
    candidates: [
      { name: "Kevin F. Coppinger", party: "Democratic", voteShare: 97.5, isWinner: true, isIncumbent: true },
    ],
  },
  {
    countyName: "Hampden County",
    electionDate: "2022-11-08",
    candidates: [
      { name: "Nicholas Cocchi", party: "Democratic", voteShare: 97.9, isWinner: true, isIncumbent: true },
    ],
  },
  {
    countyName: "Hampshire County",
    electionDate: "2022-11-08",
    candidates: [
      { name: "Patrick J. Cahillane", party: "Democratic", voteShare: 87.8, isWinner: true, isIncumbent: true },
      { name: "Yvonne C. Gittelson", party: "Unenrolled", voteShare: 12.2, isWinner: false, isIncumbent: false },
    ],
  },
  {
    countyName: "Middlesex County",
    electionDate: "2022-11-08",
    candidates: [
      { name: "Peter J. Koutoujian", party: "Democratic", voteShare: 98.5, isWinner: true, isIncumbent: true },
    ],
  },
  {
    countyName: "Norfolk County",
    electionDate: "2022-11-08",
    candidates: [
      { name: "Patrick W. McDermott", party: "Democratic", voteShare: 98.3, isWinner: true, isIncumbent: true },
    ],
  },
  {
    countyName: "Plymouth County",
    electionDate: "2022-11-08",
    candidates: [
      { name: "Joseph D. McDonald Jr.", party: "Republican", voteShare: 98.5, isWinner: true, isIncumbent: true },
    ],
  },
  {
    countyName: "Worcester County",
    electionDate: "2022-11-08",
    candidates: [
      { name: "Lew Evangelidis", party: "Republican", voteShare: 58.8, isWinner: true, isIncumbent: true },
      { name: "David M. Fontaine", party: "Democratic", voteShare: 41.1, isWinner: false, isIncumbent: false },
    ],
  },
];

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
        const waitMs = 3000 * (attempt + 1);
        console.warn(`[Wiki] HTTP ${res.status} — backing off ${waitMs}ms...`);
        await sleep(waitMs);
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
  wikibase_item?: string;
  content_urls?: { desktop?: { page?: string } };
}

async function fetchWikiAndWikidata(name: string, cityOrCounty: string): Promise<{
  bio: string | null;
  wikiUrl: string | null;
  birthDate: string | null;
  education: string[];
}> {
  const cleanTitle = encodeURIComponent(name.replace(/\s+/g, "_"));
  let summary = await fetchJson<WikiSummary>(
    `https://en.wikipedia.org/api/rest_v1/page/summary/${cleanTitle}`
  );

  // Strictly verify the article is a biography of THIS exact person (never a city/list/election/other person)
  const nameTokens = name
    .replace(/\b(Jr|Sr|II|III|IV)\.?/gi, "")
    .trim()
    .split(/\s+/)
    .filter((t) => t.length >= 2);
  const firstToken = (nameTokens[0] ?? "").toLowerCase();
  const lastToken = (nameTokens[nameTokens.length - 1] ?? "").toLowerCase();

  const isCivicMatch = (s: WikiSummary | null): boolean => {
    if (!s || !s.extract || !s.title || s.extract.length < 40) return false;
    const titleLower = s.title.toLowerCase();
    if (/^(list of|\d{4}\s)/.test(titleLower)) return false;
    if (!lastToken || !titleLower.includes(lastToken)) return false;
    if (firstToken && !titleLower.includes(firstToken) && !s.extract.toLowerCase().slice(0, 120).includes(firstToken)) {
      return false;
    }
    const text = `${s.description ?? ""} ${s.extract}`.toLowerCase();
    if (/\b(is a city in|is a town in|is an unincorporated)\b/.test(text.slice(0, 140))) {
      return false;
    }
    const cityWord = cityOrCounty
      .replace(/\b(city of|county|board of commissioners|city council|common council)\b/gi, "")
      .trim()
      .toLowerCase();
    const hasCivic = /\b(mayor|sheriff|politician|councilor|councilman|councilwoman|commissioner|police|attorney|district attorney|prosecutor|legislator|representative|senator)\b/.test(text);
    const hasMaOrCity =
      text.includes("massachusetts") || (cityWord.length >= 4 && text.includes(cityWord));
    return hasCivic && hasMaOrCity;
  };

  if (!isCivicMatch(summary)) {
    // Try disambiguated search via Wikipedia API
    const q = encodeURIComponent(`${name} Massachusetts`);
    const search = await fetchJson<{ query?: { search?: Array<{ title?: string }> } }>(
      `https://en.wikipedia.org/w/api.php?action=query&list=search&srlimit=2&format=json&srsearch=${q}`
    );
    const candidate = search?.query?.search?.[0]?.title;
    if (candidate) {
      summary = await fetchJson<WikiSummary>(
        `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(candidate.replace(/\s+/g, "_"))}`
      );
    }
  }

  if (!isCivicMatch(summary)) {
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
    }>(
      `https://www.wikidata.org/wiki/Special:EntityData/${summary!.wikibase_item}.json`
    );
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

export async function runMaLocalEnrichment(client: Client): Promise<void> {
  // 1. Apply verified official contact info, terms & projected next elections
  let contactUpdates = 0;
  for (const seed of MA_CONTACT_AND_TERM_SEEDS) {
    const res = await client.query<{ id: number; jurisdiction_id: number }>(
      `SELECT o.id, o.jurisdiction_id
       FROM officials o
       JOIN jurisdictions j ON j.id = o.jurisdiction_id
       WHERE TRIM(j.state_code) = 'MA'
         AND j.category = $1
         AND j.name = $2
       LIMIT 1`,
      [seed.category, seed.jurisdictionName]
    );
    if (res.rows.length === 0) continue;
    const { id: officialId, jurisdiction_id: jurisdictionId } = res.rows[0];

    await client.query(
      `UPDATE officials
       SET office_phone = COALESCE($2, office_phone),
           office_address = COALESCE($3, office_address),
           term_start = COALESCE($4::date, term_start),
           term_end = COALESCE($5::date, term_end),
           party = COALESCE($6, party),
           bio_summary = COALESCE(bio_summary, $7),
           last_synced_at = NOW()
       WHERE id = $1`,
      [
        officialId,
        seed.phone ?? null,
        seed.address ?? null,
        seed.termStart ?? null,
        seed.termEnd ?? null,
        seed.party ?? null,
        seed.bioFallback ?? null,
      ]
    );

    if (seed.nextElectionDate) {
      const exists = await client.query(
        `SELECT 1 FROM elections
         WHERE jurisdiction_id = $1 AND election_date = $2::date AND status IN ('scheduled', 'projected')
         LIMIT 1`,
        [jurisdictionId, seed.nextElectionDate]
      );
      if (exists.rows.length === 0) {
        await client.query(
          `INSERT INTO elections (
             jurisdiction_id, official_id, election_date, election_type, status,
             candidate_name, won_race, is_incumbent
           )
           VALUES ($1, $2, $3::date, 'general', 'projected', NULL, NULL, NULL)`,
          [jurisdictionId, officialId, seed.nextElectionDate]
        );
      }
    }
    contactUpdates++;
  }
  console.log(`Applied verified MA contact/term seeds to ${contactUpdates} offices.`);

  // 2. Seed certified 2022 MA County Sheriff election results (electionstats.state.ma.us)
  let electionRows = 0;
  for (const el of MA_SHERIFF_2022_ELECTIONS) {
    const jRes = await client.query<{ id: number; official_id: number }>(
      `SELECT j.id, o.id AS official_id
       FROM jurisdictions j
       JOIN officials o ON o.jurisdiction_id = j.id
       WHERE TRIM(j.state_code) = 'MA'
         AND j.category = 'county_sheriff'
         AND j.name = $1
       LIMIT 1`,
      [el.countyName]
    );
    if (jRes.rows.length === 0) continue;
    const { id: jurisdictionId, official_id: officialId } = jRes.rows[0];

    // Add projected Nov 7, 2028 next sheriff election if missing
    const has2028 = await client.query(
      `SELECT 1 FROM elections WHERE jurisdiction_id = $1 AND election_date = '2028-11-07'::date LIMIT 1`,
      [jurisdictionId]
    );
    if (has2028.rows.length === 0) {
      await client.query(
        `INSERT INTO elections (jurisdiction_id, official_id, election_date, election_type, status, won_race, is_incumbent)
         VALUES ($1, $2, '2028-11-07'::date, 'general', 'projected', NULL, NULL)`,
        [jurisdictionId, officialId]
      );
    }

    for (const cand of el.candidates) {
      const exists = await client.query(
        `SELECT 1 FROM elections
         WHERE jurisdiction_id = $1 AND election_date = $2::date AND LOWER(candidate_name) = LOWER($3)
         LIMIT 1`,
        [jurisdictionId, el.electionDate, cand.name]
      );
      if (exists.rows.length === 0) {
        await client.query(
          `INSERT INTO elections (
             jurisdiction_id, official_id, election_date, election_type, status,
             candidate_name, candidate_party, vote_share_pct, won_race, is_incumbent
           )
           VALUES ($1, $2, $3::date, 'general', 'completed', $4, $5, $6, $7, $8)`,
          [
            jurisdictionId,
            cand.isWinner ? officialId : null,
            el.electionDate,
            cand.name,
            cand.party,
            cand.voteShare,
            cand.isWinner,
            cand.isIncumbent,
          ]
        );
        electionRows++;
      }
      if (cand.isWinner) {
        await client.query(
          `UPDATE officials SET party = COALESCE($2, party), term_end = COALESCE(term_end, '2029-01-03'::date) WHERE id = $1`,
          [officialId, cand.party]
        );
      }
    }
  }
  console.log(`Inserted ${electionRows} certified 2022 MA County Sheriff election candidate rows.`);

  // 3. Gentle Wikipedia / Wikidata Bio + Age + Education enrichment (prioritize mayors, sheriffs, DAs)
  const missingRes = await client.query<{
    id: number;
    full_name: string;
    jurisdiction_name: string;
    category: string;
  }>(
    `SELECT o.id, o.full_name, j.name AS jurisdiction_name, j.category
     FROM officials o
     JOIN jurisdictions j ON j.id = o.jurisdiction_id
     WHERE TRIM(j.state_code) = 'MA'
       AND j.level = 'municipal'
       AND j.category IN ('mayor', 'county_sheriff', 'district_attorney')
       AND (o.bio_summary IS NULL OR o.birth_date IS NULL)
     ORDER BY
       CASE j.category
         WHEN 'mayor' THEN 1
         WHEN 'county_sheriff' THEN 2
         WHEN 'district_attorney' THEN 3
         ELSE 4
       END,
       o.id`
  );

  let enrichedBios = 0;
  let enrichedDobs = 0;
  for (const row of missingRes.rows) {
    const info = await fetchWikiAndWikidata(row.full_name, row.jurisdiction_name);
    if (info.bio || info.birthDate || info.education.length > 0) {
      await client.query(
        `UPDATE officials
         SET bio_summary = COALESCE(bio_summary, $2),
             bio_source_url = COALESCE(bio_source_url, $3),
             birth_date = COALESCE(birth_date, $4::date),
             education = CASE WHEN education IS NULL AND $5::jsonb <> '[]'::jsonb THEN $5::jsonb ELSE education END,
             last_synced_at = NOW()
         WHERE id = $1`,
        [
          row.id,
          info.bio,
          info.wikiUrl,
          info.birthDate,
          JSON.stringify(info.education),
        ]
      );
      if (info.bio) enrichedBios++;
      if (info.birthDate) enrichedDobs++;
      console.log(
        `[Wiki] ${row.full_name} (${row.category}): bio=${Boolean(info.bio)} dob=${info.birthDate ?? "—"} edu=${info.education.length}`
      );
    }
    await sleep(1000);
  }

  console.log(
    `MA Wikipedia/Wikidata enrichment complete: ${enrichedBios} bios, ${enrichedDobs} birth dates (checked ${missingRes.rows.length} officials).`
  );
}
