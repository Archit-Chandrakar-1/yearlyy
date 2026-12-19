// Responsibility: runs a project's analysis and stores or loads its insights. Callers must check
// ownership first.
import "server-only";
import { prepareAnalysisContext } from "@/lib/ai/context-source";
import { assertGeminiConfigured } from "@/lib/ai/gemini";
import { generateInsights, type GroundedInsight } from "@/lib/ai/grounded";
import type { AnalysisObjective } from "@/lib/ai/prompts";
import { ApiError } from "@/lib/api-response";
import { recordConsent } from "@/lib/consent";
import { CONSENT_VERSION, UPLOAD_KINDS } from "@/lib/constants";
import type { Owner } from "@/lib/ownership";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { AnalysisResult, AnalysisState, ProjectStatus, SourcedEvidence } from "@/lib/types";

// Longer than the route's maxDuration, so a run this old has certainly stopped.
const STALE_RUN_MS = 2 * 60 * 1000;

async function finishRun(projectId: string, status: ProjectStatus): Promise<void> {
  const { error } = await createServerSupabaseClient()
    .from("projects")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", projectId)
    // An upload during the run resets the status to draft. Leave that alone.
    .eq("status", "analysing");
  if (error) throw error;
}

/** Marks the project as analysing. Returns false if it is already analysed or running. */
async function claimRun(projectId: string): Promise<boolean> {
  const staleBefore = new Date(Date.now() - STALE_RUN_MS).toISOString();
  const { data, error } = await createServerSupabaseClient()
    .from("projects")
    .update({ status: "analysing", updated_at: new Date().toISOString() })
    .eq("id", projectId)
    .neq("status", "complete")
    .or(`status.neq.analysing,updated_at.lt.${staleBefore}`)
    .select("id");
  if (error) throw error;
  return data.length > 0;
}

async function storeInsights(projectId: string, insights: GroundedInsight[]): Promise<void> {
  const supabase = createServerSupabaseClient();
  const { error: deleteError } = await supabase.from("insights").delete().eq("project_id", projectId);
  if (deleteError) throw deleteError;

  const rows = insights.map((insight) => ({ id: crypto.randomUUID(), insight }));
  const { error } = await supabase.from("insights").insert(
    rows.map(({ id, insight }) => ({
      id,
      project_id: projectId,
      type: insight.type,
      title: insight.title,
      summary: insight.summary,
      interpretation: insight.interpretation,
      confidence: insight.confidence,
    })),
  );
  if (error) throw error;

  const { error: evidenceError } = await supabase.from("insight_evidence").insert(
    rows.flatMap(({ id, insight }) =>
      insight.evidence.map((evidence) => ({
        project_id: projectId,
        insight_id: id,
        record_id: evidence.recordId,
        quote: evidence.quote,
        reason: evidence.reason,
      })),
    ),
  );
  if (evidenceError) {
    // An insight must never be left without its evidence.
    await supabase.from("insights").delete().eq("project_id", projectId);
    throw evidenceError;
  }
}

export async function getObjective(projectId: string): Promise<AnalysisObjective> {
  const { data, error } = await createServerSupabaseClient()
    .from("projects")
    .select("year, focus, goals")
    .eq("id", projectId)
    .single();
  if (error) throw error;
  return data;
}

/** How many insights a finished analysis has, or null if it is not finished. */
async function countFinishedInsights(projectId: string): Promise<number | null> {
  const supabase = createServerSupabaseClient();
  const [project, insights] = await Promise.all([
    supabase.from("projects").select("status").eq("id", projectId).single(),
    supabase.from("insights").select("id").eq("project_id", projectId),
  ]);
  if (project.error) throw project.error;
  if (insights.error) throw insights.error;
  return project.data.status === "complete" ? insights.data.length : null;
}

export async function runAnalysis(owner: Owner, projectId: string): Promise<AnalysisResult> {
  assertGeminiConfigured();
  if (!(await claimRun(projectId))) {
    // Unchanged data gives the stored result instead of paying for the same analysis twice.
    const insightCount = await countFinishedInsights(projectId);
    if (insightCount !== null) return { status: "complete", insightCount };
    throw new ApiError("CONFLICT", "An analysis is already running for this project");
  }

  try {
    await recordConsent(projectId, "ai_analysis", CONSENT_VERSION);

    const objective = await getObjective(projectId);
    const context = await prepareAnalysisContext(owner, projectId, {
      dateRange: { from: `${objective.year}-01-01`, to: `${objective.year}-12-31` },
      // Career data has its own review, with stricter rules about what may be said.
      kinds: UPLOAD_KINDS,
    });
    const result = await generateInsights(context, objective);
    if (result.status === "insufficient") {
      await finishRun(projectId, "draft");
      return result;
    }
    await storeInsights(projectId, result.data);
    await finishRun(projectId, "complete");
    return { status: "complete", insightCount: result.data.length };
  } catch (error) {
    // If this also fails, the run simply becomes stale and can be retried after two minutes.
    await finishRun(projectId, "failed").catch(() => undefined);
    throw error;
  }
}

export async function getAnalysis(projectId: string): Promise<AnalysisState> {
  const supabase = createServerSupabaseClient();
  const [project, insights, evidence, sources] = await Promise.all([
    supabase.from("projects").select("status").eq("id", projectId).single(),
    supabase
      .from("insights")
      .select("id, type, title, summary, interpretation, confidence, created_at")
      .eq("project_id", projectId)
      .order("confidence", { ascending: false }),
    supabase.from("insight_evidence").select("insight_id, record_id, quote, reason").eq("project_id", projectId),
    supabase.from("data_sources").select("id, file_name").eq("project_id", projectId),
  ]);
  for (const { error } of [project, insights, evidence, sources]) if (error) throw error;

  const recordIds = [...new Set((evidence.data ?? []).map((row) => row.record_id))];
  const records = recordIds.length
    ? await supabase
        .from("normalized_records")
        .select("id, data_source_id, source_row, occurred_on, title")
        .eq("project_id", projectId)
        .in("id", recordIds)
    : { data: [], error: null };
  if (records.error) throw records.error;

  const recordById = new Map(records.data.map((row) => [row.id, row]));
  const fileNameById = new Map((sources.data ?? []).map((row) => [row.id, row.file_name]));

  const evidenceFor = (insightId: string): SourcedEvidence[] =>
    (evidence.data ?? [])
      .filter((row) => row.insight_id === insightId)
      .flatMap((row) => {
        const record = recordById.get(row.record_id);
        if (!record) return [];
        return {
          recordId: row.record_id,
          quote: row.quote,
          reason: row.reason,
          record: {
            title: record.title,
            occurredOn: record.occurred_on,
            sourceRow: record.source_row,
            fileName: fileNameById.get(record.data_source_id) ?? "",
          },
        };
      });

  return {
    status: project.data!.status,
    insights: (insights.data ?? []).map((row) => ({
      id: row.id,
      projectId,
      type: row.type,
      title: row.title,
      summary: row.summary,
      interpretation: row.interpretation,
      confidence: row.confidence,
      evidence: evidenceFor(row.id),
      createdAt: row.created_at,
    })),
  };
}
