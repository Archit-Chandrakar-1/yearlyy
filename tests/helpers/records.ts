// Responsibility: record and insight factories for tests.
import type { SourceRecord } from "@/lib/ai/context-builder";
import type { Insight } from "@/lib/types";

export function makeRecord(overrides: Partial<SourceRecord> = {}): SourceRecord {
  return {
    id: "record-1",
    projectId: "project-1",
    dataSourceId: "source-1",
    sourceRow: 1,
    occurredOn: "2025-03-14",
    title: "Team meeting",
    description: null,
    category: null,
    amount: null,
    currency: null,
    sourceKind: "calendar",
    ...overrides,
  };
}

/** `count` records, one per month in turn. */
export const makeYear = (count: number, overrides: Partial<SourceRecord> = {}) =>
  Array.from({ length: count }, (_, index) =>
    makeRecord({
      id: `record-${index + 1}`,
      occurredOn: `2025-${String((index % 12) + 1).padStart(2, "0")}-10`,
      ...overrides,
    }),
  );

export function makeInsight(overrides: Partial<Insight> = {}): Insight {
  return {
    id: "insight-1",
    projectId: "project-1",
    type: "pattern",
    title: "Busy spring",
    summary: "Most meetings were in March.",
    interpretation: null,
    confidence: 0.8,
    evidence: [{ recordId: "record-1", quote: "Team meeting", reason: "Dated March" }],
    createdAt: "2026-01-01T00:00:00Z",
    ...overrides,
  };
}

/** A complete, valid Gemini analysis reply with the given sections filled in. */
export const makeAnalysisReply = (overrides: object = {}) => ({
  year_summary: { text: "You met every month.", evidence_ids: ["r1"] },
  achievements: [],
  patterns: [],
  difficult_periods: [],
  turning_points: [],
  blind_spots: [],
  recommendations: [],
  confidence: 0.7,
  insufficient_evidence: false,
  ...overrides,
});

export const makeAnalysisItem = (evidenceIds: string[], title = "Regular meetings") => ({
  title,
  observed_fact: "There was a meeting each month.",
  interpretation: "Staying in touch may matter to you.",
  confidence: 0.7,
  evidence_ids: evidenceIds,
});

/** A complete, valid Gemini chat reply. */
export const makeChatReply = (overrides: object = {}) => ({
  short_summary: "You met every month.",
  answer: [{ statement: "There was a team meeting in March.", evidence_ids: ["r1"] }],
  interpretation: "Staying in touch may matter to you.",
  evidence_ids: ["r1"],
  confidence: 0.8,
  limitations: "",
  insufficient_evidence: false,
  suggested_follow_up_questions: ["Which meetings were in June?"],
  ...overrides,
});
