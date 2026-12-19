// Responsibility: stores a project's career dataset, and runs, saves and loads its review. Callers
// must check ownership first.
import "server-only";
import { z } from "zod";
import {
  buildCareerContext,
  buildCareerQuestionContext,
  generateCareerReview,
  type CareerContext,
  type CareerRecord,
} from "@/lib/ai/career-review";
import type { ContextResult } from "@/lib/ai/context-builder";
import { assertGeminiConfigured } from "@/lib/ai/gemini";
import { ApiError } from "@/lib/api-response";
import { hasConsent, requireConsent } from "@/lib/consent";
import { CAREER_CONSENT_VERSION, EVIDENCE_STATUSES, LEVELS, MIN_CAREER_ROWS } from "@/lib/constants";
import { careerMetadataSchema, parseCareerDataset } from "@/lib/parsers/career-dataset";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { measure } from "@/lib/timing";
import type { CareerPreview, CareerResult, CareerReview, CareerState, EvidenceStatus } from "@/lib/types";
import { getProjectYear, storeSource } from "@/lib/uploads";

// Longer than the route's maxDuration, so a run this old has certainly stopped.
const STALE_RUN_MS = 2 * 60 * 1000;
const UNIQUE_VIOLATION = "23505";
const SAMPLE_ROWS = 6;

const sourceIds = z.array(z.string());
const conclusions = z.array(
  z.object({
    title: z.string(),
    confirmedEvidence: z.string().nullable(),
    interpretation: z.string().nullable(),
    missingEvidence: z.string().nullable(),
    basis: z.enum(["confirmed", "interpretation", "insufficient"]),
    confidence: z.enum(LEVELS),
    sourceIds,
  }),
);
const reviewSchema: z.ZodType<CareerReview> = z.object({
  headline: z.string().nullable(),
  strengths: conclusions,
  slowed: conclusions,
  rootCauses: conclusions,
  gaps: z.array(z.object({ topic: z.string(), whyItMatters: z.string(), sourceIds })),
  priorities: z.array(
    z.object({
      title: z.string(),
      reason: z.string(),
      firstStep: z.string(),
      successMeasure: z.string(),
      confidence: z.enum(LEVELS),
      sourceIds,
    }),
  ),
  plan: z.array(
    z.object({
      week: z.number(),
      focus: z.string(),
      actions: z.array(z.object({ action: z.string(), doneWhen: z.string(), sourceIds })),
    }),
  ),
  limitations: z.string().nullable(),
  sources: z.array(
    z.object({
      sourceId: z.string(),
      observation: z.string(),
      evidence: z.string(),
      status: z.enum(EVIDENCE_STATUSES),
    }),
  ),
  createdAt: z.string(),
});

const reviews = () => createServerSupabaseClient().from("career_reviews");

export async function previewCareerDataset(projectId: string, file: File): Promise<CareerPreview> {
  const { records, issues, ignoredColumns } = await parseCareerDataset(file, await getProjectYear(projectId));
  const countStatus = (status: EvidenceStatus) =>
    records.filter(({ metadata }) => metadata.evidenceStatus === status).length;
  return {
    validCount: records.length,
    issues,
    ignoredColumns,
    statusCounts: Object.fromEntries(
      EVIDENCE_STATUSES.map((status) => [status, countStatus(status)]),
    ) as CareerPreview["statusCounts"],
    sample: records.slice(0, SAMPLE_ROWS).map(({ title, category, metadata }) => ({
      sourceId: metadata.sourceId,
      category: category as CareerPreview["sample"][number]["category"],
      observation: title,
      status: metadata.evidenceStatus,
    })),
  };
}

/** Saves the valid rows, replacing any earlier career dataset and the review made from it. */
export async function saveCareerDataset(projectId: string, file: File): Promise<void> {
  const { records, issues } = await parseCareerDataset(file, await getProjectYear(projectId));
  if (records.length < MIN_CAREER_ROWS) {
    throw new ApiError(
      "VALIDATION_ERROR",
      `At least ${MIN_CAREER_ROWS} valid rows are needed. This file has ${records.length}.`,
      issues,
    );
  }
  const source = await storeSource({ projectId, kind: "career", format: "csv", fileName: file.name, records });
  const { error } = await createServerSupabaseClient()
    .from("data_sources")
    .delete()
    .eq("project_id", projectId)
    .eq("kind", "career")
    .neq("id", source.id);
  if (error) throw error;
}

async function getDataset(projectId: string) {
  const { data, error } = await createServerSupabaseClient()
    .from("data_sources")
    .select("id, file_name, record_count")
    .eq("project_id", projectId)
    .eq("kind", "career")
    .order("created_at", { ascending: false })
    .limit(1);
  if (error) throw error;
  return data.at(0) ?? null;
}

