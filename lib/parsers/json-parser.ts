// Responsibility: turns a JSON array (or an object containing one) into raw rows.
import "server-only";
import { ApiError } from "@/lib/api-response";
import type { RawRow } from "@/lib/parsers/normalize-records";

type JsonObject = Record<string, unknown>;

const isObject = (value: unknown): value is JsonObject =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isObjectList = (value: unknown): value is JsonObject[] =>
  Array.isArray(value) && value.length > 0 && value.every(isObject);

/** Flattens one level, so a calendar's start: { date } becomes "start.date". */
function flatten(row: JsonObject): Record<string, string> {
  const entries = Object.entries(row).flatMap(([key, value]) =>
    isObject(value)
      ? Object.entries(value).map(([inner, nested]) => [`${key}.${inner}`, nested] as const)
      : [[key, value] as const],
  );
  return Object.fromEntries(
    entries.map(([key, value]) => {
      if (value === null || value === undefined) return [key, ""];
      return [key, typeof value === "object" ? JSON.stringify(value) : String(value).trim()];
    }),
  );
}

export function parseJson(text: string): RawRow[] {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new ApiError("VALIDATION_ERROR", "This file is not valid JSON");
  }
  const list = isObject(data) ? Object.values(data).find(isObjectList) : data;
  if (!isObjectList(list)) {
    throw new ApiError("VALIDATION_ERROR", "This JSON file does not contain a list of entries");
  }
  return list.map((row, index) => ({ sourceRow: index + 1, values: flatten(row) }));
}
