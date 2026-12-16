import { NextRequest, NextResponse } from "next/server";
import { getOfficialsByJurisdictionIds } from "@/lib/civic-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const param = request.nextUrl.searchParams.get("j") ?? "";
    const ids = param
      .split(",")
      .map((part) => Number.parseInt(part.trim(), 10))
      .filter((num) => Number.isInteger(num) && num > 0 && num < 1_000_000)
      .slice(0, 32);

    if (ids.length === 0) {
      return NextResponse.json(
        { error: "Provide one or more public jurisdiction IDs via ?j=1,2,3." },
        { status: 400 }
      );
    }

    const data = await getOfficialsByJurisdictionIds(ids);
    return NextResponse.json(data, {
      status: 200,
      headers: {
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to load officials for the requested jurisdictions." },
      { status: 500 }
    );
  }
}
