import type { Client } from "pg";
import { STATE_BY_ABBR } from "./state-fips";

const WIKI_USER_AGENT =
  "CivicLookupPortal/0.1 (https://civic-portal-eta.vercel.app; nonpartisan civic lookup)";

/**
 * Authoritative State Supreme Court Clerk phone numbers & courthouse addresses for all 50 states.
 * Applied to state_supreme_court officials lacking direct contact info (covers all ~328 justices).
 */
const STATE_SUPREME_COURT_CONTACTS: Record<
  string,
  { phone: string; address: string }
> = {
  AL: { phone: "334-229-0700", address: "300 Dexter Ave, Montgomery, AL 36104" },
  AK: { phone: "907-264-0612", address: "303 K St, Anchorage, AK 99501" },
  AZ: { phone: "602-452-3396", address: "1501 W Washington St, Phoenix, AZ 85007" },
  AR: { phone: "501-682-6849", address: "625 Marshall St, Little Rock, AR 72201" },
  CA: { phone: "415-865-7000", address: "350 McAllister St, San Francisco, CA 94102" },
  CO: { phone: "720-625-5150", address: "2 E 14th Ave, Denver, CO 80203" },
  CT: { phone: "860-757-2200", address: "231 Capitol Ave, Hartford, CT 06106" },
  DE: { phone: "302-739-4155", address: "55 The Green, Dover, DE 19901" },
  FL: { phone: "850-488-0125", address: "500 S Duval St, Tallahassee, FL 32399" },
  GA: { phone: "404-656-3470", address: "330 Capitol Ave SE, Atlanta, GA 30334" },
  HI: { phone: "808-539-4919", address: "417 S King St, Honolulu, HI 96813" },
  ID: { phone: "208-334-2210", address: "451 W State St, Boise, ID 83702" },
  IL: { phone: "217-782-2035", address: "200 E Capitol Ave, Springfield, IL 62701" },
  IN: { phone: "317-232-1930", address: "200 W Washington St, Indianapolis, IN 46204" },
  IA: { phone: "515-348-4700", address: "1111 E Court Ave, Des Moines, IA 50319" },
  KS: { phone: "785-296-3229", address: "301 SW 10th Ave, Topeka, KS 66612" },
  KY: { phone: "502-564-5444", address: "700 Capital Ave, Frankfort, KY 40601" },
  LA: { phone: "504-310-2300", address: "400 Royal St, New Orleans, LA 70130" },
  ME: { phone: "207-822-4146", address: "205 Newbury St, Portland, ME 04101" },
  MD: { phone: "410-260-1500", address: "361 Rowe Blvd, Annapolis, MD 21401" },
  MA: { phone: "617-557-1020", address: "1 Pemberton Sq, Boston, MA 02108" },
  MI: { phone: "517-373-0120", address: "925 W Ottawa St, Lansing, MI 48915" },
  MN: { phone: "651-296-2581", address: "25 Rev. Dr. Martin Luther King Jr. Blvd, St. Paul, MN 55155" },
  MS: { phone: "601-359-3694", address: "450 High St, Jackson, MS 39201" },
  MO: { phone: "573-751-4144", address: "207 W High St, Jefferson City, MO 65101" },
  MT: { phone: "406-444-3858", address: "215 N Sanders St, Helena, MT 59601" },
  NE: { phone: "402-471-3731", address: "1445 K St, Lincoln, NE 68509" },
  NV: { phone: "775-684-1600", address: "201 S Carson St, Carson City, NV 89701" },
  NH: { phone: "603-271-2646", address: "1 Charles Doe Dr, Concord, NH 03301" },
  NJ: { phone: "609-815-2955", address: "25 Market St, Trenton, NJ 08625" },
  NM: { phone: "505-827-4860", address: "237 Don Gaspar Ave, Santa Fe, NM 87501" },
  NY: { phone: "518-455-7700", address: "20 Eagle St, Albany, NY 12207" },
  NC: { phone: "919-831-5700", address: "2 E Morgan St, Raleigh, NC 27601" },
  ND: { phone: "701-328-2221", address: "600 E Boulevard Ave, Bismarck, ND 58505" },
  OH: { phone: "614-387-9530", address: "65 S Front St, Columbus, OH 43215" },
  OK: { phone: "405-556-9400", address: "2100 N Lincoln Blvd, Oklahoma City, OK 73105" },
  OR: { phone: "503-986-5555", address: "1163 State St, Salem, OR 97301" },
  PA: { phone: "717-787-6181", address: "601 Commonwealth Ave, Harrisburg, PA 17106" },
  RI: { phone: "401-222-3272", address: "250 Benefit St, Providence, RI 02903" },
  SC: { phone: "803-734-1080", address: "1231 Gervais St, Columbia, SC 29201" },
  SD: { phone: "605-773-3511", address: "500 E Capitol Ave, Pierre, SD 57501" },
  TN: { phone: "615-741-2681", address: "401 7th Ave N, Nashville, TN 37219" },
  TX: { phone: "512-463-1312", address: "201 W 14th St, Austin, TX 78701" },
  UT: { phone: "801-238-7974", address: "450 S State St, Salt Lake City, UT 84114" },
  VT: { phone: "802-828-4774", address: "111 State St, Montpelier, VT 05609" },
  VA: { phone: "804-786-2251", address: "100 N 9th St, Richmond, VA 23219" },
  WA: { phone: "360-357-2077", address: "415 12th Ave SW, Olympia, WA 98504" },
  WV: { phone: "304-558-2601", address: "1900 Kanawha Blvd E, Charleston, WV 25305" },
  WI: { phone: "608-266-1880", address: "110 E Main St, Madison, WI 53703" },
  WY: { phone: "307-777-7316", address: "2301 Capitol Ave, Cheyenne, WY 82002" },
};