export async function getSavedReview(projectId: string) {
  const { data, error } = await reviews()
    .select("status, started_at, content")
    .eq("project_id", projectId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return {
    isRunning: data.status === "analysing" && Date.now() - Date.parse(data.started_at) < STALE_RUN_MS,
    // A run that was cut off leaves "analysing" behind.
    hasFailed: data.status !== "complete",
    review: data.content ? reviewSchema.parse(data.content) : null,
  };
}

export async function getCareerState(projectId: string): Promise<CareerState> {
  const [dataset, saved, isAllowed] = await Promise.all([
    getDataset(projectId),
    getSavedReview(projectId),
    hasConsent(projectId, "ai_career", CAREER_CONSENT_VERSION),
  ]);
  return {
    dataset: dataset && { fileName: dataset.file_name, recordCount: dataset.record_count },
    isRunning: saved?.isRunning ?? false,
    hasFailed: Boolean(saved && !saved.isRunning && saved.hasFailed),
    hasConsent: isAllowed,
    review: saved?.review ?? null,
  };
}

/** Loads only this project's records from its current career dataset. */
async function loadCareerRecords(projectId: string, dataSourceId: string): Promise<CareerRecord[]> {
  const { data, error } = await createServerSupabaseClient()
    .from("normalized_records")
    .select("id, title, description, category, metadata")
    .eq("project_id", projectId)
    .eq("data_source_id", dataSourceId)
    .order("source_row");
  if (error) throw error;
  return data.map((row) => ({
    id: row.id,
    category: row.category,
    observation: row.title,
    evidence: row.description ?? "",
    metadata: careerMetadataSchema.parse(row.metadata),
  }));
}

/** Only the career records that bear on the question. Never reads any other data source. */
export async function prepareCareerQuestion(projectId: string, question: string): Promise<ContextResult<CareerContext>> {
  return measure(
    "ai.context.career_chat",
    async () => {
      const dataset = await getDataset(projectId);
      return buildCareerQuestionContext(question, dataset ? await loadCareerRecords(projectId, dataset.id) : []);
    },
    (result) =>
      result.status === "ready"
        ? { records: result.context.items.length, contextCharacters: result.context.characters }
        : { records: 0, contextCharacters: 0 },
  );
}

/** Marks the review as running, keeping any saved one. Throws if a run is already under way. */
async function claimRun(projectId: string, dataSourceId: string, exists: boolean): Promise<string> {
  const startedAt = new Date().toISOString();
  const alreadyRunning = () =>
    new ApiError("CONFLICT", "Your career review is already being made. Check again in a minute.");
  if (!exists) {
    const { error } = await reviews().insert({
      project_id: projectId,
      data_source_id: dataSourceId,
      status: "analysing",
      started_at: startedAt,
    });
    if (error?.code === UNIQUE_VIOLATION) throw alreadyRunning();
    if (error) throw error;
    return startedAt;
  }
  const staleBefore = new Date(Date.now() - STALE_RUN_MS).toISOString();
  const { data, error } = await reviews()
    .update({ status: "analysing", started_at: startedAt })
    .eq("project_id", projectId)
    .or(`status.neq.analysing,started_at.lt.${staleBefore}`)
    .select("project_id");
  if (error) throw error;
  if (!data.length) throw alreadyRunning();
  return startedAt;
}

interface RunOptions {
  consentVersion?: string;
  regenerate: boolean;
}

/** There is no fallback: if Gemini or the checks fail, the saved review stays as it was. */
export async function runCareerReview(
  projectId: string,
  { consentVersion, regenerate }: RunOptions,
): Promise<CareerResult> {
  assertGeminiConfigured();
  const [dataset, saved] = await Promise.all([getDataset(projectId), getSavedReview(projectId)]);
  if (!dataset) throw new ApiError("CONFLICT", "Upload your career dataset first");
  // Unchanged data gives the saved review instead of paying for the same one twice.
  if (saved?.review && !saved.isRunning && !regenerate) return { status: "complete", review: saved.review };
  await requireConsent(projectId, "ai_career", CAREER_CONSENT_VERSION, Boolean(consentVersion));

  const startedAt = await claimRun(projectId, dataset.id, saved !== null);
  /** Writes only if this run still owns the row. Returns false if the dataset was replaced. */
  const finish = async (review: CareerReview | null): Promise<boolean> => {
    const { data, error } = await reviews()
      .update({
        status: review ? "complete" : "failed",
        content: review,
        updated_at: new Date().toISOString(),
      })
      .eq("project_id", projectId)
      .eq("started_at", startedAt)
      .select("project_id");
    if (error) throw error;
    return data.length > 0;
  };
  const previous = saved?.review ?? null;

  try {
    const context = await measure(
      "ai.context.career",
      async () => buildCareerContext(await loadCareerRecords(projectId, dataset.id)),
      (result) =>
        result.status === "ok"
          ? { records: result.data.items.length, contextCharacters: result.data.characters }
          : { records: 0, contextCharacters: 0 },
    );
    const result = context.status === "ok" ? await generateCareerReview(context.data) : context;
    if (result.status === "insufficient") {
      // Not a failure, so leave no sign of one behind.
      if (previous) await finish(previous);
      else await reviews().delete().eq("project_id", projectId).eq("started_at", startedAt);
      return result;
    }
    const review = { ...result.data, createdAt: new Date().toISOString() };
    if (!(await finish(review))) {
      throw new ApiError("CONFLICT", "Your dataset was replaced while the review was being made. Try again.");
    }
    return { status: "complete", review };
  } catch (error) {
    // If this also fails, the run simply becomes stale and can be retried after two minutes.
    await finish(previous).catch(() => undefined);
    throw error;
  }
}
