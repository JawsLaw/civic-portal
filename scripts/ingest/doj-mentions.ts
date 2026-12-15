import type { Client } from "pg";

const EPSTEIN_EXPOSED_API_BASE =
  "https://epsteinexposed.com/api/v2/persons?category=politician&per_page=100";
const DOJ_EPSTEIN_LIBRARY_URL = "https://www.justice.gov/epstein";

interface ExternalPersonRecord {
  id: string;
  slug: string;
  name: string;
  category?: string;
  aliases?: string[];
  short_bio?: string | null;
  stats?: {
    documents?: number;
    emails?: number;
    flights?: number;
  };
  url?: string;
}

const KNOWN_CONGRESSIONAL_NICKNAMES: Record<string, string[]> = {
  "charles schumer": ["chuck schumer"],
  "charles grassley": ["chuck grassley"],
  "richard durbin": ["dick durbin"],
  "bernard sanders": ["bernie sanders"],
  "daniel goldman": ["dan goldman"],
  "edward markey": ["ed markey"],
  "christopher coons": ["chris coons"],
  "christopher murphy": ["chris murphy"],
  "timothy kaine": ["tim kaine"],
  "joshua hawley": ["josh hawley"],
  "thomas tillis": ["thom tillis"],
  "james risch": ["jim risch"],
  "james jordan": ["jim jordan"],
  "michael johnson": ["mike johnson"],
  "rafael cruz": ["ted cruz"],
  "addison mcconnell": ["mitch mcconnell"],
};

function normalizeName(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\b(jr|sr|ii|iii|iv|v|sen|rep|gov|dr)\b\.?/g, "")
    .replace(/[^a-z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function firstLastKey(raw: string): string {
  const parts = normalizeName(raw).split(" ").filter(Boolean);
  if (parts.length < 2) return normalizeName(raw);
  return `${parts[0]} ${parts[parts.length - 1]}`;
}

/**
 * Guard against father/son or same-name officeholder collisions
 * (e.g., sitting U.S. Representative Rob Menendez Jr. vs. former Senator Bob Menendez).
 */
function isOfficeMismatch(
  officialCategory: string,
  shortBio: string | null | undefined
): boolean {
  if (!shortBio) return false;
  const bio = shortBio.toLowerCase();

  // Exclude former U.S. Senators matched to a sitting U.S. House Representative
  if (
    officialCategory === "us_house" &&
    /\bformer\b[^.;]{0,30}\bsenator\b/.test(bio) &&
    !/\b(representative|congressman|congresswoman)\b/.test(bio)
  ) {
    return true;
  }

  // Exclude non-U.S. officials matched accidentally (never exclude U.S. Senators/Reps/Governors)
  if (
    !/\b(u\.?s\.?\s+senator|u\.?s\.?\s+rep|congress|governor of)\b/.test(bio) &&
    /\b(prime minister|president of|british mp|uk mp|colombia)\b/.test(bio)
  ) {
    return true;
  }

  return false;
}

export async function ingestDojRecordMentions(
  client: Client
): Promise<{ matched: number; skippedMismatch: number }> {
  console.log("Fetching disambiguated politician records from Epstein Exposed API v2...");

  const persons: ExternalPersonRecord[] = [];
  for (let page = 1; page <= 10; page++) {
    const res = await fetch(`${EPSTEIN_EXPOSED_API_BASE}&page=${page}`, {
      headers: {
        "User-Agent": "civic-portal-prealpha-ingest/0.1 (nonpartisan civic directory)",
      },
    });
    if (!res.ok) {
      throw new Error(`Epstein Exposed API returned HTTP ${res.status}`);
    }
    const json = (await res.json()) as {
      data?: ExternalPersonRecord[];
      meta?: { has_more?: boolean };
    };
    const rows = json.data ?? [];
    persons.push(...rows);
    if (!json.meta?.has_more || rows.length === 0) break;
  }

  const byKey = new Map<string, ExternalPersonRecord>();
  for (const person of persons) {
    if (person.category !== "politician") continue;
    const docs = Number(person.stats?.documents ?? 0);
    if (docs <= 0) continue;

    const names = [person.name, ...(person.aliases ?? [])].filter(
      (n) => typeof n === "string" && n.trim().includes(" ")
    );
    for (const n of names) {
      byKey.set(normalizeName(n), person);
      byKey.set(firstLastKey(n), person);
    }
  }

  // Match strictly against Federal officials and Governors (avoiding 7,300+ local/state homonyms)
  const offRes = await client.query<{
    id: number;
    full_name: string;
    role_title: string;
    category: string;
    state_code: string;
  }>(
    `SELECT o.id, o.full_name, o.role_title, j.category, TRIM(j.state_code) AS state_code
     FROM officials o
     JOIN jurisdictions j ON j.id = o.jurisdiction_id
     WHERE j.level = 'federal' OR j.category = 'governor'
     ORDER BY j.level, j.state_code, o.full_name`
  );

  let matched = 0;
  let skippedMismatch = 0;
  const matchedIds: number[] = [];

  for (const row of offRes.rows) {
    const exactKey = normalizeName(row.full_name);
    const flKey = firstLastKey(row.full_name);
    const nickKeys = KNOWN_CONGRESSIONAL_NICKNAMES[flKey] ?? [];

    const hit =
      byKey.get(exactKey) ??
      byKey.get(flKey) ??
      nickKeys.map((k) => byKey.get(k)).find(Boolean);

    if (!hit) continue;

    if (isOfficeMismatch(row.category, hit.short_bio)) {
      console.log(
        `  Skipped mismatch: [${row.id}] ${row.full_name} (${row.role_title}) vs ${hit.name} (${hit.short_bio})`
      );
      skippedMismatch++;
      continue;
    }

    const indexUrl =
      hit.url && /^https?:\/\//i.test(hit.url)
        ? hit.url
        : `https://epsteinexposed.com/persons/${encodeURIComponent(hit.slug)}`;

    await client.query(
      `INSERT INTO doj_record_mentions (
         official_id, external_person_id, person_slug,
         document_count, email_count, flight_count,
         context_note, index_url, doj_library_url, last_synced_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())
       ON CONFLICT (official_id) DO UPDATE
       SET external_person_id = EXCLUDED.external_person_id,
           person_slug = EXCLUDED.person_slug,
           document_count = EXCLUDED.document_count,
           email_count = EXCLUDED.email_count,
           flight_count = EXCLUDED.flight_count,
           context_note = EXCLUDED.context_note,
           index_url = EXCLUDED.index_url,
           doj_library_url = EXCLUDED.doj_library_url,
           last_synced_at = NOW()`,
      [
        Number(row.id),
        hit.id,
        hit.slug,
        Number(hit.stats?.documents ?? 0),
        Number(hit.stats?.emails ?? 0),
        Number(hit.stats?.flights ?? 0),
        hit.short_bio?.trim() || null,
        indexUrl,
        DOJ_EPSTEIN_LIBRARY_URL,
      ]
    );

    matchedIds.push(Number(row.id));
    matched++;
    console.log(
      `  ✓ [${row.id}] ${row.full_name} (${row.state_code}) -> ${hit.stats?.documents ?? 0} indexed DOJ docs`
    );
  }

  // Remove any previously synced rows no longer matched
  if (matchedIds.length > 0) {
    await client.query(
      `DELETE FROM doj_record_mentions WHERE official_id <> ALL($1::int[])`,
      [matchedIds]
    );
  }

  console.log(
    `\n✓ Synced DOJ EFTA mention index for ${matched} verified officials (${skippedMismatch} role mismatches skipped).`
  );
  return { matched, skippedMismatch };
}