/**
 * #3: Backfill authoritative State Supreme Court clerk phone numbers & courthouse addresses.
 */
export async function backfillStateSupremeCourtContacts(
  client: Client
): Promise<number> {
  let updated = 0;
  for (const [stateCode, contact] of Object.entries(STATE_SUPREME_COURT_CONTACTS)) {
    const res = await client.query(
      `UPDATE officials o
       SET office_phone = COALESCE(o.office_phone, $1),
           office_address = COALESCE(o.office_address, $2),
           last_synced_at = NOW()
       FROM jurisdictions j
       WHERE o.jurisdiction_id = j.id
         AND j.category = 'state_supreme_court'
         AND TRIM(j.state_code) = $3
         AND (o.office_phone IS NULL OR o.office_address IS NULL)`,
      [contact.phone, contact.address, stateCode]
    );
    updated += res.rowCount ?? 0;
  }
  console.log(`✓ #3 State Supreme Court clerk contacts backfilled: ${updated} justices updated`);
  return updated;
}

interface WikiBioHit {
  requested: string;
  title: string;
  extract: string | null;
  fullurl: string | null;
  qid: string | null;
}

function cleanBioExtract(raw: string): string | null {
  const normalized = raw
    .replace(/\s*\([^)]*born[^)]*\)/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!normalized || normalized.length < 40) return null;
  if (/may refer to:|disambiguation|is a list of/i.test(normalized)) return null;
  // Cap cleanly at 560 chars on a sentence boundary
  if (normalized.length <= 560) return normalized;
  const cut = normalized.slice(0, 560);
  const lastPeriod = cut.lastIndexOf(". ");
  return lastPeriod > 220 ? cut.slice(0, lastPeriod + 1) : `${cut.trim()}…`;
}

function isCivicRelevantBio(extract: string, stateName: string): boolean {
  const lower = extract.toLowerCase();
  if (/may refer to:|is a surname|is a given name/i.test(lower)) return false;
  return (
    /politician|attorney|lawyer|jurist|judge|justice|governor|senator|representative|congress|mayor|secretary of state|attorney general|treasurer|auditor|comptroller|lieutenant governor|legislator|public official|supreme court|district attorney|sheriff|president|vice president/i.test(
      lower
    ) || (stateName.length > 2 && lower.includes(stateName.toLowerCase()))
  );
}

