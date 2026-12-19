// Responsibility: splits free text, such as journal entries, into dated raw rows. A line that
// starts with a date begins a new entry. Text with no dates is split at blank lines.
import "server-only";
import type { RawRow } from "@/lib/parsers/normalize-records";
import { isMonthFirst, parseDate } from "@/lib/parsers/parse-date";

export function parseText(text: string): RawRow[] {
  const lines = text.split(/\r?\n/);
  const monthFirst = isMonthFirst(lines);
  const entries: Array<{ date: string; lines: string[] }> = [];

  for (const line of lines) {
    const date = parseDate(line, monthFirst);
    if (date) {
      // Keep any words that follow the date on the same line.
      entries.push({ date, lines: [line.replace(/^.*?\b\d{4}\b(?:[-/.]\d{1,2}){0,2}[\s:,–-]*/, "")] });
      continue;
    }
    const current = entries.at(-1);
    if (!current || (!line.trim() && !current.date)) entries.push({ date: "", lines: [line] });
    else current.lines.push(line);
  }

  return entries
    .map((entry) => ({ date: entry.date, text: entry.lines.join("\n").trim() }))
    .filter((entry) => entry.text)
    .map((values, index) => ({ sourceRow: index + 1, values }));
}
