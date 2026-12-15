/**
 * Transient Server-Side Voter Info Proxy (Google Civic Information API — voterinfoQuery)
 *
 * PRIVACY GUARANTEE:
 * - Proxies a user-entered street address server-side to Google's VIP-backed `voterinfoQuery`
 *   endpoint without forwarding visitor IPs, cookies, or browser headers.
 * - Immediately discards the street address in memory and NEVER writes it to any database,
 *   file, log, cookie, or response payload (even strips Google's `normalizedInput`).
 * - Returns ONLY public civic election data: election dates, polling places, early voting
 *   sites, ballot drop-off boxes, sample ballot contests, and official election admin links.
 */

export interface VoterLocationItem {
  name: string;
  address: string;
  hours: string | null;
  startDate: string | null;
  endDate: string | null;
  notes: string | null;
}

export interface VoterContestCandidate {
  name: string;
  party: string | null;
  candidateUrl: string | null;
}

export interface VoterContestItem {
  type: "office" | "referendum";
  title: string;
  districtName: string | null;
  subtitle: string | null;
  candidates: VoterContestCandidate[];
}

export interface VoterAdminLinks {
  electionInfoUrl: string | null;
  votingLocationFinderUrl: string | null;
  ballotInfoUrl: string | null;
  registrationUrl: string | null;
}

export type VoterInfoResponse =
  | {
      status: "ok";
      election: {
        name: string;
        electionDay: string;
      };
      mailOnly: boolean;
      pollingLocations: VoterLocationItem[];
      earlyVoteSites: VoterLocationItem[];
      dropOffLocations: VoterLocationItem[];
      contests: VoterContestItem[];
      adminLinks: VoterAdminLinks;
    }
  | {
      status: "no_active_election";
      message: string;
    }
  | {
      status: "unconfigured";
      message: string;
    }
  | {
      status: "error";
      message: string;
    };

interface GoogleCivicAddress {
  locationName?: string;
  line1?: string;
  line2?: string;
  line3?: string;
  city?: string;
  state?: string;
  zip?: string;
}

interface GoogleCivicLocation {
  address?: GoogleCivicAddress;
  notes?: string;
  pollingHours?: string;
  startDate?: string;
  endDate?: string;
}

interface GoogleCivicContest {
  type?: string;
  office?: string;
  referendumTitle?: string;
  referendumSubtitle?: string;
  referendumBrief?: string;
  district?: { name?: string };
  candidates?: Array<{
    name?: string;
    party?: string;
    candidateUrl?: string;
  }>;
}

interface GoogleCivicVoterInfoPayload {
  election?: {
    name?: string;
    electionDay?: string;
  };
  mailOnly?: boolean;
  pollingLocations?: GoogleCivicLocation[];
  earlyVoteSites?: GoogleCivicLocation[];
  dropOffLocations?: GoogleCivicLocation[];
  contests?: GoogleCivicContest[];
  state?: Array<{
    electionAdministrationBody?: {
      electionInfoUrl?: string;
      votingLocationFinderUrl?: string;
      ballotInfoUrl?: string;
      electionRegistrationUrl?: string;
    };
  }>;
  error?: {
    code?: number;
    message?: string;
  };
}

function formatCivicAddress(addr?: GoogleCivicAddress): {
  name: string;
  address: string;
} {
  const street = [addr?.line1, addr?.line2, addr?.line3]
    .map((s) => s?.trim())
    .filter(Boolean)
    .join(", ");
  const cityState = [addr?.city?.trim(), addr?.state?.trim()]
    .filter(Boolean)
    .join(", ");
  const cityStateZip = [cityState, addr?.zip?.trim()].filter(Boolean).join(" ");
  const fullAddress = [street, cityStateZip].filter(Boolean).join(", ");
  const name = addr?.locationName?.trim() || street || "Voting Location";
  return { name, address: fullAddress || name };
}

