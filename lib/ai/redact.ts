// Responsibility: removes direct identifiers from text before it is sent to the AI provider.
// This is pattern matching: it does not detect names, addresses or unusual formats.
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

export function redactIdentifiers(text: string): string {
  return PATTERNS.reduce((result, [pattern, label]) => result.replace(pattern, label), text);
}
