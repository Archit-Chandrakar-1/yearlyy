// Responsibility: previews an uploaded file, and stores the records the user chose to keep.
// Callers must check ownership first. The file itself is never stored.
import "server-only";
import { ApiError } from "@/lib/api-response";
import { isCareerDataset } from "@/lib/parsers/career-dataset";
import { getColumns, isSensitiveColumn, normalizeRecords, removeColumns, type RawRow } from "@/lib/parsers/normalize-records";
import { parseFile } from "@/lib/parsers/parse-file";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { measure } from "@/lib/timing";
import type { DataSource, DataSourceKind, FileFormat, NormalizedRecordDraft, UploadPreview } from "@/lib/types";

const SAMPLE_ROWS = 8;
const SAMPLE_CELL_LENGTH = 120;
const INSERT_BATCH = 1000;

export async function getProjectYear(projectId: string): Promise<number> {
  const { data, error } = await createServerSupabaseClient()
    .from("projects")
    .select("year")
    .eq("id", projectId)
    .single();
  if (error) throw error;
  return data.year;
}

/** Entries dated outside the review year are not needed for it, so they are never stored. */
function selectForYear(rows: RawRow[], year: number): NormalizedRecordDraft[] {
  return normalizeRecords(rows).filter(
    ({ occurredOn }) => occurredOn === null || occurredOn.startsWith(`${year}-`),
  );
}

export async function previewUpload(projectId: string, file: File): Promise<UploadPreview> {
  const [{ rows }, year] = await Promise.all([parseFile(file), getProjectYear(projectId)]);
  const records = selectForYear(rows, year);
  const dates = records.flatMap((record) => record.occurredOn ?? []).sort();

  return {
    columns: getColumns(rows).map((name) => ({ name, isSensitive: isSensitiveColumn(name) })),
    sampleRows: rows
      .slice(0, SAMPLE_ROWS)
      .map(({ values }) =>
        Object.fromEntries(
          Object.entries(values).map(([name, value]) => [name, value.slice(0, SAMPLE_CELL_LENGTH)]),
        ),
      ),
    isCareerDataset: isCareerDataset(getColumns(rows)),
    recordCount: records.length,
    skippedCount: rows.length - records.length,
    dateRange: dates.length ? { from: dates[0], to: dates[dates.length - 1] } : null,
  };
}

interface NewSource {
  projectId: string;
  kind: DataSourceKind;
  format: FileFormat;
  fileName: string;
  records: NormalizedRecordDraft[];
}

/** Stores a source with all of its records, or nothing at all. */
export async function storeSource({ projectId, kind, format, fileName, records }: NewSource): Promise<DataSource> {
  return measure(
    "upload.store",
    async () => {
      const supabase = createServerSupabaseClient();
      const { data: source, error } = await supabase
        .from("data_sources")
        .insert({
          project_id: projectId,
          kind,
          format,
          file_name: fileName.slice(0, 200),
          record_count: records.length,
        })
        .select("id, created_at")
        .single();
      if (error) throw error;

      for (let from = 0; from < records.length; from += INSERT_BATCH) {
        const { error: recordError } = await supabase.from("normalized_records").insert(
          records.slice(from, from + INSERT_BATCH).map((record) => ({
            project_id: projectId,
            data_source_id: source.id,
            source_row: record.sourceRow,
            occurred_on: record.occurredOn,
            title: record.title,
            description: record.description,
            category: record.category,
            amount: record.amount,
            currency: record.currency,
            metadata: record.metadata,
          })),
        );
        if (recordError) {
          // Removing the source also removes any records already saved.
          await supabase.from("data_sources").delete().eq("id", source.id);
          throw recordError;
        }
      }
      return {
        id: source.id,
        projectId,
        kind,
        format,
        fileName: fileName.slice(0, 200),
        recordCount: records.length,
        createdAt: source.created_at,
      };
    },
    () => ({ records: records.length }),
  );
}

interface SaveUploadInput {
  projectId: string;
  kind: DataSourceKind;
  file: File;
  excludedColumns: string[];
}

export async function saveUpload({ projectId, kind, file, excludedColumns }: SaveUploadInput): Promise<DataSource> {
  const [{ format, rows }, year] = await Promise.all([parseFile(file), getProjectYear(projectId)]);
  const records = selectForYear(removeColumns(rows, excludedColumns), year);
  if (!records.length) {
    throw new ApiError("VALIDATION_ERROR", `Nothing to save: no entries from ${year} are left in this file`);
  }
  const source = await storeSource({ projectId, kind, format, fileName: file.name, records });

  // New data makes any earlier analysis out of date.
  const supabase = createServerSupabaseClient();
  const { error } = await supabase
    .from("projects")
    .update({ status: "draft", updated_at: new Date().toISOString() })
    .eq("id", projectId);
  if (error) {
    await supabase.from("data_sources").delete().eq("id", source.id);
    throw error;
  }
  return source;
}
