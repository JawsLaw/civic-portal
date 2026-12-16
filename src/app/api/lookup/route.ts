import { NextRequest, NextResponse } from "next/server";
import { lookupJurisdictions } from "@/lib/civic-service";
import { recordDailyTrafficMetric } from "@/lib/traffic-stats";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate",
  Pragma: "no-cache",
};

// Lightweight non-IP global rate limit to protect upstream Census Geocoder in pre-alpha
const lookupTimestamps: number[] = [];
function allowLookupRequest(): boolean {
  const now = Date.now();
  while (lookupTimestamps.length > 0 && now - lookupTimestamps[0] > 60_000) {
    lookupTimestamps.shift();
  }
  if (lookupTimestamps.length >= 120) return false;
  lookupTimestamps.push(now);
  return true;
}

/**
 * POST /api/lookup
 * Resolves a 5-digit ZIP code or transient street address into public jurisdiction_id values
 * (or an inline split-ZIP disambiguator payload).
 *
 * PRIVACY: Uses POST so raw street addresses never appear in URLs or query strings.
 * Does NOT log, persist, or echo back the user's street address.
 */
export async function POST(request: NextRequest) {
  if (!allowLookupRequest()) {
    return NextResponse.json(
      { error: "Lookup service is busy. Please wait a moment and try again." },
      { status: 429, headers: NO_STORE_HEADERS }
    );
  }
  try {
    const body = (await request.json().catch(() => null)) as {
      input?: unknown;
      scopedZip?: unknown;
    } | null;

    const rawInput = typeof body?.input === "string" ? body.input : "";
    const scopedZip =
      typeof body?.scopedZip === "string" && /^\d{5}$/.test(body.scopedZip.trim())
        ? body.scopedZip.trim()
        : undefined;

    if (rawInput.length > 240) {
      return NextResponse.json(
        { error: "Input is too long. Enter a 5-digit ZIP code or street address." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const result = await lookupJurisdictions(rawInput, scopedZip);
    if (result.status === "resolved" || result.status === "ambiguous") {
      recordDailyTrafficMetric(
        result.status === "resolved" && result.resolvedVia === "transient_address"
          ? "lookup_address"
          : "lookup_zip"
      );
    }
    return NextResponse.json(result, { status: 200, headers: NO_STORE_HEADERS });
  } catch {
    return NextResponse.json(
      { error: "Unable to complete lookup right now." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
