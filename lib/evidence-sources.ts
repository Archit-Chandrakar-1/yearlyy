// Responsibility: stored evidence, and the date, file and position of the entries it cites.
import "server-only";
import { z } from "zod";
import { EVIDENCE_STATUSES } from "@/lib/constants";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { SourcedEvidence } from "@/lib/types";

/** Title and quote are the redacted versions the AI was given. */
export const storedEvidenceSchema = z.object({
  recordId: z.string(),
  title: z.string(),
  quote: z.string(),
  /** The record's own ID in a career dataset, such as C001. */
  sourceId: z.string().optional(),
  status: z.enum(EVIDENCE_STATUSES).optional(),
});
export type StoredEvidence = z.infer<typeof storedEvidenceSchema>;

/** Returns a function that completes stored evidence, or drops it if the entry is gone. */
export async function loadSources(
  projectId: string,
  recordIds: string[],
): Promise<(evidence: StoredEvidence) => SourcedEvidence[]> {
  if (!recordIds.length) return () => [];
  const supabase = createServerSupabaseClient();
  const [records, sources] = await Promise.all([
    supabase
      .from("normalized_records")
      .select("id, data_source_id, source_row, occurred_on")
      .eq("project_id", projectId)
      .in("id", [...new Set(recordIds)]),
    supabase.from("data_sources").select("id, file_name").eq("project_id", projectId),
  ]);
  if (records.error) throw records.error;
  if (sources.error) throw sources.error;
  const recordById = new Map(records.data.map((row) => [row.id, row]));
  const fileNameById = new Map(sources.data.map((row) => [row.id, row.file_name]));

  return ({ recordId, title, quote, sourceId, status }) => {
    const record = recordById.get(recordId);
    if (!record) return [];
    return [
      {
        recordId,
        quote,
        reason: "",
        record: {
          title,
          ...(sourceId && { sourceId }),
          ...(status && { status }),
          occurredOn: record.occurred_on,
          sourceRow: record.source_row,
          fileName: fileNameById.get(record.data_source_id) ?? "",
        },
      },
    ];
  };
}
