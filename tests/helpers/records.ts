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

export const makePlanAction = (overrides: object = {}) => ({
  action: "Agree a test date before work starts",
  frequency_or_deadline: "Every project",
  effort: "low",
  expected_impact: "Problems may surface earlier.",
  evidence_ids: ["r1"],
  ...overrides,
});

export const makePlanGoal = (overrides: object = {}) => ({
  title: "Test earlier",
  desired_outcome: "Fewer late nights before a launch",
  timeframe: "January to March",
  success_metric: "No release call after 8pm",
  rationale: "Late testing may have led to late nights.",
  evidence_ids: ["r1"],
  action_items: [makePlanAction()],
  ...overrides,
});

export const makeFocusArea = (overrides: object = {}) => ({
  title: "Calmer launches",
  reason: "Late work may have cost you energy.",
  priority: "high",
  related_evidence_ids: ["r1"],
  goals: [makePlanGoal()],
  ...overrides,
});

/** A complete, valid Gemini action plan reply. */
export const makePlanReply = (overrides: object = {}) => ({
  plan_title: "A steadier year",
  year: 2026,
  overall_direction: "Protect your energy while you keep shipping.",
  focus_areas: [makeFocusArea()],
  confidence: 0.7,
  limitations: "",
  insufficient_evidence: false,
  ...overrides,
});
