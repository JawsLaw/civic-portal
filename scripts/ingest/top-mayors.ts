import type { Client } from "pg";
import { STATE_EXECUTIVE_PORTALS } from "../../src/lib/state-executive-portals";
import {
  US_STATES,
  ensureJurisdiction,
  ensureUpcomingElection,
  slugifyPlace,
  stateOcdPrefix,
  upsertOfficialByNameAndJurisdiction,
} from "./state-fips";

const STATE_BY_NAME = new Map(
  US_STATES.map((s) => [s.name.toLowerCase(), s])
);

interface SparqlBinding {
  cityLabel?: { value: string };
  stateLabel?: { value: string };
  mayorLabel?: { value: string };
  govLabel?: { value: string };
  partyLabel?: { value: string };
  website?: { value: string };
  startTime?: { value: string };
}

/**
 * Ingests all 50 State Governors + current Mayors of major U.S. cities (population >= 150,000)
 * from Wikidata public SPARQL with neutral executive governance notes.
 */
export async function ingestGovernorsAndTopMayors(
  client: Client,
  allowedStates: Set<string> | null
): Promise<{ governors: number; mayors: number }> {
  const governors = await ingestStateGovernors(client, allowedStates);
  const mayors = await ingestTopCityMayors(client, allowedStates);
  return { governors, mayors };
}

async function ingestStateGovernors(
  client: Client,
  allowedStates: Set<string> | null
): Promise<number> {
  const sparql = `
SELECT DISTINCT ?stateLabel ?govLabel ?partyLabel ?website ?startTime WHERE {
  ?state wdt:P31 wd:Q35657;
         p:P6 ?govStmt.
  ?govStmt ps:P6 ?gov.
  FILTER NOT EXISTS { ?govStmt pq:P582 ?endTime. }
  OPTIONAL { ?govStmt pq:P580 ?startTime. }
  OPTIONAL { ?gov wdt:P102 ?party. }
  OPTIONAL { ?state wdt:P856 ?website. }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}
LIMIT 100
`.trim();

  console.log("Fetching current U.S. State Governors from Wikidata public SPARQL...");
  const url = `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(sparql)}`;

  try {
    const res = await fetch(url, {
      headers: {
        Accept: "application/sparql-results+json",
        "User-Agent": "civic-portal-prealpha-ingest/0.1 (nonpartisan civic directory)",
      },
    });
    if (!res.ok) {
      console.warn(`  Wikidata Governors SPARQL returned HTTP ${res.status}; skipping.`);
      return 0;
    }
    const data = (await res.json()) as {
      results?: { bindings?: SparqlBinding[] };
    };
    const seen = new Set<string>();
    let count = 0;

    for (const b of data.results?.bindings ?? []) {
      const stateName = b.stateLabel?.value?.trim();
      const govName = b.govLabel?.value?.trim();
      if (!stateName || !govName || /^Q\d+$/.test(govName)) continue;

      const stMeta = STATE_BY_NAME.get(stateName.toLowerCase());
      if (!stMeta) continue;
      if (allowedStates && !allowedStates.has(stMeta.abbr)) continue;
      if (seen.has(stMeta.abbr)) continue;
      seen.add(stMeta.abbr);

      const jurisdictionId = await ensureJurisdiction(client, {
        level: "state",
        category: "governor",
        stateCode: stMeta.abbr,
        name: `State of ${stMeta.name} — Governor`,
        externalOcdId: stateOcdPrefix(stMeta.abbr),
      });

      const rawParty = b.partyLabel?.value?.trim() ?? null;
      const party =
        rawParty && !/^Q\d+$/.test(rawParty)
          ? /democrat/i.test(rawParty)
            ? "Democratic"
            : /republican/i.test(rawParty)
              ? "Republican"
              : /independent/i.test(rawParty)
                ? "Independent"
                : rawParty.replace(/ Party$/i, "")
          : null;

      const officialGovUrl =
        STATE_EXECUTIVE_PORTALS[stMeta.abbr]?.governorSiteUrl ??
        b.website?.value ??
        null;

      const officialId = await upsertOfficialByNameAndJurisdiction(client, {
        jurisdictionId,
        fullName: govName,
        roleTitle: `Governor of ${stMeta.name}`,
        party,
        termStart: b.startTime?.value ? b.startTime.value.slice(0, 10) : null,
        termEnd: null,
        officePhone: null,
        websiteUrl: officialGovUrl,
        emailOrForm: officialGovUrl,
        governanceNote: `Governors serve as state chief executives rather than legislative roll-call voters. Official bill signings, vetoes, executive orders, and agency directives are published on the official State of ${stMeta.name} portal.`,
      });

      await ensureUpcomingElection(client, {
        jurisdictionId,
        officialId,
        electionDate: stMeta.nextGovElection,
        electionType: "general",
        status: "projected",
      });

      count++;
    }

    console.log(`✓ State Governors synced: ${count}`);
    return count;
  } catch (err) {
    console.warn(
      "  Warning: Wikidata Governor sync skipped:",
      err instanceof Error ? err.message : err
    );
    return 0;
  }
}

