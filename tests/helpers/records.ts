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
    confidence: 0.8,
    evidence: [{ recordId: "record-1", quote: "Team meeting", reason: "Dated March" }],
    createdAt: "2026-01-01T00:00:00Z",
    ...overrides,
  };
}