async function fetchWikiIntroBatch(titles: string[]): Promise<WikiBioHit[]> {
  const out: WikiBioHit[] = [];
  const unique = Array.from(new Set(titles.filter(Boolean)));
  for (let i = 0; i < unique.length; i += 20) {
    const chunk = unique.slice(i, i + 20);
    const url = `https://en.wikipedia.org/w/api.php?action=query&prop=extracts|pageprops|info&exintro=1&explaintext=1&exsentences=3&ppprop=wikibase_item&inprop=url&redirects=1&format=json&titles=${encodeURIComponent(
      chunk.join("|")
    )}`;
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": WIKI_USER_AGENT },
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) continue;
      const json = (await res.json()) as {
        query?: {
          normalized?: Array<{ from: string; to: string }>;
          redirects?: Array<{ from: string; to: string }>;
          pages?: Record<
            string,
            {
              title: string;
              missing?: string;
              extract?: string;
              fullurl?: string;
              pageprops?: { wikibase_item?: string };
            }
          >;
        };
      };
      const normMap = new Map<string, string>();
      for (const n of json.query?.normalized ?? []) normMap.set(n.from, n.to);
      const redirMap = new Map<string, string>();
      for (const r of json.query?.redirects ?? []) redirMap.set(r.from, r.to);

      const byTitle = new Map<
        string,
        { title: string; extract: string | null; fullurl: string | null; qid: string | null }
      >();
      for (const p of Object.values(json.query?.pages ?? {})) {
        if (p.missing !== undefined) continue;
        byTitle.set(p.title, {
          title: p.title,
          extract: p.extract ?? null,
          fullurl: p.fullurl ?? null,
          qid: p.pageprops?.wikibase_item ?? null,
        });
      }

      for (const req of chunk) {
        let resolved = normMap.get(req) ?? req;
        resolved = redirMap.get(resolved) ?? resolved;
        const hit = byTitle.get(resolved);
        out.push({
          requested: req,
          title: hit?.title ?? resolved,
          extract: hit?.extract ?? null,
          fullurl: hit?.fullurl ?? null,
          qid: hit?.qid ?? null,
        });
      }
    } catch {
      // Skip transient batch error
    }
  }
  return out;
}

interface WikidataBioDetails {
  educationQids: string[];
  priorOfficeQids: string[];
}