export async function ingestTopCityMayors(
  client: Client,
  allowedStates: Set<string> | null
): Promise<number> {
  const sparql = `
SELECT DISTINCT ?cityLabel ?stateLabel ?mayorLabel ?partyLabel ?website ?startTime WHERE {
  ?city wdt:P31/wdt:P279* wd:Q1093829;
        wdt:P17 wd:Q30;
        wdt:P1082 ?pop;
        wdt:P131+ ?state;
        p:P6 ?mayorStmt.
  ?state wdt:P31 wd:Q35657.
  FILTER(?pop >= 150000)
  ?mayorStmt ps:P6 ?mayor.
  FILTER NOT EXISTS { ?mayorStmt pq:P582 ?endTime. }
  OPTIONAL { ?mayorStmt pq:P580 ?startTime. }
  OPTIONAL { ?mayor wdt:P102 ?party. }
  OPTIONAL { ?city wdt:P856 ?website. }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}
LIMIT 300
`.trim();

  console.log("Fetching major U.S. city mayors from Wikidata public SPARQL...");
  const url = `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(sparql)}`;

  try {
    const res = await fetch(url, {
      headers: {
        Accept: "application/sparql-results+json",
        "User-Agent": "civic-portal-prealpha-ingest/0.1 (nonpartisan civic directory)",
      },
    });
    if (!res.ok) {
      console.warn(`  Wikidata Mayors SPARQL returned HTTP ${res.status}; skipping.`);
      return 0;
    }

    const data = (await res.json()) as {
      results?: { bindings?: SparqlBinding[] };
    };
    const bindings = data.results?.bindings ?? [];
    const seenCity = new Set<string>();
    let count = 0;

    for (const b of bindings) {
      const cityName = b.cityLabel?.value?.trim();
      const stateName = b.stateLabel?.value?.trim();
      const mayorName = b.mayorLabel?.value?.trim();
      if (!cityName || !stateName || !mayorName) continue;
      if (/^Q\d+$/.test(mayorName) || /^Q\d+$/.test(cityName)) continue;

      const stMeta = STATE_BY_NAME.get(stateName.toLowerCase());
      if (!stMeta) continue;
      if (allowedStates && !allowedStates.has(stMeta.abbr)) continue;

      const placeSlug = slugifyPlace(cityName);
      if (!placeSlug) continue;
      const dedupeKey = `${stMeta.abbr}|${placeSlug}`;
      if (seenCity.has(dedupeKey)) continue;
      seenCity.add(dedupeKey);

      const ocdId = `${stateOcdPrefix(stMeta.abbr)}/place:${placeSlug}`;
      const jurisdictionId = await ensureJurisdiction(client, {
        level: "municipal",
        category: "mayor",
        stateCode: stMeta.abbr,
        name: `City of ${cityName}`,
        externalOcdId: ocdId,
      });

      const rawParty = b.partyLabel?.value?.trim() ?? null;
      const party =
        rawParty && !/^Q\d+$/.test(rawParty)
          ? rawParty.replace(/ Party$/i, "")
          : "Nonpartisan";

      const termStart = b.startTime?.value
        ? b.startTime.value.slice(0, 10)
        : null;

      await upsertOfficialByNameAndJurisdiction(client, {
        jurisdictionId,
        fullName: mayorName,
        roleTitle: `Mayor of ${cityName}`,
        party,
        termStart,
        termEnd: null,
        officePhone: null,
        websiteUrl: b.website?.value ?? null,
        emailOrForm: b.website?.value ?? null,
        governanceNote: `Mayors serve as municipal executives rather than state or federal legislative roll-call voters. Refer to the official City of ${cityName} portal for charter details (mayor-council or council-manager), public meeting agendas, and municipal ordinances.`,
      });
      count++;
    }

    console.log(`✓ Major U.S. city mayors synced: ${count}`);
    return count;
  } catch (err) {
    console.warn(
      "  Warning: Wikidata mayor sync skipped:",
      err instanceof Error ? err.message : err
    );
    return 0;
  }
}
