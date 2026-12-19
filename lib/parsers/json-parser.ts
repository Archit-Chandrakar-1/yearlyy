// Responsibility: turns a JSON array (or an object containing one) into raw rows.
import "server-only";
import { notImplemented } from "@/lib/api-response";
import type { RawRow } from "@/lib/parsers/normalize-records";

export function parseJson(_text: string): RawRow[] {
  throw notImplemented("JSON parsing");
}
