// Responsibility: removes direct identifiers from text before it is sent to the AI provider.
// This is pattern matching. Names are found only when the wording introduces them, and addresses
// and unusual formats are not detected, so the consent notice must not promise otherwise.
import "server-only";

// Order matters: longer and more specific patterns run first.
const PATTERNS: Array<[RegExp, string]> = [
  [/\bhttps?:\/\/\S+/gi, "[link]"],
  [/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, "[email]"],
  // UPI IDs such as name@okbank.
  [/\b[\w.-]{2,}@[a-z]{2,}\b/gi, "[payment-id]"],
  // Indian PAN.
  [/\b[A-Z]{5}\d{4}[A-Z]\b/gi, "[tax-id]"],
  // Aadhaar, card and bank account numbers: 12 to 19 digits, optionally grouped.
  [/\b\d(?:[ -]?\d){11,18}\b/g, "[number]"],
  [/\+\d(?:[ ()-]{0,2}\d){7,14}\b/g, "[phone]"],
  [/\b[6-9]\d{4}[ -]?\d{5}\b/g, "[phone]"],
  [/\(?\b\d{3}\)?[ .-]\d{3}[ .-]\d{4}\b/g, "[phone]"],
];

const NAME = "\\p{Lu}[\\p{L}'’]+(?:[ -]\\p{Lu}[\\p{L}'’]+){0,2}";
// Words that usually come right before a person's name, and lists such as "with Asha and Ravi".
const HONORIFIC = "(?:[Mm]rs?|[Mm]s|[Dd]r|[Pp]rof)\\.? ";
const INTRODUCTION =
  "(?:[Ww]ith|[Mm]et|[Mm]eet|[Cc]alled|[Ee]mailed|[Mm]essaged|[Tt]old|[Aa]sked|[Tt]hanked|[Mm]entored|[Vv]isited|1:1):? ";
const INTRODUCED_NAMES = new RegExp(
  `(?<!\\p{L})(?:${INTRODUCTION}(?:${HONORIFIC})?|${HONORIFIC})(${NAME}(?:(?:, | and | & )${NAME})*)`,
  "gu",
);
const NOT_NAMES =
  /^(january|february|march|april|may|june|july|august|september|october|november|december|monday|tuesday|wednesday|thursday|friday|saturday|sunday|google|the|my|our)$/i;

/**
 * Finds people's names by the words around them. A word that also appears in lower case, such as
 * "Client" in a title, is treated as an ordinary word.
 */
export function findNames(texts: string[]): string[] {
  const lowerCaseWords = new Set(texts.flatMap((text) => text.match(/(?<![\p{L}])\p{Ll}[\p{L}'’]*/gu) ?? []));
  const words = texts.flatMap((text) =>
    [...text.matchAll(INTRODUCED_NAMES)].flatMap((match) => match[1].match(/\p{Lu}[\p{L}'’]+/gu) ?? []),
  );
  return [
    ...new Set(
      words
        .map((word) => word.replace(/['’]s$/, ""))
        .filter((word) => word.length > 1 && !NOT_NAMES.test(word) && !lowerCaseWords.has(word.toLowerCase())),
    ),
  ];
}

export function redactIdentifiers(text: string, names: string[] = findNames([text])): string {
  const redacted = PATTERNS.reduce((result, [pattern, label]) => result.replace(pattern, label), text);
  if (!names.length) return redacted;
  // Names contain only letters and apostrophes, so they are safe inside a pattern.
  const anyName = `(?:${names.join("|")})`;
  return redacted.replace(new RegExp(`(?<!\\p{L})${anyName}(?:[ -]${anyName})*(?!\\p{L})`, "gu"), "[name]");
}
