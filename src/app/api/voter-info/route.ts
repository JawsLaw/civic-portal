import { NextRequest, NextResponse } from "next/server";
import { lookupVoterInfoTransient } from "@/lib/voter-info";
import { recordDailyTrafficMetric } from "@/lib/traffic-stats";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate",
  Pragma: "no-cache",
};

// Lightweight non-IP global rate limit to protect upstream Google Civic API daily quota
const voterInfoTimestamps: number[] = [];
function allowVoterInfoRequest(): boolean {
  const now = Date.now();
  while (
    voterInfoTimestamps.length > 0 &&
    now - voterInfoTimestamps[0] > 60_000
  ) {
    voterInfoTimestamps.shift();
  }
  if (voterInfoTimestamps.length >= 60) return false;
  voterInfoTimestamps.push(now);
  return true;
}

/**
 * POST /api/voter-info
 * Transiently queries the VIP-backed Google Civic Information `voterinfoQuery` API
 * for Election Day polling places, early voting sites, ballot drop-off boxes, and sample ballots.
 *
 * PRIVACY: Uses POST so street addresses never appear in URLs or query strings.
 * Does NOT log, persist, or echo back the user's street address, and never forwards visitor IPs.
 */
export async function POST(request: NextRequest) {
  if (!allowVoterInfoRequest()) {
    return NextResponse.json(
      {
        status: "error",
        message: "Voter info lookup is busy. Please wait a moment and try again.",
      },
      { status: 429, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const body = (await request.json().catch(() => null)) as {
      address?: unknown;
    } | null;

    const rawAddress = typeof body?.address === "string" ? body.address : "";
    if (rawAddress.length > 240) {
      return NextResponse.json(
        {
          status: "error",
          message: "Address input is too long. Enter a street address with city and state or ZIP.",
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const result = await lookupVoterInfoTransient(rawAddress);
    recordDailyTrafficMetric("voter_info");
    return NextResponse.json(result, { status: 200, headers: NO_STORE_HEADERS });
  } catch {
    return NextResponse.json(
      {
        status: "error",
        message: "Unable to check live voter info right now.",
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
