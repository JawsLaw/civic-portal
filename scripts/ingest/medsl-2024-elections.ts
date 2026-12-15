import zlib from "node:zlib";
import type { Client } from "pg";
import { US_STATES, slugifyDistrict, stateOcdPrefix } from "./state-fips";
import {
  formatCandidateName,
  matchesPersonName,
  normalizePartyLabel,
  type FederalIncumbentIndex,
} from "./incumbency";

/**
 * Ingests FULL certified 2024 General Election candidate rosters (winner + all opponents, parties,
 * votes, vote share %, and accurate incumbency for Federal House) across all 50 states + DC
 * from MEDSL's official GitHub archive (`MEDSL/2024-elections-official`).
 */

function extractFirstCsvFromZip(buf: Buffer): string | null {
  let eocdOffset = -1;
  const minOffset = Math.max(0, buf.length - 65557);
  for (let i = buf.length - 22; i >= minOffset; i--) {
    if (
      buf[i] === 0x50 &&
      buf[i + 1] === 0x4b &&
      buf[i + 2] === 0x05 &&
      buf[i + 3] === 0x06
    ) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) return null;

  const entryCount = buf.readUInt16LE(eocdOffset + 10);
  let cdOffset = buf.readUInt32LE(eocdOffset + 16);

  for (let n = 0; n < entryCount; n++) {
    if (
      cdOffset + 46 > buf.length ||
      buf.readUInt32LE(cdOffset) !== 0x02014b50
    ) {
      break;
    }
    const compressionMethod = buf.readUInt16LE(cdOffset + 10);
    const compressedSize = buf.readUInt32LE(cdOffset + 20);
    const fileNameLen = buf.readUInt16LE(cdOffset + 28);
    const extraLen = buf.readUInt16LE(cdOffset + 30);
    const commentLen = buf.readUInt16LE(cdOffset + 32);
    const localHeaderOffset = buf.readUInt32LE(cdOffset + 42);

    const fileName = buf
      .subarray(cdOffset + 46, cdOffset + 46 + fileNameLen)
      .toString("utf8");

    cdOffset += 46 + fileNameLen + extraLen + commentLen;

    if (
      !fileName.toLowerCase().endsWith(".csv") ||
      fileName.startsWith("__MACOSX")
    ) {
      continue;
    }

    const localNameLen = buf.readUInt16LE(localHeaderOffset + 26);
    const localExtraLen = buf.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const compressedSlice = buf.subarray(dataStart, dataStart + compressedSize);

    if (compressionMethod === 0) {
      return compressedSlice.toString("utf8");
    }
    if (compressionMethod === 8) {
      return zlib.inflateRawSync(compressedSlice).toString("utf8");
    }
  }
  return null;
}

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      out.push(field);
      field = "";
    } else if (ch !== "\r") {
      field += ch;
    }
  }
  out.push(field);
  return out;
}

function mapOfficeToCategory(officeRaw: string): string | null {
  const o = officeRaw.trim().toUpperCase();
  if (
    /^(U\.?S\.?\s+HOUSE|US\s+HOUSE|U\.?S\.?\s+REPRESENTATIVE|REPRESENTATIVE IN CONGRESS)/.test(
      o
    )
  ) {
    return "us_house";
  }
  if (/^GOVERNOR$/.test(o) || /^STATE GOVERNOR$/.test(o)) {
    return "governor";
  }
  if (/^(STATE\s+SENAT|SENATE\s+DISTRICT|STATE\s+LEGISLATURE)/.test(o)) {
    return "state_senate";
  }
  if (
    /^(STATE\s+HOUSE|STATE\s+REPRESENTATIVE|STATE\s+ASSEMBLY|HOUSE\s+OF\s+DELEGATES|GENERAL\s+ASSEMBLY|HOUSE\s+OF\s+REPRESENTATIVES)/.test(
      o
    ) &&
    !/\b(U\.?S\.?|UNITED STATES)\b/.test(o)
  ) {
    return "state_house";
  }
  return null;
}

