import { query } from "./db";

/**
 * Strictly aggregate-only, zero-PII daily integer traffic counter.
 *
 * PRIVACY GUARANTEE:
 * - Zero client-side JavaScript, zero network beacons, zero cookies.
 * - Stores ONLY (day, metric, integer count) — never IPs, hashes, user agents,
 *   ZIP codes, street addresses, or session identifiers.
 * - Fire-and-forget: never blocks or fails a user request.
 */

export type DailyTrafficMetric =
  | "lookup_zip"
  | "lookup_address"
  | "official_search"
  | "official_profile"
  | "votes_compare"
  | "map_browse"
  | "voter_info";

export function recordDailyTrafficMetric(metric: DailyTrafficMetric): void {
  void query(
    `INSERT INTO daily_traffic_counts (day, metric, count)
     VALUES (CURRENT_DATE, $1, 1)
     ON CONFLICT (day, metric)
     DO UPDATE SET count = daily_traffic_counts.count + 1`,
    [metric]
  ).catch(() => {
    // Non-blocking: never fail a civic lookup if stats write is unavailable
  });
}
