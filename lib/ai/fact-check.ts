// Responsibility: catches details the model made up. Every number and every name in a statement
// must appear in the source text it was given. It cannot judge meaning, only missing details.
import "server-only";

const MONTHS = [
  "january", "february", "march", "april", "may", "june",
  "july", "august", "september", "october", "november", "december",
];
// Capitalised words that are not names. Anything else capitalised mid-sentence must be in the source.
const ORDINARY_WORDS = new Set(["i", "ai", "you", "your", "ok", "pm", "kpi", "kpis", "okr", "okrs", "roi", "cv", "faq", "pdf", "linkedin", "github", "q1", "q2", "q3", "q4", ...MONTHS]);

const getNumbers = (text: string) =>
  (text.replace(/(\d),(?=\d{2,3}\b)/g, "$1").match(/\d+(?:\.\d+)?/g) ?? []).map(Number);

/** Capitalised words that do not simply start a sentence, such as company and product names. */
function getNames(text: string): string[] {
  return [...text.matchAll(/\p{Lu}[\p{L}\d]*(?:[.&'’-][\p{L}\d]+)*/gu)].flatMap(({ 0: word, index }) => {
    const isSentenceStart = index === 0 || /[.!?:]["'”’)]*\s+["'“‘(]*$/.test(text.slice(0, index));
    return isSentenceStart ? [] : word.replace(/['’]s$/, "").toLowerCase();
  });
}

export interface FactSource {
  /** Text the statement may take names and numbers from. */
  text: string;
  /** Numbers that are also allowed, such as those in the user's question. */
  question?: string;
  /** For goals and targets, which may set new numbers but still not name anything new. */
  allowsNewNumbers?: boolean;
}

export function hasInventedDetails(statement: string, { text, question = "", allowsNewNumbers = false }: FactSource): boolean {
  const source = text.toLowerCase();
  const numbers = new Set(getNumbers(`${text} ${question}`));
  // One-digit numbers are usually counts of the evidence itself, such as "two launches".
  if (!allowsNewNumbers && getNumbers(statement).some((value) => value >= 10 && !numbers.has(value))) return true;

  const words = statement.toLowerCase().match(/\p{L}+/gu) ?? [];
  const isKnownMonth = (month: string) =>
    source.includes(month) || new RegExp(`\\d{4}-${String(MONTHS.indexOf(month) + 1).padStart(2, "0")}\\b`).test(text);
  // "may" is nearly always the verb.
  if (words.some((word) => word !== "may" && MONTHS.includes(word) && !isKnownMonth(word))) return true;

  return getNames(statement).some((name) => !ORDINARY_WORDS.has(name) && !source.includes(name));
}
