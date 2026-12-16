import { NextResponse } from "next/server";
import { parseOfficialIdsParam } from "@/lib/format";
import { compareOfficialsVotes } from "@/lib/votes-service";
import { recordDailyTrafficMetric } from "@/lib/traffic-stats";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    // Only public numeric official IDs are accepted; no user data is logged or stored.
    const officialIds = parseOfficialIdsParam(searchParams.get("o"), 6);

    const result = await compareOfficialsVotes(officialIds);
    if (officialIds.length > 0) {
      recordDailyTrafficMetric("votes_compare");
    }

    return NextResponse.json(result, {
      headers: {
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Failed to compare official votes:", error);
    return NextResponse.json(
      { error: "Unable to compare voting records right now." },
      { status: 500 }
    );
  }
}
