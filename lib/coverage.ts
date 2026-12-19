// Responsibility: works out whether a project's data covers enough of the year to analyse. It guides
// the user before they agree to anything. The server makes the final check when the analysis runs.
import { MIN_ANALYSIS_MONTHS, MIN_ANALYSIS_RECORDS } from "@/lib/constants";
import type { Coverage } from "@/lib/types";

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export interface CoverageSummary {
  entries: number;
  months: Array<{ name: string; entries: number }>;
  monthsCovered: number;
  /** How far short the data falls. Both are 0 when there is enough. */
  missingEntries: number;
  missingMonths: number;
  isEnough: boolean;
}

export function summariseCoverage({ entriesByMonth, undated }: Coverage, year: number): CoverageSummary {
  const months = MONTH_NAMES.map((name, index) => ({
    name,
    entries: entriesByMonth[`${year}-${String(index + 1).padStart(2, "0")}`] ?? 0,
  }));
  const entries = months.reduce((total, month) => total + month.entries, undated);
  const monthsCovered = months.filter((month) => month.entries > 0).length;
  const missingEntries = Math.max(0, MIN_ANALYSIS_RECORDS - entries);
  const missingMonths = Math.max(0, MIN_ANALYSIS_MONTHS - monthsCovered);
  return { entries, months, monthsCovered, missingEntries, missingMonths, isEnough: !missingEntries && !missingMonths };
}
