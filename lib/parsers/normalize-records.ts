// Responsibility: maps raw rows from any parser onto the common NormalizedRecord shape.
import "server-only";
import { notImplemented } from "@/lib/api-response";
import type { DataSourceKind, NormalizedRecordDraft } from "@/lib/types";

export interface RawRow {
  /** 1-based position in the uploaded file. */
  sourceRow: number;
  values: Record<string, unknown>;
}

export function normalizeRecords(_rows: RawRow[], _kind: DataSourceKind): NormalizedRecordDraft[] {
  throw notImplemented("Record normalisation");
}
