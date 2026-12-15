import { NextResponse } from "next/server";
import { listRecentBills } from "@/lib/votes-service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const q = (searchParams.get("q") ?? "").slice(0, 120);
    const crossChamberOnly =
      searchParams.get("crossChamber") === "1" ||
      searchParams.get("crossChamber") === "true";
    const chamber = (searchParams.get("chamber") ?? "all").slice(0, 40);
    const limitRaw = Number.parseInt(searchParams.get("limit") ?? "100", 10);
    const limit = Number.isInteger(limitRaw)
      ? Math.min(200, Math.max(1, limitRaw))
      : 100;

    const result = await listRecentBills({
      q,
      crossChamberOnly,
      chamber,
      limit,
    });

    return NextResponse.json(result, {
      headers: {
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Failed to list bills:", error);
    return NextResponse.json(
      { error: "Unable to load legislative bills right now." },
      { status: 500 }
    );
  }
}