function buildOcdCandidates(
  stateAbbr: string,
  category: string,
  districtRaw: string
): { ocdCandidates: string[]; houseDistrictNum?: number } {
  const prefix = stateOcdPrefix(stateAbbr);
  if (category === "governor") return { ocdCandidates: [prefix] };

  const cleaned = districtRaw
    .trim()
    .replace(/^DISTRICT\s+/i, "")
    .replace(/^[A-Z]{2}-/i, "")
    .trim();
  const slug = slugifyDistrict(cleaned);
  if (!slug) return { ocdCandidates: [] };

  if (category === "us_house") {
    const out = [`${prefix}/cd:${slug}`];
    let distNum = /^\d+$/.test(slug) ? Number.parseInt(slug, 10) : 0;
    if (slug === "at-large" || slug === "0" || slug === "1") {
      out.push(`${prefix}/cd:at-large`);
    }
    if (slug === "at-large") distNum = 0;
    return { ocdCandidates: out, houseDistrictNum: distNum };
  }
  if (category === "state_senate") {
    return { ocdCandidates: [`${prefix}/sldu:${slug}`] };
  }
  if (category === "state_house") {
    return { ocdCandidates: [`${prefix}/sldl:${slug}`] };
  }
  return { ocdCandidates: [] };
}

function isNonCandidateLabel(name: string): boolean {
  const u = name.trim().toUpperCase();
  if (!u) return true;
  if (
    /^(OVERVOTES?|UNDERVOTES?|OVER\s+VOTES?|UNDER\s+VOTES?|BLANK|BLANKS|TOTAL|TOTAL\s+VOTES.*|CAST\s+VOTES.*|VOTES\s+CAST.*|BALLOTS\s+CAST.*|REGISTERED\s+VOTERS.*|TURNOUT.*|SCATTERING|SCATTERED|WRITE[\s-]*INS?|MISC|MISCELLANEOUS|NO\s+CANDIDATE.*|VOID|SPOILED|REJECTED|UNRESOLVED|EXHAUSTED|CONTINUING|NONE\s+OF\s+THESE|NA|N\/A)$/.test(
      u
    )
  ) {
    return true;
  }
  return false;
}

