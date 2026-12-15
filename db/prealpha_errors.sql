-- Optional Pre-Alpha Technical Error Log Table (Zero User Data)
-- Kept separate from db/schema.sql so core public civic schema stays strictly 6 tables.
-- Enabled ONLY when ENABLE_PREALPHA_ERROR_LOGGING=true during pre-alpha testing.
-- Intentionally contains NO IP address, user_agent, cookie, session, ZIP, address, or raw URL columns.

CREATE TABLE IF NOT EXISTS prealpha_error_logs (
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
);

CREATE INDEX IF NOT EXISTS idx_prealpha_error_logs_time
  ON prealpha_error_logs(occurred_minute DESC);
