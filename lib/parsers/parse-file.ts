// Responsibility: checks an uploaded file and parses it with the parser for its format.
import "server-only";
import { ApiError } from "@/lib/api-response";
import { MAX_COLUMNS_PER_FILE, MAX_RECORDS_PER_FILE } from "@/lib/constants";
import { parseCsv } from "@/lib/parsers/csv-parser";
import { parseJson } from "@/lib/parsers/json-parser";
import { getColumns, type RawRow } from "@/lib/parsers/normalize-records";
import { parseText } from "@/lib/parsers/text-parser";
import type { FileFormat } from "@/lib/types";
import { checkUploadFile } from "@/lib/validators/upload-file";

const PARSERS: Record<FileFormat, (text: string) => RawRow[]> = {
  csv: parseCsv,
  json: parseJson,
  txt: parseText,
};

export async function parseFile(file: File): Promise<{ format: FileFormat; rows: RawRow[] }> {
  const check = checkUploadFile(file);
  if (!check.ok) throw new ApiError(check.code, check.message);

  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
  } catch {
    throw new ApiError("VALIDATION_ERROR", "This file is not UTF-8 text. Export it again as UTF-8.");
  }
  // PostgreSQL cannot store null characters, and real text files do not contain them.
  if (text.includes("\0")) throw new ApiError("VALIDATION_ERROR", "This is not a text file");

  const rows = PARSERS[check.format](text);
  if (!rows.length) throw new ApiError("VALIDATION_ERROR", "No entries were found in this file");
  if (rows.length > MAX_RECORDS_PER_FILE) {
    throw new ApiError("VALIDATION_ERROR", "Files can have up to 5,000 entries. Split this one and try again.");
  }
  if (getColumns(rows).length > MAX_COLUMNS_PER_FILE) {
    throw new ApiError("VALIDATION_ERROR", "Files can have up to 100 columns");
  }
  return { format: check.format, rows };
}
