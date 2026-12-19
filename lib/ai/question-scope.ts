// Responsibility: works out which dates, source kinds and words a question is about, so that
// only matching records are considered. Deliberately simple and deterministic: no AI call.
import "server-only";
import type { DataSourceKind } from "@/lib/types";

export interface DateRange {
  from: string;
  to: string;
}

export interface QuestionScope {
  dateRange: DateRange | null;
  kinds: DataSourceKind[];
  keywords: string[];
  /** Asks about the year as a whole, so it needs a spread of entries, not only word matches. */
  isBroad: boolean;
}

const MONTHS = [
  "january", "february", "march", "april", "may", "june",
  "july", "august", "september", "october", "november", "december",
];

const KIND_WORDS: Array<[DataSourceKind, RegExp]> = [
  ["expenses", /^(spen[dt]|spending|cost|costs|expenses?|money|paid|pay|bought|purchases?|budget)$/],
  ["calendar", /^(meetings?|calendar|events?|appointments?|schedule[ds]?)$/],
  ["journal", /^(feel|feeling|felt|mood|journal|diary|wrote)$/],
  ["project_log", /^(projects?|shipped|launched|worked|tasks?)$/],
];

const BROAD_WORDS =
  /^(productiv\w*|achiev\w*|accomplish\w*|wins?|proud\w*|highlights?|patterns?|habits?|difficult\w*|hard|hardest|tough\w*|challeng\w*|struggl\w*|stress\w*|improv\w*|better|busy|busiest|goals?|summar\w*|overall)$/;
/** Broad questions leave out expenses unless the question mentions money. */
const BROAD_KINDS: DataSourceKind[] = ["calendar", "journal", "project_log", "career", "other"];

const STOP_WORDS = new Set(
  ("a about all am an and any are as at be been biggest but by can did do does for from get had has have how " +
    "i in into is it its last least less many me month months more most much my of on one or our over show so " +
    "tell than that the their them then there these they this to up was we were what when where " +
    "which who why will with year you your").split(" "),
);

/** Words worth matching against records. */
export const getKeywords = (words: string[]) => words.filter((word) => word.length > 2 && !STOP_WORDS.has(word));

export const toStems = (keywords: string[]) =>
  keywords.map((word) => word.replace(/(ing|ed|es|s)$/, "")).filter((stem) => stem.length > 2);

export function countWordMatches(text: string, stems: string[]): number {
  const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  return stems.filter((stem) => words.some((word) => word.startsWith(stem))).length;
}

function findDateRange(words: string[], year: number): DateRange | null {
  const pad = (value: number) => String(value).padStart(2, "0");
  const range = (first: number, last: number) => ({
    from: `${year}-${pad(first)}-01`,
    to: `${year}-${pad(last)}-${pad(new Date(Date.UTC(year, last, 0)).getUTCDate())}`,
  });

  const quarter = words.find((word) => /^q[1-4]$/.test(word));
  if (quarter) return range(Number(quarter[1]) * 3 - 2, Number(quarter[1]) * 3);

  // "may" is usually a verb, so it only counts as a month after a word like "in".
  const months = words.flatMap((word, index) => {
    if (word === "may" && !/^(in|during|of|since|and|to)$/.test(words[index - 1] ?? "")) return [];
    const month = MONTHS.indexOf(word) + 1;
    return month ? [month] : [];
  });
  return months.length ? range(Math.min(...months), Math.max(...months)) : null;
}

export function scopeQuestion(question: string, year: number): QuestionScope {
  const words = question.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  const kinds = KIND_WORDS.filter(([, pattern]) => words.some((word) => pattern.test(word)));

  const isBroad = words.some((word) => BROAD_WORDS.test(word));

  const keywords = getKeywords(words).filter(
    (word) =>
      !MONTHS.includes(word) &&
      !BROAD_WORDS.test(word) &&
      word !== String(year) &&
      !kinds.some(([, pattern]) => pattern.test(word)),
  );
  return {
    dateRange: findDateRange(words, year),
    kinds: isBroad && !kinds.length ? BROAD_KINDS : kinds.map(([kind]) => kind),
    keywords: [...new Set(keywords)],
    isBroad,
  };
}
