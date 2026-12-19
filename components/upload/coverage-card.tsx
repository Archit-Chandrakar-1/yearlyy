// Responsibility: shows which months the uploaded data covers and whether that is enough to analyse.
import { Card } from "@/components/ui/card";
import { MIN_ANALYSIS_MONTHS, MIN_ANALYSIS_RECORDS } from "@/lib/constants";
import type { CoverageSummary } from "@/lib/coverage";
import { cn } from "@/lib/utils";

const count = (value: number, one: string, many: string) => `${value} ${value === 1 ? one : many}`;

function getAdvice({ missingEntries, missingMonths, months }: CoverageSummary): string {
  if (missingEntries || missingMonths) {
    const needs = [
      missingEntries && count(missingEntries, "more entry", "more entries"),
      missingMonths && `entries from ${count(missingMonths, "more month", "more months")}`,
    ].filter(Boolean);
    return `Add at least ${needs.join(" and ")}. A review needs ${MIN_ANALYSIS_RECORDS} entries from ${MIN_ANALYSIS_MONTHS} different months.`;
  }
  const empty = months.filter(({ entries }) => !entries).map(({ name }) => name);
  return empty.length
    ? `This is enough to start. There’s nothing from ${empty.join(", ")}, so your insights can’t cover ${empty.length === 1 ? "that month" : "those months"}.`
    : "This is enough to start, with entries from every month.";
}

export function CoverageCard({ summary }: { summary: CoverageSummary }) {
  return (
    <Card className="space-y-5">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">
          {summary.isEnough ? "Your data covers enough of the year" : "Not enough data yet"}
        </h2>
        <p className="mt-2 text-dark/75">
          {count(summary.entries, "entry", "entries")} across {summary.monthsCovered} of 12 months.
        </p>
      </div>
      <ul className="grid grid-cols-4 gap-2 text-center text-sm sm:grid-cols-6 lg:grid-cols-12">
        {summary.months.map(({ name, entries }) => (
          <li
            key={name}
            className={cn(
              "rounded-xl border px-2 py-2",
              entries ? "border-transparent bg-primary/25 font-medium" : "border-dashed border-dark/30 text-dark/75",
            )}
          >
            <span className="block">{name}</span>
            <span className="block">
              {entries}
              <span className="sr-only"> {entries === 1 ? "entry" : "entries"}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="max-w-2xl">{getAdvice(summary)}</p>
    </Card>
  );
}
