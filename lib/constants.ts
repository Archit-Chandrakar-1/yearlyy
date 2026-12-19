// Responsibility: shared, non-secret constants. Safe to import from client and server code.
// The enum-like lists must stay in step with the CHECK constraints in supabase/migrations.

export const APP_NAME = "yearlyy";

export const PROJECT_FOCUSES = ["personal", "professional", "both"] as const;
export const PROJECT_STATUSES = ["draft", "analysing", "complete", "failed"] as const;
export const DATA_SOURCE_KINDS = ["calendar", "journal", "expenses", "project_log", "other"] as const;
export const FILE_FORMATS = ["csv", "json", "txt"] as const;
export const INSIGHT_TYPES = [
  "achievement",
  "pattern",
  "challenge",
  "turning_point",
  "blind_spot",
] as const;
export const ACTION_PRIORITIES = ["high", "medium", "low"] as const;
export const QUARTERS = ["Q1", "Q2", "Q3", "Q4"] as const;

// Vercel Functions reject request bodies over 4.5 MB; 4 MB leaves room for multipart overhead.
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
export const MAX_CHAT_MESSAGE_LENGTH = 2000;

// Header that carries the anonymous owner token on private API requests.
export const OWNER_TOKEN_HEADER = "x-owner-token";