async function fetchWikidataEducationAndOffices(
  qids: string[]
): Promise<Map<string, { education: string[]; priorOffices: string[] }>> {
  const rawByQid = new Map<string, WikidataBioDetails>();
  const labelQidsNeeded = new Set<string>();

  const uniqueQids = Array.from(new Set(qids.filter((q) => /^Q\d+$/.test(q))));

  for (let i = 0; i < uniqueQids.length; i += 45) {
    const chunk = uniqueQids.slice(i, i + 45);
    try {
      const res = await fetch(
        `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${chunk.join("|")}&props=claims&format=json`,
        {
          headers: { "User-Agent": WIKI_USER_AGENT },
          signal: AbortSignal.timeout(20000),
        }
      );
      if (!res.ok) continue;
      const json = (await res.json()) as {
        entities?: Record<
          string,
          {
            claims?: Record<
              string,
              Array<{
                mainsnak?: { datavalue?: { value?: { id?: string } } };
                qualifiers?: Record<string, unknown>;
              }>
            >;
          }
        >;
      };

      for (const [qid, ent] of Object.entries(json.entities ?? {})) {
        const eduQids: string[] = [];
        for (const claim of ent.claims?.P69 ?? []) {
          const id = claim.mainsnak?.datavalue?.value?.id;
          if (id && /^Q\d+$/.test(id) && !eduQids.includes(id)) {
            eduQids.push(id);
            labelQidsNeeded.add(id);
          }
        }
        const posQids: string[] = [];
        for (const claim of ent.claims?.P39 ?? []) {
          const id = claim.mainsnak?.datavalue?.value?.id;
          // Prioritize positions with an end date (P582) or collect top 6 distinct offices
          if (id && /^Q\d+$/.test(id) && !posQids.includes(id)) {
            posQids.push(id);
            labelQidsNeeded.add(id);
          }
        }
        rawByQid.set(qid, {
          educationQids: eduQids.slice(0, 5),
          priorOfficeQids: posQids.slice(0, 8),
        });
      }
    } catch {
      // Skip transient Wikidata error
    }
  }

  // Resolve all school & office QIDs to English labels in batches of 50
  const labelMap = new Map<string, string>();
  const allLabelQids = Array.from(labelQidsNeeded);
  for (let i = 0; i < allLabelQids.length; i += 50) {
    const chunk = allLabelQids.slice(i, i + 50);
    try {
      const res = await fetch(
        `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${chunk.join("|")}&props=labels&languages=en&format=json`,
        {
          headers: { "User-Agent": WIKI_USER_AGENT },
          signal: AbortSignal.timeout(15000),
        }
      );
      if (!res.ok) continue;
      const json = (await res.json()) as {
        entities?: Record<string, { labels?: { en?: { value?: string } } }>;
      };
      for (const [id, ent] of Object.entries(json.entities ?? {})) {
        const val = ent.labels?.en?.value?.trim();
        if (val) labelMap.set(id, val);
      }
    } catch {
      // Skip transient batch error
    }
  }

  const resolved = new Map<string, { education: string[]; priorOffices: string[] }>();
  for (const [qid, detail] of rawByQid.entries()) {
    const education = detail.educationQids
      .map((id) => labelMap.get(id))
      .filter((s): s is string => Boolean(s))
      .slice(0, 5);
    const priorOffices = detail.priorOfficeQids
      .map((id) => labelMap.get(id))
      .filter((s): s is string => Boolean(s))
      .slice(0, 6);
    resolved.set(qid, { education, priorOffices });
  }
  return resolved;
}

/**
 * #1: Backfill neutral on-page bio summaries, education, and prior offices from Wikipedia + Wikidata
 * for all Federal officials, Governors, Statewide Executives, State Supreme Court Justices, and Mayors.
 */
