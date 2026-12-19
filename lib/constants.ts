// Responsibility: shared, non-secret constants. Safe to import from client and server code.
// The enum-like lists must stay in step with the CHECK constraints in supabase/migrations.

export const APP_NAME = "yearlyy";

export const PROJECT_FOCUSES = ["personal", "professional", "both"] as const;
export const PROJECT_STATUSES = ["draft", "analysing", "complete", "failed"] as const;
export const DATA_SOURCE_KINDS = ["calendar", "journal", "expenses", "project_log", "other"] as const;
export const FILE_FORMATS = ["csv", "json", "txt"] as const;
// In display order. The year summary is stored with insights but shown on its own.
export const INSIGHT_TYPES = [
  "year_summary",
  "achievement",
  "pattern",
  "challenge",
  "turning_point",
  "blind_spot",
  "recommendation",
] as const;
// Used for both the priority of a focus area and the effort of an action.
export const LEVELS = ["high", "medium", "low"] as const;

// Vercel Functions reject request bodies over 4.5 MB; 4 MB leaves room for multipart overhead.
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
export const MAX_RECORDS_PER_FILE = 5000;
export const MAX_COLUMNS_PER_FILE = 100;

// Change this whenever the notice in components/chat/chat-notice.tsx changes.
export const CHAT_CONSENT_VERSION = "2026-12-19";

// Change this whenever the wording in components/analysis/consent-notice.tsx changes.
export const CONSENT_VERSION = "2026-12-19.2";

export const MAX_QUESTION_LENGTH = 500;
export const MAX_ACTION_LENGTH = 300;
export const MAX_SCHEDULE_LENGTH = 120;

// Header that carries the anonymous owner token on private API requests.
export const OWNER_TOKEN_HEADER = "x-owner-token";
