-- Optional Pre-Alpha Tester Feedback Table (Zero User Data)
-- Standalone table with NO foreign keys or links to user or lookup tables.
-- Enabled ONLY when ENABLE_PREALPHA_ERROR_LOGGING=true during pre-alpha testing.
-- Intentionally stores NO IP address, user_agent, cookies, search history, or query strings.

CREATE TABLE IF NOT EXISTS prealpha_feedback (
  id SERIAL PRIMARY KEY,
  category TEXT NOT NULL CHECK (category IN ('Bug', 'Data Issue', 'Idea')),
  message TEXT NOT NULL,
  page_path TEXT NOT NULL,
  attachments_json TEXT,
  created_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_prealpha_feedback_created_at
  ON prealpha_feedback(created_at DESC);