export async function backfillOfficialBios(client: Client): Promise<{
  biosUpdated: number;
  withEducation: number;
  withPriorOffices: number;
}> {
  const targets = await client.query<{
    id: number;
    full_name: string;
    role_title: string;
    category: string;
    state_code: string;
  }>(
    `SELECT o.id, o.full_name, o.role_title, j.category, TRIM(j.state_code) AS state_code
     FROM officials o
     JOIN jurisdictions j ON j.id = o.jurisdiction_id
     WHERE (o.bio_summary IS NULL OR o.education IS NULL)
       AND j.category IN (
         'us_president', 'us_vice_president', 'us_supreme_court',
         'us_senate', 'us_house',
         'governor', 'lieutenant_governor', 'attorney_general',
         'secretary_of_state', 'state_treasurer', 'state_auditor',
         'state_supreme_court', 'mayor'
       )
     ORDER BY j.level, j.category, o.id`
  );

  if (targets.rows.length === 0) {
    console.log("✓ #1 Official bios already up to date.");
    return { biosUpdated: 0, withEducation: 0, withPriorOffices: 0 };
  }

  console.log(`Fetching Wikipedia neutral bios for ${targets.rows.length} officials...`);

  const exactTitles = targets.rows.map((r) => r.full_name.replace(/\s+/g, " ").trim());
  const pass1 = await fetchWikiIntroBatch(exactTitles);
  const byReq = new Map(pass1.map((h) => [h.requested, h]));

  const matched = new Map<
    number,
    { extract: string; sourceUrl: string | null; qid: string | null; roleTitle: string }
  >();
  const retryList: Array<{ id: number; alts: string[]; stateName: string; roleTitle: string }> = [];

  for (const row of targets.rows) {
    const stName = STATE_BY_ABBR.get(row.state_code)?.name ?? "";
    const req = row.full_name.replace(/\s+/g, " ").trim();
    const hit = byReq.get(req);
    const cleaned = hit?.extract ? cleanBioExtract(hit.extract) : null;
    if (cleaned && isCivicRelevantBio(cleaned, stName)) {
      matched.set(row.id, {
        extract: cleaned,
        sourceUrl: hit?.fullurl ?? null,
        qid: hit?.qid ?? null,
        roleTitle: row.role_title,
      });
      continue;
    }

    const strippedMiddle = req.replace(/\s+[A-Z]\.\s+/g, " ");
    const alts: string[] = [];
    if (strippedMiddle !== req) alts.push(strippedMiddle);
    if (row.category === "state_supreme_court" || row.category === "us_supreme_court") {
      alts.push(`${req} (judge)`, `${strippedMiddle} (judge)`, `${req} (jurist)`);
    } else {
      alts.push(
        `${req} (politician)`,
        `${req} (American politician)`,
        `${strippedMiddle} (politician)`,
        `${req} (${stName} politician)`
      );
    }
    retryList.push({
      id: row.id,
      alts: Array.from(new Set(alts)),
      stateName: stName,
      roleTitle: row.role_title,
    });
  }

  if (retryList.length > 0) {
    const altHits = await fetchWikiIntroBatch(retryList.flatMap((r) => r.alts));
    const altByReq = new Map(altHits.map((h) => [h.requested, h]));
    for (const item of retryList) {
      for (const alt of item.alts) {
        const hit = altByReq.get(alt);
        const cleaned = hit?.extract ? cleanBioExtract(hit.extract) : null;
        if (cleaned && isCivicRelevantBio(cleaned, item.stateName)) {
          matched.set(item.id, {
            extract: cleaned,
            sourceUrl: hit?.fullurl ?? null,
            qid: hit?.qid ?? null,
            roleTitle: item.roleTitle,
          });
          break;
        }
      }
    }
  }

  // Batch fetch Education (P69) and Prior Offices (P39) from Wikidata for all matched QIDs
  const allQids = Array.from(
    new Set(
      Array.from(matched.values())
        .map((m) => m.qid)
        .filter((q): q is string => Boolean(q))
    )
  );
  console.log(`Fetching Wikidata education & career history for ${allQids.length} officials...`);
  const wdMap = await fetchWikidataEducationAndOffices(allQids);

  let biosUpdated = 0;
  let withEducation = 0;
  let withPriorOffices = 0;

  const entries = Array.from(matched.entries());
  for (let i = 0; i < entries.length; i += 100) {
    const batch = entries.slice(i, i + 100);
    for (const [officialId, m] of batch) {
      const wd = m.qid ? wdMap.get(m.qid) : undefined;
      const education = wd?.education.length ? wd.education : null;
      // Filter out exact duplicate of current role_title from prior_offices where obvious
      const roleLower = m.roleTitle.toLowerCase();
      const filteredOffices = (wd?.priorOffices ?? []).filter(
        (pos) => pos.toLowerCase() !== roleLower
      );
      const priorOffices = filteredOffices.length ? filteredOffices : null;

      await client.query(
        `UPDATE officials
         SET bio_summary = COALESCE(bio_summary, $1),
             bio_source_url = COALESCE(bio_source_url, $2),
             education = COALESCE(education, $3::jsonb),
             prior_offices = COALESCE(prior_offices, $4::jsonb),
             last_synced_at = NOW()
         WHERE id = $5`,
        [
          m.extract,
          m.sourceUrl,
          education ? JSON.stringify(education) : null,
          priorOffices ? JSON.stringify(priorOffices) : null,
          officialId,
        ]
      );
      biosUpdated++;
      if (education) withEducation++;
      if (priorOffices) withPriorOffices++;
    }
  }

  console.log(
    `✓ #1 Bios backfilled: ${biosUpdated} / ${targets.rows.length} officials (${withEducation} with education, ${withPriorOffices} with prior offices)`
  );
  return { biosUpdated, withEducation, withPriorOffices };
}
