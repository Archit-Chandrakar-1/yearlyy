// Responsibility: turns CSV text into raw rows, using Papa Parse.
import "server-only";
import Papa from "papaparse";
import { ApiError } from "@/lib/api-response";
import type { RawRow } from "@/lib/parsers/normalize-records";

export function parseCsv(text: string): RawRow[] {
  const { data, errors, meta } = Papa.parse<Record<string, unknown>>(text, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (header) => header.trim(),
  });
  if (errors.some((error) => error.type === "Quotes")) {
    throw new ApiError("VALIDATION_ERROR", "This CSV file has an unclosed quotation mark");
  }

  const misaligned = new Set(errors.flatMap((error) => (error.type === "FieldMismatch" ? (error.row ?? []) : [])));
  const columns = (meta.fields ?? []).filter(Boolean);
  return data.map((row, index) => ({
    sourceRow: index + 1,
    values: Object.fromEntries(columns.map((name) => [name, String(row[name] ?? "").trim()])),
    ...(misaligned.has(index) && { isMisaligned: true }),
  }));
}
