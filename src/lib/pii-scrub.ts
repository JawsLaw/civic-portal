/**
 * Strict PII & Location Scrubber for Pre-Alpha Technical Error Logs
 *
 * Ensures that even if a browser error message accidentally includes a user input,
 * URL query string, street address, ZIP code, phone number, email, or IP address,
 * it is stripped BEFORE storage or stdout logging.
 */

export const ALLOWED_ERROR_KINDS = [
  "hydration_mismatch",
  "react_boundary",
  "runtime_error",
  "unhandled_rejection",
  "api_error",
] as const;

export type PreAlphaErrorKind = (typeof ALLOWED_ERROR_KINDS)[number];

export const ALLOWED_BROWSER_FAMILIES = [
  "Chrome",
  "Firefox",
  "Safari",
  "Edge",
  "Other",
] as const;

export type BrowserFamily = (typeof ALLOWED_BROWSER_FAMILIES)[number];

export const ALLOWED_THEME_MODES = [
  "light",
  "dark",
  "system",
  "unknown",
] as const;

export type ThemeMode = (typeof ALLOWED_THEME_MODES)[number];

export function normalizeRoutePattern(rawPath: string): string {
  // Strip origin and query string/hash completely
  const withoutOrigin = rawPath.replace(/^https?:\/\/[^/]+/i, "");
  const pathname = withoutOrigin.split(/[?#]/)[0].trim();

  if (pathname === "" || pathname === "/") return "/";
  if (/^\/officials\/\d+\/?$/.test(pathname)) return "/officials/[id]";
  if (pathname === "/votes" || pathname === "/votes/") return "/votes";
  if (pathname === "/updates" || pathname === "/updates/") return "/updates";
  if (/^\/bills\/[a-z0-9-]+\/?$/i.test(pathname)) return "/bills/[slug]";
  if (pathname === "/api/lookup") return "/api/lookup";
  if (pathname === "/api/officials") return "/api/officials";
  if (pathname === "/api/officials/search") return "/api/officials/search";
  if (/^\/api\/officials\/\d+\/?$/.test(pathname)) return "/api/officials/[id]";
  if (pathname === "/api/votes/compare") return "/api/votes/compare";
  if (pathname === "/api/bills") return "/api/bills";
  return "/other";
}

export function scrubPiiText(input: string, maxLength: number): string {
  let text = input.replace(/\r\n/g, "\n").trim();

  // 1. Strip URL query strings and fragments (e.g. ?j=... or any accidental params)
  text = text.replace(/([a-zA-Z0-9_./-]+)\?[^\s"')\]}]+/g, "$1?[REDACTED]");

  // 2. Strip emails
  text = text.replace(
    /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    "[REDACTED_EMAIL]"
  );

  // 3. Strip IPv4 addresses
  text = text.replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, "[REDACTED_IP]");

  // 4. Strip street address patterns (house number + street name + suffix)
  text = text.replace(
    /\b\d{1,6}\s+(?:[NESW]{1,2}\s+)?[A-Za-z0-9.\s]{1,36}\b(?:st|street|ave|avenue|blvd|boulevard|rd|road|dr|drive|ln|lane|way|ct|court|pl|place|pkwy|parkway|cir|circle|ter|terrace)\b\.?/gi,
    "[REDACTED_ADDR]"
  );

  // 5. Strip US phone numbers
  text = text.replace(
    /(?:\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]\d{3}[-.\s]\d{4}\b/g,
    "[REDACTED_PHONE]"
  );

  // 6. Strip 5-digit ZIP codes (and ZIP+4)
  text = text.replace(/\b\d{5}(?:-\d{4})?\b/g, "[REDACTED_ZIP]");

  if (text.length > maxLength) {
    return `${text.slice(0, maxLength - 1)}…`;
  }
  return text;
}

export function sanitizeEnum<T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback: T
): T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}
