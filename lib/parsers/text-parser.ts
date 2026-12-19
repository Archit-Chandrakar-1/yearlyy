// Responsibility: splits free text, such as journal entries, into dated raw rows.
import "server-only";
import { notImplemented } from "@/lib/api-response";
import type { RawRow } from "@/lib/parsers/normalize-records";

export function parseText(_text: string): RawRow[] {
  throw notImplemented("TXT parsing");
}
