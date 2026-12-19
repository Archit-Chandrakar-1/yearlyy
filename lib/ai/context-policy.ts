// Responsibility: the only place that decides what data each AI task may receive. Anything not
// listed here, including the `metadata` column, never reaches the AI provider.
import "server-only";
import type { Insight, NormalizedRecord } from "@/lib/types";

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
    minRecords: 10,
    minMonths: 3,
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

export function getLimits({ maxRecords, maxCharacters }: RecordPolicy) {
  return {
    maxRecords: readLimit("AI_MAX_RECORDS", maxRecords),
    maxCharacters: readLimit("AI_MAX_CONTEXT_CHARACTERS", maxCharacters),
  };
}

/** The action plan is built from validated insights, so it never sees raw records. */
export const ACTION_PLAN_POLICY = {
  fields: ["type", "title", "summary", "confidence"],
  maxInsights: 30,
  minInsights: 1,
} as const satisfies {
  fields: readonly (keyof Insight)[];
  maxInsights: number;
  minInsights: number;
};

export const MAX_FIELD_CHARACTERS = 500;
/** Upper bound on rows read from the database for one request. */
export const MAX_CANDIDATE_RECORDS = 5000;
