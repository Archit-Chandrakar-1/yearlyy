// Responsibility: the only place that decides what data each AI task may receive. Anything not
// listed here never reaches the AI provider.
import "server-only";
import { MIN_ANALYSIS_MONTHS, MIN_ANALYSIS_RECORDS } from "@/lib/constants";
import type { NormalizedRecord } from "@/lib/types";

type RecordField = Extract<
  keyof NormalizedRecord,
  "occurredOn" | "title" | "description" | "category" | "amount" | "currency"
>;

interface RecordPolicy {
  fields: readonly RecordField[];
  maxRecords: number;
  /** Limit on the serialised records. Roughly four characters per token in English. */
  maxCharacters: number;
  /** Below these, the model is not called and the user is asked for more data. */
  minRecords: number;
  minMonths: number;
}

const BASE_FIELDS = ["occurredOn", "title", "description", "category"] as const;
const MONEY_FIELDS = ["amount", "currency"] as const;

export const RECORD_POLICIES = {
  analysis: {
    fields: [...BASE_FIELDS, ...MONEY_FIELDS],
    maxRecords: 300,
    maxCharacters: 60_000,
    minRecords: MIN_ANALYSIS_RECORDS,
    minMonths: MIN_ANALYSIS_MONTHS,
  },
  chat: { fields: BASE_FIELDS, maxRecords: 40, maxCharacters: 12_000, minRecords: 1, minMonths: 0 },
  // Used for questions about the whole year, which a handful of entries cannot answer.
  chatBroad: { fields: BASE_FIELDS, maxRecords: 100, maxCharacters: 25_000, minRecords: 3, minMonths: 0 },
  // Used for questions about money, the only ones that need amounts.
  chatMoney: {
    fields: [...BASE_FIELDS, ...MONEY_FIELDS],
    maxRecords: 40,
    maxCharacters: 12_000,
    minRecords: 1,
    minMonths: 0,
  },
} satisfies Record<string, RecordPolicy>;

export type RecordPurpose = keyof typeof RECORD_POLICIES;

/** Reads an optional limit from the environment. It can tighten a default but never loosen it. */
function readLimit(name: string, maximum: number): number {
  const value = Number(process.env[name]);
  return Number.isInteger(value) && value > 0 ? Math.min(value, maximum) : maximum;
}

export function getLimits({ maxRecords, maxCharacters }: Pick<RecordPolicy, "maxRecords" | "maxCharacters">) {
  return {
    maxRecords: readLimit("AI_MAX_RECORDS", maxRecords),
    maxCharacters: readLimit("AI_MAX_CONTEXT_CHARACTERS", maxCharacters),
  };
}

/** The action plan sees validated insights and only the records those insights cite. */
export const ACTION_PLAN_POLICY = {
  fields: BASE_FIELDS,
  maxInsights: 20,
  minInsights: 2,
  maxRecords: 60,
  maxCharacters: 25_000,
} as const;

/**
 * The career review sees only the fields chosen in lib/ai/career-review.ts: what was observed, the
 * evidence for it and its status. File names, dates, record IDs and notes stay on the server.
 */
export const CAREER_POLICY = { maxRecords: 120, maxCharacters: 60_000 } as const;
/** A question about career data gets only its best-matching records. */
export const CAREER_CHAT_POLICY = { maxRecords: 12, maxCharacters: 12_000 } as const;

/** Earlier exchanges sent with a question, so that a follow-up such as "why?" makes sense. */
export const MAX_PRIOR_EXCHANGES = 2;
export const MAX_PRIOR_CHARACTERS = 300;

export const MAX_FIELD_CHARACTERS = 500;
/** Upper bound on rows read from the database for one request. */
export const MAX_CANDIDATE_RECORDS = 5000;
