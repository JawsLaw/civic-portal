import { query } from "./db";
import {
  ALLOWED_BROWSER_FAMILIES,
  ALLOWED_ERROR_KINDS,
  ALLOWED_THEME_MODES,
  normalizeRoutePattern,
  sanitizeEnum,
  scrubPiiText,
  type BrowserFamily,
  type PreAlphaErrorKind,
  type ThemeMode,
} from "./pii-scrub";

const PREALPHA_ERROR_TABLE_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS prealpha_error_logs (
    id SERIAL PRIMARY KEY,
    error_kind TEXT NOT NULL CHECK (
      error_kind IN (
        'hydration_mismatch',
        'react_boundary',
        'runtime_error',
        'unhandled_rejection',
        'api_error'
      )
    ),
    route_pattern TEXT NOT NULL,
    message TEXT NOT NULL,
    stack_excerpt TEXT,
    browser_family TEXT NOT NULL,
    theme_mode TEXT NOT NULL CHECK (theme_mode IN ('light', 'dark', 'system', 'unknown')),
    app_version TEXT NOT NULL,
    occurred_minute TIMESTAMPTZ NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_prealpha_error_logs_time
    ON prealpha_error_logs(occurred_minute DESC)`,
];

export interface SanitizedErrorReport {
  error_kind: PreAlphaErrorKind;
  route_pattern: string;
  message: string;
  stack_excerpt: string | null;
  browser_family: BrowserFamily;
  theme_mode: ThemeMode;
  app_version: string;
  occurred_minute: string;
}

let tableInitialized = false;

// Global (non-IP) in-memory sliding window rate limit: max 30 reports / 60s
const recentTimestamps: number[] = [];
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_EVENTS = 30;

export function isPreAlphaErrorLoggingEnabled(): boolean {
  return process.env.ENABLE_PREALPHA_ERROR_LOGGING === "true";
}

export function checkGlobalErrorRateLimit(): boolean {
  const now = Date.now();
  while (
    recentTimestamps.length > 0 &&
    now - recentTimestamps[0] > RATE_LIMIT_WINDOW_MS
  ) {
    recentTimestamps.shift();
  }
  if (recentTimestamps.length >= RATE_LIMIT_MAX_EVENTS) {
    return false;
  }
  recentTimestamps.push(now);
  return true;
}

async function ensureErrorTable(): Promise<void> {
  if (tableInitialized) return;
  const check = await query<{ rel: string | null }>(
    `SELECT to_regclass('public.prealpha_error_logs') AS rel`
  );
  if (check[0]?.rel) {
    tableInitialized = true;
    return;
  }
  for (const stmt of PREALPHA_ERROR_TABLE_STATEMENTS) {
    await query(stmt);
  }
  tableInitialized = true;
}

export function buildSanitizedErrorReport(payload: {
  errorKind?: unknown;
  route?: unknown;
  message?: unknown;
  stack?: unknown;
  browserFamily?: unknown;
  themeMode?: unknown;
}): SanitizedErrorReport {
  const errorKind = sanitizeEnum(
    payload.errorKind,
    ALLOWED_ERROR_KINDS,
    "runtime_error"
  );
  const routePattern = normalizeRoutePattern(
    typeof payload.route === "string" ? payload.route : "/"
  );
  const rawMessage =
    typeof payload.message === "string" && payload.message.trim().length > 0
      ? payload.message
      : "Unknown client error";
  const message = scrubPiiText(rawMessage, 400);

  const stackExcerpt =
    typeof payload.stack === "string" && payload.stack.trim().length > 0
      ? scrubPiiText(payload.stack, 1200)
      : null;

  const browserFamily = sanitizeEnum(
    payload.browserFamily,
    ALLOWED_BROWSER_FAMILIES,
    "Other"
  );
  const themeMode = sanitizeEnum(
    payload.themeMode,
    ALLOWED_THEME_MODES,
    "unknown"
  );

  const appVersion = (
    process.env.VERCEL_GIT_COMMIT_SHA ??
    process.env.NEXT_PUBLIC_APP_VERSION ??
    "local-prealpha"
  ).slice(0, 16);

  // Round timestamp down to the minute to prevent timing correlation
  const now = new Date();
  now.setUTCSeconds(0, 0);

  return {
    error_kind: errorKind,
    route_pattern: routePattern,
    message,
    stack_excerpt: stackExcerpt,
    browser_family: browserFamily,
    theme_mode: themeMode,
    app_version: appVersion,
    occurred_minute: now.toISOString(),
  };
}

export async function recordPreAlphaError(
  report: SanitizedErrorReport
): Promise<void> {
  // Always emit sanitized structured JSON to server stdout for hosting log viewers
  console.warn(
    JSON.stringify({
      type: "prealpha_technical_error",
      ...report,
    })
  );

  await ensureErrorTable();
  await query(
    `INSERT INTO prealpha_error_logs (
       error_kind, route_pattern, message, stack_excerpt,
       browser_family, theme_mode, app_version, occurred_minute
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      report.error_kind,
      report.route_pattern,
      report.message,
      report.stack_excerpt,
      report.browser_family,
      report.theme_mode,
      report.app_version,
      report.occurred_minute,
    ]
  );
}
