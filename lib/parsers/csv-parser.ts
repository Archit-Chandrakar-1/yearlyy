// Responsibility: turns CSV text into raw rows, using Papa Parse.
import "server-only";
import { notImplemented } from "@/lib/api-response";
import type { RawRow } from "@/lib/parsers/normalize-records";

export function parseCsv(_text: string): RawRow[] {
  throw notImplemented("CSV parsing");
}
