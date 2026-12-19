// Responsibility: display names for stored values, and shared date formatting.
import type { DataSourceKind, InsightType, Level } from "@/lib/types";

export const SOURCE_KIND_LABELS: Record<DataSourceKind, string> = {
  calendar: "Calendar",
  journal: "Journal",
  expenses: "Expenses",
  project_log: "Project log",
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

export const LEVEL_LABELS: Record<Level, string> = { high: "High", medium: "Medium", low: "Low" };

/** Formats YYYY-MM-DD without shifting the day to the reader's time zone. */
export function formatDate(isoDate: string): string {
  return new Date(`${isoDate}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}
