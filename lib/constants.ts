// Responsibility: shared, non-secret constants. Safe to import from client and server code.
// The enum-like lists must stay in step with the CHECK constraints in supabase/migrations.

export const APP_NAME = "yearlyy";

export const PROJECT_FOCUSES = ["personal", "professional", "both"] as const;
export const PROJECT_STATUSES = ["draft", "analysing", "complete", "failed"] as const;
export const DATA_SOURCE_KINDS = ["calendar", "journal", "expenses", "project_log", "career", "other"] as const;
/** Kinds offered on the Upload Data page. Career datasets have their own page and checks. */
export const UPLOAD_KINDS = DATA_SOURCE_KINDS.filter((kind) => kind !== "career");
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
/** The career plan's priority levels, with the days each one covers. */
export const PLAN_HORIZONS = ["immediate", "short_term", "strategic"] as const;
export const HORIZON_DAYS = { immediate: [1, 7], short_term: [8, 30], strategic: [31, 90] } as const;
/** The number stored for each confidence label. */
export const LEVEL_CONFIDENCE = { high: 1, medium: 0.7, low: 0.4 } as const;

// Vercel Functions reject request bodies over 4.5 MB; 4 MB leaves room for multipart overhead.
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
export const MAX_RECORDS_PER_FILE = 5000;
export const MAX_COLUMNS_PER_FILE = 100;

// The values a career dataset may contain.
export const CAREER_CATEGORIES = ["strength", "gap", "synthesis", "action"] as const;
export const EVIDENCE_STATUSES = [
  "confirmed",
  "inferred_from_pattern",
  "recommended_from_evidence",
  "not_sufficiently_evidenced",
] as const;
export const MIN_CAREER_ROWS = 5;
export const MAX_CAREER_ROWS = 200;

// Change this whenever the notice in components/career/career-consent.tsx changes.
export const CAREER_CONSENT_VERSION = "2026-12-19.2";

// Change this whenever the notice in components/chat/chat-notice.tsx changes.
export const CHAT_CONSENT_VERSION = "2026-12-19.2";
/** "career" covers only the career dataset. "year" covers everything in the project. */
export const CHAT_SCOPES = ["year", "career"] as const;

// Change this whenever the wording in components/analysis/consent-notice.tsx changes.
export const CONSENT_VERSION = "2026-12-19.2";

// Change these whenever app/privacy/page.tsx or app/terms/page.tsx changes. Each starts with the
// date shown on the page, followed by .2, .3 and so on for later versions from the same day.
export const PRIVACY_NOTICE_VERSION = "2026-12-19.2";
export const TERMS_VERSION = "2026-12-19.2";
/** For app/cookies/page.tsx. Changing it asks everyone for their cookie choice again. */
export const COOKIE_POLICY_VERSION = "2026-12-19";

/** The least data a year analysis needs. Below this the AI is never called. */
export const MIN_ANALYSIS_RECORDS = 10;
export const MIN_ANALYSIS_MONTHS = 3;

export const MAX_QUESTION_LENGTH = 500;
export const MAX_ACTION_LENGTH = 300;
export const MAX_SCHEDULE_LENGTH = 120;
