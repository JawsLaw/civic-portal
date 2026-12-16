import { query } from "./db";
import { normalizeRoutePattern, scrubPiiText } from "./pii-scrub";
import { isPreAlphaErrorLoggingEnabled } from "./prealpha-errors";

export const ALLOWED_FEEDBACK_CATEGORIES = [
  "Bug",
  "Data Issue",
  "Idea",
] as const;

export type FeedbackCategory = (typeof ALLOWED_FEEDBACK_CATEGORIES)[number];

export interface FeedbackAttachment {
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  dataUrl: string;
}

export interface SanitizedFeedbackSubmission {
  category: FeedbackCategory;
  message: string;
  page_path: string;
  attachments: FeedbackAttachment[];
  created_at: string;
}

const PREALPHA_FEEDBACK_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS prealpha_feedback (
    id SERIAL PRIMARY KEY,
    category TEXT NOT NULL CHECK (category IN ('Bug', 'Data Issue', 'Idea')),
    message TEXT NOT NULL,
    page_path TEXT NOT NULL,
    attachments_json TEXT,
    created_at TIMESTAMPTZ NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_prealpha_feedback_created_at
    ON prealpha_feedback(created_at DESC)`,
];

let feedbackTableReady = false;

// Non-IP global rate limit: max 25 submissions per 10 minutes across the instance
const recentSubmissionTimes: number[] = [];
const RATE_WINDOW_MS = 10 * 60_000;
const RATE_MAX = 25;

export function isPreAlphaFeedbackEnabled(): boolean {
  return isPreAlphaErrorLoggingEnabled();
}

export function checkGlobalFeedbackRateLimit(): boolean {
  const now = Date.now();
  while (
    recentSubmissionTimes.length > 0 &&
    now - recentSubmissionTimes[0] > RATE_WINDOW_MS
  ) {
    recentSubmissionTimes.shift();
  }
  if (recentSubmissionTimes.length >= RATE_MAX) return false;
  recentSubmissionTimes.push(now);
  return true;
}

async function ensureFeedbackTable(): Promise<void> {
  if (feedbackTableReady) return;
  const check = await query<{ rel: string | null }>(
    `SELECT to_regclass('public.prealpha_feedback') AS rel`
  );
  if (check[0]?.rel) {
    feedbackTableReady = true;
    return;
  }
  for (const stmt of PREALPHA_FEEDBACK_STATEMENTS) {
    await query(stmt);
  }
  feedbackTableReady = true;
}

const DATA_URL_RE = /^data:(image\/(?:jpeg|png|webp));base64,[A-Za-z0-9+/=]+$/;
const MAX_ATTACHMENTS = 2;
const MAX_DATA_URL_LENGTH = 700_000; // ~500 KB binary image max

export function validateAndSanitizeFeedback(raw: {
  category?: unknown;
  message?: unknown;
  pagePath?: unknown;
  attachments?: unknown;
}):
  | { ok: true; data: SanitizedFeedbackSubmission }
  | { ok: false; error: string } {
  const category =
    typeof raw.category === "string" &&
    (ALLOWED_FEEDBACK_CATEGORIES as readonly string[]).includes(raw.category)
      ? (raw.category as FeedbackCategory)
      : null;

  if (!category) {
    return {
      ok: false,
      error: "Please choose a category (Bug, Data Issue, or Idea).",
    };
  }

  const rawMessage = typeof raw.message === "string" ? raw.message.trim() : "";
  if (rawMessage.length < 3) {
    return {
      ok: false,
      error: "Please enter a short description before sending.",
    };
  }
  if (rawMessage.length > 2000) {
    return {
      ok: false,
      error: "Feedback message must be 2,000 characters or fewer.",
    };
  }

  // Strip query strings & normalize route pattern so no lookup params or addresses are ever stored
  const pagePath = normalizeRoutePattern(
    typeof raw.pagePath === "string" ? raw.pagePath : "/"
  );

  // Scrub accidental emails, phone numbers, IPs, street addresses, or query strings from text
  const message = scrubPiiText(rawMessage, 2000);

  const attachments: FeedbackAttachment[] = [];
  if (Array.isArray(raw.attachments)) {
    if (raw.attachments.length > MAX_ATTACHMENTS) {
      return {
        ok: false,
        error: `You can attach up to ${MAX_ATTACHMENTS} images per note.`,
      };
    }
    for (const item of raw.attachments) {
      if (typeof item !== "string") continue;
      if (item.length > MAX_DATA_URL_LENGTH) {
        return {
          ok: false,
          error: "Attached image is too large. Please try a smaller screenshot.",
        };
      }
      const match = item.match(DATA_URL_RE);
      if (!match) {
        return {
          ok: false,
          error: "Only PNG, JPEG, or WebP screenshots are supported.",
        };
      }
      attachments.push({
        mimeType: match[1] as FeedbackAttachment["mimeType"],
        dataUrl: item,
      });
    }
  }

  // Round timestamp down to the minute to prevent timing correlation
  const now = new Date();
  now.setUTCSeconds(0, 0);

  return {
    ok: true,
    data: {
      category,
      message,
      page_path: pagePath,
      attachments,
      created_at: now.toISOString(),
    },
  };
}

export async function savePreAlphaFeedback(
  submission: SanitizedFeedbackSubmission
): Promise<number> {
  await ensureFeedbackTable();
  const attachmentsJson =
    submission.attachments.length > 0
      ? JSON.stringify(submission.attachments)
      : null;

  const rows = await query<{ id: number }>(
    `INSERT INTO prealpha_feedback (category, message, page_path, attachments_json, created_at)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id`,
    [
      submission.category,
      submission.message,
      submission.page_path,
      attachmentsJson,
      submission.created_at,
    ]
  );

  return Number(rows[0]?.id ?? 0);
}