function normalizeLocations(
  raw?: GoogleCivicLocation[],
  limit = 12
): VoterLocationItem[] {
  if (!Array.isArray(raw)) return [];
  const out: VoterLocationItem[] = [];
  const seen = new Set<string>();
  for (const loc of raw) {
    const { name, address } = formatCivicAddress(loc.address);
    const dedupeKey = `${name.toLowerCase()}|${address.toLowerCase()}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    out.push({
      name,
      address,
      hours: loc.pollingHours?.trim() || null,
      startDate: loc.startDate?.trim() || null,
      endDate: loc.endDate?.trim() || null,
      notes: loc.notes?.trim() || null,
    });
    if (out.length >= limit) break;
  }
  return out;
}

function normalizeContests(
  raw?: GoogleCivicContest[],
  limit = 25
): VoterContestItem[] {
  if (!Array.isArray(raw)) return [];
  const out: VoterContestItem[] = [];
  for (const c of raw) {
    const isReferendum =
      c.type?.toLowerCase() === "referendum" || Boolean(c.referendumTitle);
    if (isReferendum) {
      const title = c.referendumTitle?.trim();
      if (!title) continue;
      out.push({
        type: "referendum",
        title,
        districtName: c.district?.name?.trim() || null,
        subtitle:
          c.referendumSubtitle?.trim() || c.referendumBrief?.trim() || null,
        candidates: [],
      });
    } else {
      const title = c.office?.trim();
      if (!title) continue;
      const candidates: VoterContestCandidate[] = Array.isArray(c.candidates)
        ? c.candidates
            .filter((cand) => Boolean(cand.name?.trim()))
            .slice(0, 12)
            .map((cand) => ({
              name: cand.name!.trim(),
              party: cand.party?.trim() || null,
              candidateUrl:
                cand.candidateUrl && /^https?:\/\//i.test(cand.candidateUrl)
                  ? cand.candidateUrl.trim()
                  : null,
            }))
        : [];
      out.push({
        type: "office",
        title,
        districtName: c.district?.name?.trim() || null,
        subtitle: null,
        candidates,
      });
    }
    if (out.length >= limit) break;
  }
  return out;
}

function safeHttpUrl(url?: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : null;
}

export function isVoterInfoConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CIVIC_API_KEY?.trim());
}

export async function lookupVoterInfoTransient(
  rawAddress: string
): Promise<VoterInfoResponse> {
  const apiKey = process.env.GOOGLE_CIVIC_API_KEY?.trim();
  if (!apiKey) {
    return {
      status: "unconfigured",
      message:
        "Live in-page polling lookup activates once the Voting Information Project API key is enabled. Use your state's official voter portal or the Voting Information Tool below.",
    };
  }

  const trimmed = rawAddress.trim();
  if (trimmed.length < 5) {
    return {
      status: "error",
      message:
        "Enter a street address (e.g., 123 Main St, City, State ZIP) to check precinct-specific polling places and sample ballots.",
    };
  }

  const url = new URL("https://www.googleapis.com/civicinfo/v2/voterinfo");
  url.searchParams.set("address", trimmed);
  url.searchParams.set("returnAllAvailableData", "true");
  url.searchParams.set("key", apiKey);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);

  try {
    const res = await fetch(url.toString(), {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: controller.signal,
    });

    const data = (await res
      .json()
      .catch(() => null)) as GoogleCivicVoterInfoPayload | null;

    if (!res.ok) {
      const upstreamMsg = data?.error?.message?.toLowerCase() ?? "";
      if (
        res.status === 400 &&
        (upstreamMsg.includes("election unknown") ||
          upstreamMsg.includes("no election") ||
          upstreamMsg.includes("not found") ||
          upstreamMsg.includes("no data"))
      ) {
        return {
          status: "no_active_election",
          message:
            "No active election polling places or sample ballots are currently published for this address. VIP feeds typically go live 30–45 days before an election.",
        };
      }
      if (res.status === 400 && upstreamMsg.includes("parse address")) {
        return {
          status: "error",
          message:
            "Could not match that address. Include a street number, street name, city, and state (or ZIP).",
        };
      }
      return {
        status: "error",
        message:
          "Live voter info service is temporarily unavailable. Use your state's official voter portal below.",
      };
    }

    if (!data?.election?.name) {
      return {
        status: "no_active_election",
        message:
          "No active election polling places or sample ballots are currently published for this address. VIP feeds typically go live 30–45 days before an election.",
      };
    }

    const adminBody = data.state?.[0]?.electionAdministrationBody;

    return {
      status: "ok",
      election: {
        name: data.election.name,
        electionDay: data.election.electionDay ?? "",
      },
      mailOnly: Boolean(data.mailOnly),
      pollingLocations: normalizeLocations(data.pollingLocations),
      earlyVoteSites: normalizeLocations(data.earlyVoteSites),
      dropOffLocations: normalizeLocations(data.dropOffLocations),
      contests: normalizeContests(data.contests),
      adminLinks: {
        electionInfoUrl: safeHttpUrl(adminBody?.electionInfoUrl),
        votingLocationFinderUrl: safeHttpUrl(
          adminBody?.votingLocationFinderUrl
        ),
        ballotInfoUrl: safeHttpUrl(adminBody?.ballotInfoUrl),
        registrationUrl: safeHttpUrl(adminBody?.electionRegistrationUrl),
      },
    };
  } catch {
    return {
      status: "error",
      message:
        "Live voter info lookup timed out. Use your state's official voter portal below.",
    };
  } finally {
    clearTimeout(timeout);
  }
}
