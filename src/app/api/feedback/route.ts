import { NextRequest, NextResponse } from "next/server";
import {
  checkGlobalFeedbackRateLimit,
  isPreAlphaFeedbackEnabled,
  savePreAlphaFeedback,
  validateAndSanitizeFeedback,
} from "@/lib/prealpha-feedback";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate",
  Pragma: "no-cache",
};

/**
 * POST /api/feedback
 * Accepts ONLY { category, message, pagePath, attachments? } during pre-alpha testing.
 *
 * PRIVACY GUARANTEE:
 * - Active ONLY when ENABLE_PREALPHA_ERROR_LOGGING=true.
 * - Strips query strings so no lookup parameters (?j=...) or addresses are ever stored.
 * - Does NOT read, log, or store IP addresses, User-Agent headers, Referer headers, or cookies.
 * - Writes to standalone `prealpha_feedback` table with zero links to user or lookup tables.
 */
export async function POST(request: NextRequest) {
  if (!isPreAlphaFeedbackEnabled()) {
    return NextResponse.json(
      { error: "Feedback collection is currently disabled." },
      { status: 404, headers: NO_STORE_HEADERS }
    );
  }

  if (!checkGlobalFeedbackRateLimit()) {
    return NextResponse.json(
      { error: "Too many submissions right now. Please try again in a few minutes." },
      { status: 429, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const body = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    if (!body) {
      return NextResponse.json(
        { error: "Invalid request payload." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const validated = validateAndSanitizeFeedback({
      category: body.category,
      message: body.message,
      pagePath: body.pagePath,
      attachments: body.attachments,
    });

    if (!validated.ok) {
      return NextResponse.json(
        { error: validated.error },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    await savePreAlphaFeedback(validated.data);
    return NextResponse.json(
      { ok: true },
      { status: 201, headers: NO_STORE_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to save feedback right now. Please try again." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
