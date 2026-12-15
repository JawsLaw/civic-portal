import { NextRequest, NextResponse } from "next/server";
import {
  buildSanitizedErrorReport,
  checkGlobalErrorRateLimit,
  isPreAlphaErrorLoggingEnabled,
  recordPreAlphaError,
} from "@/lib/prealpha-errors";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate",
  Pragma: "no-cache",
};

/**
 * POST /api/prealpha-errors
 * Captures strictly technical, scrubbed client crash/hydration errors during pre-alpha testing.
 *
 * PRIVACY GUARANTEE:
 * - Active ONLY when ENABLE_PREALPHA_ERROR_LOGGING=true.
 * - Never reads IP addresses, User-Agent headers, Referer headers, cookies, or query strings.
 * - Strips all ZIPs, street addresses, emails, phone numbers, and query parameters before storage.
 */
export async function POST(request: NextRequest) {
  if (!isPreAlphaErrorLoggingEnabled()) {
    return NextResponse.json(
      { ok: false, disabled: true },
      { status: 404, headers: NO_STORE_HEADERS }
    );
  }

  if (!checkGlobalErrorRateLimit()) {
    return NextResponse.json(
      { ok: false, rateLimited: true },
      { status: 429, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const rawBody = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    if (!rawBody) {
      return NextResponse.json(
        { ok: false },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const report = buildSanitizedErrorReport({
      errorKind: rawBody.errorKind,
      route: rawBody.route,
      message: rawBody.message,
      stack: rawBody.stack,
      browserFamily: rawBody.browserFamily,
      themeMode: rawBody.themeMode,
    });

    await recordPreAlphaError(report);
    return NextResponse.json({ ok: true }, { status: 202, headers: NO_STORE_HEADERS });
  } catch {
    return NextResponse.json(
      { ok: false },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
