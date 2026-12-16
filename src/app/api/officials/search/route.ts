import { NextResponse } from "next/server";
import { searchOfficialsByName } from "@/lib/civic-service";
import { recordDailyTrafficMetric } from "@/lib/traffic-stats";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const q = (searchParams.get("q") ?? "").slice(0, 60);

    // Zero user data logged or stored; numeric/address inputs return empty results.
    const results = await searchOfficialsByName(q, 8);
    if (q.trim().length >= 3) {
      recordDailyTrafficMetric("official_search");
    }

    return NextResponse.json(
      { results },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("Failed to search officials:", error);
    return NextResponse.json(
      { results: [], error: "Unable to search officials right now." },
      { status: 500 }
    );
  }
}
