import type { Client } from "pg";
import {
  formatCandidateName,
  matchesPersonName,
  normalizePartyLabel,
  type FederalIncumbentIndex,
} from "./incumbency";

/**
 * Ingests FULL certified U.S. Senate General Election rosters (winner + all opponents, parties,
 * vote totals, vote shares, and accurate incumbency) for 2018–2024 from MEDSL Harvard Dataverse.
 */

const MEDSL_SENATE_URL =
  "https://dataverse.harvard.edu/api/access/datafile/13887039";

const GENERAL_ELECTION_DATES: Record<number, string> = {
  2018: "2018-11-06",
  2020: "2020-11-03",
  2022: "2022-11-08",
  2024: "2024-11-05",
};

function stripQuotes(s: string | undefined): string {
  if (!s) return "";
  const t = s.trim();
  return t.startsWith('"') && t.endsWith('"') ? t.slice(1, -1).trim() : t;
}

export async function ingestMedslSenateElections(
  client: Client,
  allowedStates: Set<string> | null,
  incumbentIndex: FederalIncumbentIndex
): Promise<{ inserted: number; racesMatched: number }> {
  console.log(
    "Fetching MEDSL certified U.S. Senate full election rosters (2018–2024)..."
  );
  const res = await fetch(MEDSL_SENATE_URL, {
    headers: { "User-Agent": "civic-portal-prealpha-ingest/0.1" },
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch MEDSL Senate file: HTTP ${res.status}`);
  }
  const text = await res.text();
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return { inserted: 0, racesMatched: 0 };

  const headers = lines[0].split("\t").map((h) => stripQuotes(h));
  const idxYear = headers.indexOf("year");
  const idxStatePo = headers.indexOf("state_po");
  const idxStage = headers.indexOf("stage");
  const idxSpecial = headers.indexOf("special");
  const idxCand = headers.indexOf("candidate");
  const idxPartyDetailed = headers.indexOf("party_detailed");
  const idxPartySimplified = headers.indexOf("party_simplified");
  const idxVotes = headers.indexOf("candidatevotes");
  const idxTotal = headers.indexOf("totalvotes");

  const senRows = await client.query<{
    official_id: number;
    jurisdiction_id: number;
    state_code: string;
    full_name: string;
  }>(
    `SELECT o.id AS official_id, o.jurisdiction_id, TRIM(j.state_code) AS state_code, o.full_name
     FROM officials o
     JOIN jurisdictions j ON j.id = o.jurisdiction_id
     WHERE j.level = 'federal' AND j.category = 'us_senate'`
  );

  const senatorsByState = new Map<
    string,
    Array<{ officialId: number; jurisdictionId: number; fullName: string }>
  >();
  for (const r of senRows.rows) {
    const list = senatorsByState.get(r.state_code) ?? [];
    list.push({
      officialId: Number(r.official_id),
      jurisdictionId: Number(r.jurisdiction_id),
      fullName: r.full_name,
    });
    senatorsByState.set(r.state_code, list);
  }

  interface CandidateAgg {
    votes: number;
    party: string | null;
  }

  interface RaceBucket {
    year: number;
    statePo: string;
    isSpecial: boolean;
    totalVotes: number;
    candidates: Map<string, CandidateAgg>;
  }
  const races = new Map<string, RaceBucket>();

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split("\t");
    const year = Number.parseInt(stripQuotes(cols[idxYear]), 10);
    if (year < 2018 || year > 2024) continue;
    const stage = stripQuotes(cols[idxStage]).toLowerCase();
    if (stage !== "gen") continue;

    const statePo = stripQuotes(cols[idxStatePo]).toUpperCase();
    if (allowedStates && !allowedStates.has(statePo)) continue;
    if (!senatorsByState.has(statePo)) continue;

    const isSpecial = stripQuotes(cols[idxSpecial]).toLowerCase() === "true";
    const candRaw = stripQuotes(cols[idxCand]);
    if (
      !candRaw ||
      /^(blank|overvotes|undervotes|other|scattering|writein|write-in|na)$/i.test(
        candRaw
      )
    ) {
      continue;
    }

    const votes = Math.round(Number(stripQuotes(cols[idxVotes])) || 0);
    const total = Math.round(Number(stripQuotes(cols[idxTotal])) || 0);
    if (votes <= 0) continue;

    const party =
      normalizePartyLabel(stripQuotes(cols[idxPartySimplified])) ??
      normalizePartyLabel(stripQuotes(cols[idxPartyDetailed]));

    const raceKey = `${year}|${statePo}|${isSpecial ? "special" : "general"}`;
    let bucket = races.get(raceKey);
    if (!bucket) {
      bucket = {
        year,
        statePo,
        isSpecial,
        totalVotes: total,
        candidates: new Map<string, CandidateAgg>(),
      };
      races.set(raceKey, bucket);
    }
    if (total > bucket.totalVotes) bucket.totalVotes = total;
    const prev = bucket.candidates.get(candRaw);
    if (prev) {
      prev.votes += votes;
      if (!prev.party && party) prev.party = party;
    } else {
      bucket.candidates.set(candRaw, { votes, party });
    }
  }

  const existing = await client.query<{
    jurisdiction_id: number;
    election_date: Date | string;
    election_type: string;
    candidate_name: string | null;
  }>(
    `SELECT jurisdiction_id, election_date, election_type, candidate_name
     FROM elections
     WHERE status = 'completed'`
  );
  const existingSet = new Set<string>();
  for (const e of existing.rows) {
    const dt =
      e.election_date instanceof Date
        ? e.election_date.toISOString().slice(0, 10)
        : String(e.election_date).slice(0, 10);
    existingSet.add(
      `${Number(e.jurisdiction_id)}|${dt}|${e.election_type}|${(e.candidate_name ?? "").toLowerCase()}`
    );
  }

  const toInsert: Array<{
    jurisdictionId: number;
    officialId: number | null;
    electionDate: string;
    electionType: "general" | "special";
    candidateName: string;
    candidateParty: string | null;
    isIncumbent: boolean;
    voteCount: number;
    voteSharePct: number;
    wonRace: boolean;
  }> = [];

  let racesMatched = 0;

  for (const race of races.values()) {
    const stateSenators = senatorsByState.get(race.statePo) ?? [];
    if (stateSenators.length === 0) continue;

    // Sort all candidates in this race by vote count descending
    const sorted = Array.from(race.candidates.entries()).sort(
      (a, b) => b[1].votes - a[1].votes
    );
    if (sorted.length === 0) continue;

    // Only ingest Senate races where at least one sitting Senator ran
    const sittingMatches = new Map<
      string,
      { officialId: number; jurisdictionId: number; fullName: string }
    >();
    let jurisdictionId: number | null = null;
    for (const [candName] of sorted) {
      const m = stateSenators.find((s) => matchesPersonName(candName, s.fullName));
      if (m) {
        sittingMatches.set(candName, m);
        jurisdictionId = m.jurisdictionId;
      }
    }
    if (!jurisdictionId) continue;
    racesMatched++;

    const maxVotes = sorted[0][1].votes;
    const sumCandVotes = sorted.reduce((acc, [, v]) => acc + v.votes, 0);
    const denom = race.totalVotes >= sumCandVotes ? race.totalVotes : sumCandVotes;
    if (denom <= 0) continue;

    const electionDate =
      GENERAL_ELECTION_DATES[race.year] ?? `${race.year}-11-05`;
    const electionType = race.isSpecial ? "special" : "general";
    const seatHolders = incumbentIndex.getSeatHoldersOnDate(
      race.statePo,
      "sen",
      electionDate
    );

    // Keep top candidates (>= 0.5% share or top 2, max 6 per race)
    const kept = sorted.filter(
      ([, agg], idx) => idx < 2 || (idx < 6 && agg.votes / denom >= 0.005)
    );

    for (const [candRaw, agg] of kept) {
      const sitting = sittingMatches.get(candRaw);
      const displayName = sitting ? sitting.fullName : formatCandidateName(candRaw);
      const dedupeKey = `${jurisdictionId}|${electionDate}|${electionType}|${displayName.toLowerCase()}`;
      if (existingSet.has(dedupeKey)) continue;
      existingSet.add(dedupeKey);

      const isIncumbent = seatHolders.some((holder) =>
        matchesPersonName(candRaw, holder)
      );
      const pct = Math.min(100, Math.round((agg.votes / denom) * 10000) / 100);

      toInsert.push({
        jurisdictionId,
        officialId: sitting ? sitting.officialId : null,
        electionDate,
        electionType,
        candidateName: displayName,
        candidateParty: agg.party,
        isIncumbent,
        voteCount: agg.votes,
        voteSharePct: pct,
        wonRace: agg.votes === maxVotes,
      });
    }
  }

  for (let i = 0; i < toInsert.length; i += 200) {
    const slice = toInsert.slice(i, i + 200);
    const values: unknown[] = [];
    const ph: string[] = [];
    slice.forEach((r, idx) => {
      const b = idx * 10;
      ph.push(
        `($${b + 1}, $${b + 2}, $${b + 3}, $${b + 4}, 'completed', $${b + 5}, $${b + 6}, $${b + 7}, $${b + 8}, $${b + 9}, $${b + 10})`
      );
      values.push(
        r.jurisdictionId,
        r.officialId,
        r.electionDate,
        r.electionType,
        r.candidateName,
        r.candidateParty,
        r.isIncumbent,
        r.voteCount,
        r.voteSharePct,
        r.wonRace
      );
    });
    await client.query(
      `INSERT INTO elections (
         jurisdiction_id, official_id, election_date, election_type, status,
         candidate_name, candidate_party, is_incumbent, vote_count, vote_share_pct, won_race
       ) VALUES ${ph.join(", ")}`,
      values
    );
  }

  console.log(
    `✓ MEDSL U.S. Senate full rosters synced: ${toInsert.length} candidate rows across ${racesMatched} races`
  );
  return { inserted: toInsert.length, racesMatched };
}
