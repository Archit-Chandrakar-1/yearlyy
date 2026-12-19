// Responsibility: reads the common date formats found in exports and returns YYYY-MM-DD. Times
// and time zones are ignored, so an entry keeps the calendar day written in the file.
import "server-only";

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

function toIsoDate(year: number, month: number, day: number): string | null {
  const date = new Date(Date.UTC(year, month - 1, day));
  const isReal = date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return isReal && year >= 1000 ? date.toISOString().slice(0, 10) : null;
}

const NUMERIC = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})\b/;

/**
 * Decides whether a column of dates such as 03/04/2025 puts the month first. Only a day above
 * 12 can settle it; otherwise day-first is assumed, the usual order in India.
 */
export function isMonthFirst(values: string[]): boolean {
  return values.some((value) => Number(NUMERIC.exec(value.trim())?.[2]) > 12);
}

export function parseDate(value: string, monthFirst = false): string | null {
  const text = value.trim();

  const iso = /^(\d{4})([-/.]?)(\d{1,2})\2(\d{1,2})(?!\d)/.exec(text);
  if (iso) return toIsoDate(Number(iso[1]), Number(iso[3]), Number(iso[4]));

  const numeric = NUMERIC.exec(text);
  if (numeric) {
    const [first, second, year] = numeric.slice(1).map(Number);
    return monthFirst ? toIsoDate(year, first, second) : toIsoDate(year, second, first);
  }

  // "14 March 2025", "March 14, 2025", optionally after a weekday.
  const words = text.replace(/^(mon|tue|wed|thu|fri|sat|sun)[a-z]*,?\s+/i, "");
  const dayFirst = /^(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]{3,9})\.?,?\s+(\d{4})\b/i.exec(words);
  if (dayFirst) return fromMonthName(dayFirst[2], dayFirst[1], dayFirst[3]);
  const monthName = /^([a-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})\b/i.exec(words);
  return monthName ? fromMonthName(monthName[1], monthName[2], monthName[3]) : null;
}

function fromMonthName(name: string, day: string, year: string): string | null {
  const month = MONTHS.indexOf(name.slice(0, 3).toLowerCase()) + 1;
  return month ? toIsoDate(Number(year), month, Number(day)) : null;
}
