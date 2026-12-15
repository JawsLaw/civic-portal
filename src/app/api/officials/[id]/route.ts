import { NextRequest, NextResponse } from "next/server";
import { getOfficialDetail } from "@/lib/civic-service";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const officialId = Number.parseInt(id, 10);
    if (!Number.isInteger(officialId) || officialId <= 0) {
      return NextResponse.json(
        { error: "Invalid official ID." },
        { status: 400 }
      );
    }

    const detail = await getOfficialDetail(officialId);
    if (!detail) {
      return NextResponse.json(
        { error: "Official record not found." },
        { status: 404 }
      );
    }

    return NextResponse.json(detail, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: "Unable to load official record." },
      { status: 500 }
    );
  }
}
