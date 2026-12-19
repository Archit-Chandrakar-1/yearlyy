// Responsibility: display names for stored values, and shared date formatting.
import { LEVEL_CONFIDENCE, LEVELS } from "@/lib/constants";
import type { CareerBasis, DataSourceKind, EvidenceStatus, InsightType, Level, PlanHorizon } from "@/lib/types";

export const SOURCE_KIND_LABELS: Record<DataSourceKind, string> = {
  calendar: "Calendar",
  journal: "Journal",
  expenses: "Expenses",
  project_log: "Project log",
  career: "Career dataset",
  other: "Something else",
};

export const INSIGHT_TYPE_LABELS: Record<InsightType, string> = {
  year_summary: "Year summary",
  achievement: "Achievement",
  pattern: "Pattern",
  challenge: "Difficult period",
  turning_point: "Turning point",
  blind_spot: "Blind spot",
  recommendation: "Recommendation",
};

/** Headings for the groups on the insights page. */
export const INSIGHT_GROUP_LABELS: Record<InsightType, string> = {
  year_summary: "Your year in short",
  achievement: "Achievements",
  pattern: "Patterns",
  challenge: "Challenges",
  turning_point: "Turning points",
  blind_spot: "Blind spots",
  recommendation: "Recommendations",
};

export const LEVEL_LABELS: Record<Level, string> = { high: "High", medium: "Medium", low: "Low" };

/** Describes a confidence from 0 to 1, such as "High confidence". */
export function getConfidenceLabel(confidence: number): string {
  const level = LEVELS.find((candidate) => confidence >= LEVEL_CONFIDENCE[candidate] - 0.1) ?? "low";
  return `${LEVEL_LABELS[level]} confidence`;
}

export const HORIZON_LABELS: Record<PlanHorizon, string> = {
  immediate: "Immediate",
  short_term: "Short-term",
  strategic: "Strategic",
};

export const BASIS_LABELS: Record<CareerBasis, string> = {
  confirmed: "Confirmed evidence",
  interpretation: "Reasonable interpretation",
  insufficient: "Not enough evidence yet",
};

export const EVIDENCE_STATUS_LABELS: Record<EvidenceStatus, string> = {
  confirmed: "Confirmed",
  inferred_from_pattern: "Inferred from a pattern",
  recommended_from_evidence: "Recommended from evidence",
  not_sufficiently_evidenced: "Not enough evidence yet",
};

/** Formats YYYY-MM-DD without shifting the day to the reader's time zone. */
export function formatDate(isoDate: string): string {
  return new Date(`${isoDate}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}