export async function ingestMedsl2024Elections(
  client: Client,
  allowedStates: Set<string> | null,
  incumbentIndex: FederalIncumbentIndex
): Promise<{ inserted: number; racesMatched: number; statesProcessed: number }> {
  console.log(
    "Fetching MEDSL certified 2024 General Election full candidate rosters (U.S. House, Governors, State Legislatures)..."
  );

  const offRows = await client.query<{
    official_id: number;
    jurisdiction_id: number;
    category: string;
    state_code: string;
    external_ocd_id: string | null;
    full_name: string;
    party: string | null;
    term_start: Date | string | null;
  }>(
    `SELECT o.id AS official_id, o.jurisdiction_id, j.category, TRIM(j.state_code) AS state_code, j.external_ocd_id, o.full_name, o.party, o.term_start
     FROM officials o
     JOIN jurisdictions j ON j.id = o.jurisdiction_id
     WHERE j.category IN ('us_house', 'governor', 'state_senate', 'state_house')`
  );

  const officialsByCatOcd = new Map<
    string,
    Array<{
      officialId: number;
      jurisdictionId: number;
      fullName: string;
      party: string | null;
      termStart: string | null;
    }>
  >();
  for (const r of offRows.rows) {
    if (!r.external_ocd_id) continue;
    const key = `${r.category}|${r.external_ocd_id}`;
    const list = officialsByCatOcd.get(key) ?? [];
    const ts =
      r.term_start instanceof Date
        ? r.term_start.toISOString().slice(0, 10)
        : r.term_start
          ? String(r.term_start).slice(0, 10)
          : null;
    list.push({
      officialId: Number(r.official_id),
      jurisdictionId: Number(r.jurisdiction_id),
      fullName: r.full_name,
      party: r.party,
      termStart: ts,
    });
    officialsByCatOcd.set(key, list);
  }

  const existing = await client.query<{
    jurisdiction_id: number;
    election_date: Date | string;
    candidate_name: string | null;
  }>(
    `SELECT jurisdiction_id, election_date, candidate_name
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
      `${Number(e.jurisdiction_id)}|${dt}|${(e.candidate_name ?? "").toLowerCase()}`
    );
  }

  const targetStates = US_STATES.filter(
    (s) => !allowedStates || allowedStates.has(s.abbr)
  );

  const toInsert: Array<{
    jurisdictionId: number;
    officialId: number | null;
    electionDate: string;
    candidateName: string;
    candidateParty: string | null;
    isIncumbent: boolean | null;
    voteCount: number;
    voteSharePct: number;
    wonRace: boolean;
  }> = [];

  let statesProcessed = 0;
  let racesMatched = 0;

  for (let i = 0; i < targetStates.length; i += 4) {
    const batch = targetStates.slice(i, i + 4);
    await Promise.all(
      batch.map(async (st) => {
        const zipUrl = `https://raw.githubusercontent.com/MEDSL/2024-elections-official/main/individual_states/${st.abbr.toLowerCase()}24.zip`;
        try {
          const res = await fetch(zipUrl, {
            headers: { "User-Agent": "civic-portal-prealpha-ingest/0.1" },
          });
          if (!res.ok) return;
          const arrayBuf = await res.arrayBuffer();
          const csvText = extractFirstCsvFromZip(Buffer.from(arrayBuf));
          if (!csvText) return;

          const lines = csvText.split("\n");
          if (lines.length < 2) return;

          const headers = splitCsvLine(lines[0]).map((h) =>
            h.replace(/^\uFEFF/, "").trim().toLowerCase()
          );
          const idxOffice = headers.indexOf("office");
          const idxPartySimp = headers.indexOf("party_simplified");
          const idxPartyDet = headers.indexOf("party_detailed");
          const idxMode = headers.indexOf("mode");
          const idxVotes = headers.indexOf("votes");
          const idxCand = headers.indexOf("candidate");
          const idxDistrict = headers.indexOf("district");
          const idxStage = headers.indexOf("stage");
          const idxDate = headers.indexOf("date");

          if (idxOffice === -1 || idxVotes === -1 || idxCand === -1) return;

          interface CandAgg {
            votes: number;
            party: string | null;
          }
          interface RaceAgg {
            category: string;
            district: string;
            date: string;
            hasTotalMode: boolean;
            totalModeVotes: Map<string, CandAgg>;
            splitModeVotes: Map<string, CandAgg>;
          }
          const raceMap = new Map<string, RaceAgg>();

          for (let li = 1; li < lines.length; li++) {
            const line = lines[li];
            if (!line) continue;
            if (
              !/HOUSE|SENAT|GOVERNOR|ASSEMBLY|DELEGATE|REPRESENTATIVE|LEGISLATURE/i.test(
                line
              )
            ) {
              continue;
            }
            const cols = splitCsvLine(line);
            const stage = (cols[idxStage] ?? "GEN").trim().toUpperCase();
            if (stage && stage !== "GEN") continue;

            const category = mapOfficeToCategory(cols[idxOffice] ?? "");
            if (!category) continue;

            const cand = (cols[idxCand] ?? "").trim();
            if (isNonCandidateLabel(cand)) continue;

            const votes = Math.round(Number(cols[idxVotes]) || 0);
            if (votes <= 0) continue;

            const district = (cols[idxDistrict] ?? "").trim();
            const mode = (cols[idxMode] ?? "TOTAL").trim().toUpperCase();
            const dateStr =
              (cols[idxDate] ?? "2024-11-05").trim().slice(0, 10) ||
              "2024-11-05";
            const party =
              normalizePartyLabel(cols[idxPartySimp]) ??
              normalizePartyLabel(cols[idxPartyDet]);

            const rKey = `${category}|${district}`;
            let agg = raceMap.get(rKey);
            if (!agg) {
              agg = {
                category,
                district,
                date: /^\d{4}-\d{2}-\d{2}$/.test(dateStr)
                  ? dateStr
                  : "2024-11-05",
                hasTotalMode: false,
                totalModeVotes: new Map(),
                splitModeVotes: new Map(),
              };
              raceMap.set(rKey, agg);
            }

            const targetMap =
              mode === "TOTAL" || mode === ""
                ? ((agg.hasTotalMode = true), agg.totalModeVotes)
                : agg.splitModeVotes;

            const prev = targetMap.get(cand);
            if (prev) {
              prev.votes += votes;
              if (!prev.party && party) prev.party = party;
            } else {
              targetMap.set(cand, { votes, party });
            }
          }

          for (const race of raceMap.values()) {
            const candVotes = race.hasTotalMode
              ? race.totalModeVotes
              : race.splitModeVotes;
            if (candVotes.size === 0) continue;

            const { ocdCandidates, houseDistrictNum } = buildOcdCandidates(
              st.abbr,
              race.category,
              race.district
            );
            let matchedOfficials:
              | Array<{
                  officialId: number;
                  jurisdictionId: number;
                  fullName: string;
                  party: string | null;
                  termStart: string | null;
                }>
              | undefined;
            for (const ocd of ocdCandidates) {
              const found = officialsByCatOcd.get(`${race.category}|${ocd}`);
              if (found && found.length > 0) {
                matchedOfficials = found;
                break;
              }
            }
            if (!matchedOfficials || matchedOfficials.length === 0) continue;

            const sorted = Array.from(candVotes.entries()).sort(
              (a, b) => b[1].votes - a[1].votes
            );
            const totalVotes = sorted.reduce((acc, [, v]) => acc + v.votes, 0);
            if (totalVotes <= 0) continue;
            const maxVotes = sorted[0][1].votes;

            const jurisdictionId = matchedOfficials[0].jurisdictionId;
            const allowLastOnly = matchedOfficials.length === 1;

            // Map candidates in this race to sitting officials if applicable
            const candToOfficial = new Map<
              string,
              {
                officialId: number;
                jurisdictionId: number;
                fullName: string;
                party: string | null;
                termStart: string | null;
              }
            >();
            for (const [candName] of sorted) {
              const off =
                matchedOfficials.find((o) =>
                  matchesPersonName(candName, o.fullName, false)
                ) ??
                matchedOfficials.find((o) =>
                  matchesPersonName(candName, o.fullName, allowLastOnly)
                );
              if (off) candToOfficial.set(candName, off);
            }

            // Require at least one candidate to match a sitting official in this jurisdiction
            if (candToOfficial.size === 0) continue;
            racesMatched++;

            // Determine accurate federal incumbency for U.S. House (including at-large)
            let seatHolders: string[] | null = null;
            if (race.category === "us_house") {
              const holders = incumbentIndex.getSeatHoldersOnDate(
                st.abbr,
                "rep",
                race.date,
                houseDistrictNum ?? 0
              );
              const altHolders =
                holders.length === 0 && houseDistrictNum === 1
                  ? incumbentIndex.getSeatHoldersOnDate(
                      st.abbr,
                      "rep",
                      race.date,
                      0
                    )
                  : [];
              seatHolders = [...holders, ...altHolders];
            }

            // Keep top candidates (>= 0.5% share or top 2, max 6 per race)
            const kept = sorted.filter(
              ([, agg], idx) =>
                idx < 2 || (idx < 6 && agg.votes / totalVotes >= 0.005)
            );

            for (const [candRaw, agg] of kept) {
              const off = candToOfficial.get(candRaw);
              const displayName = off
                ? off.fullName
                : formatCandidateName(candRaw);
              const dedupeKey = `${jurisdictionId}|${race.date}|${displayName.toLowerCase()}`;
              if (existingSet.has(dedupeKey)) continue;
              existingSet.add(dedupeKey);

              let isIncumbent: boolean | null = null;
              if (seatHolders !== null) {
                isIncumbent = seatHolders.some((holder) =>
                  matchesPersonName(candRaw, holder, allowLastOnly)
                );
              } else if (off?.termStart && off.termStart < race.date) {
                isIncumbent = true;
              }

              const pct =
                Math.min(
                  100,
                  Math.round((agg.votes / totalVotes) * 10000) / 100
                );

              // Multi-member districts can have multiple winners
              const seatCount = matchedOfficials.length;
              const rankIdx = sorted.findIndex(([c]) => c === candRaw);
              const wonRace =
                seatCount > 1
                  ? rankIdx >= 0 && rankIdx < seatCount
                  : agg.votes === maxVotes;

              toInsert.push({
                jurisdictionId,
                officialId: off ? off.officialId : null,
                electionDate: race.date,
                candidateName: displayName,
                candidateParty: agg.party ?? off?.party ?? null,
                isIncumbent,
                voteCount: agg.votes,
                voteSharePct: pct,
                wonRace,
              });
            }
          }

          statesProcessed++;
        } catch (err) {
          console.warn(
            `  Warning: skipped MEDSL 2024 archive for ${st.abbr}:`,
            err instanceof Error ? err.message : err
          );
        }
      })
    );
  }

  for (let i = 0; i < toInsert.length; i += 300) {
    const slice = toInsert.slice(i, i + 300);
    const values: unknown[] = [];
    const ph: string[] = [];
    slice.forEach((r, idx) => {
      const b = idx * 9;
      ph.push(
        `($${b + 1}, $${b + 2}, $${b + 3}, 'general', 'completed', $${b + 4}, $${b + 5}, $${b + 6}, $${b + 7}, $${b + 8}, $${b + 9})`
      );
      values.push(
        r.jurisdictionId,
        r.officialId,
        r.electionDate,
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
    `✓ MEDSL 2024 full rosters synced across ${statesProcessed} states: ${toInsert.length} candidate rows across ${racesMatched} races`
  );
  return { inserted: toInsert.length, racesMatched, statesProcessed };
}
