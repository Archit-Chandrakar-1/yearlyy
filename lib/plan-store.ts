// Responsibility: the action_plans row, which holds both the year plan and the career plan.
//
// The table has one row per project, with everything in its JSON column, `items`. Every write names
// the revision it read and is retried on the latest version if something else was saved in between,
// so edits made at the same time are never lost. Callers must check ownership first.
import "server-only";
import { z } from "zod";
import { ApiError } from "@/lib/api-response";
import { EVIDENCE_STATUSES, LEVELS, PLAN_HORIZONS } from "@/lib/constants";
import { storedEvidenceSchema } from "@/lib/evidence-sources";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { CareerPlan } from "@/lib/types";

// Longer than the routes' maxDuration, so a run this old has certainly stopped.
const STALE_RUN_MS = 2 * 60 * 1000;
const MAX_ATTEMPTS = 3;
const UNIQUE_VIOLATION = "23505";

const evidence = z.array(storedEvidenceSchema);
const yearPlanSchema = z.object({
  title: z.string(),
  year: z.number(),
  direction: z.string(),
  focusAreas: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      reason: z.string(),
      priority: z.enum(LEVELS),
      evidence,
      goals: z.array(
        z.object({
          id: z.string(),
          title: z.string(),
          desiredOutcome: z.string(),
          timeframe: z.string(),
          successMetric: z.string(),
          rationale: z.string(),
          evidence,
          actions: z.array(
            z.object({
              id: z.string(),
              action: z.string(),
              horizon: z.enum(PLAN_HORIZONS).optional(),
              schedule: z.string(),
              effort: z.enum(LEVELS),
              expectedImpact: z.string(),
              evidence,
              isAccepted: z.boolean(),
              isEdited: z.boolean(),
            }),
          ),
        }),
      ),
    }),
  ),
  limitations: z.string().nullable(),
  confidence: z.number(),
  status: z.enum(["draft", "accepted"]),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const careerPlanSchema: z.ZodType<CareerPlan> = z.object({
  startDate: z.string(),
  updatedAt: z.string(),
  actions: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      whyItMatters: z.string(),
      relatedInsight: z.string(),
      expectedOutcome: z.string(),
      completionCriteria: z.string(),
      priority: z.enum(PLAN_HORIZONS),
      targetDate: z.string(),
      isComplete: z.boolean(),
      isEdited: z.boolean(),
      sources: z.array(
        z.object({
          sourceId: z.string(),
          observation: z.string(),
          evidence: z.string(),
          status: z.enum(EVIDENCE_STATUSES),
        }),
      ),
    }),
  ),
});

const stateSchema = z.object({
  revision: z.number().int(),
  /** The year plan. */
  plan: yearPlanSchema.nullable().default(null),
  generatingSince: z.string().nullable().default(null),
  career: careerPlanSchema.nullable().default(null),
  careerGeneratingSince: z.string().nullable().default(null),
});
export type PlanState = Omit<z.infer<typeof stateSchema>, "revision">;

const EMPTY: PlanState = { plan: null, generatingSince: null, career: null, careerGeneratingSince: null };

const table = () => createServerSupabaseClient().from("action_plans");

export const isRunning = (since: string | null) =>
  since !== null && Date.now() - Date.parse(since) < STALE_RUN_MS;

async function loadRow(projectId: string) {
  const { data, error } = await table().select("items").eq("project_id", projectId).maybeSingle();
  if (error) throw error;
  return data && stateSchema.parse(data.items);
}

export async function loadPlans(projectId: string): Promise<PlanState> {
  return (await loadRow(projectId)) ?? EMPTY;
}

/** The table's own columns describe the year plan. */
const toColumns = ({ plan }: PlanState) => ({
  summary: plan?.direction ?? "",
  ...(plan && { target_year: plan.year, created_at: plan.createdAt }),
});

/**
 * Applies `change` to the latest saved state. It may run more than once, so it must only work out
 * what to save, or throw to refuse. Whatever it leaves out is kept.
 */
export async function updatePlans(
  projectId: string,
  change: (state: PlanState) => Partial<PlanState>,
): Promise<PlanState> {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    const row = await loadRow(projectId);
    const { revision, ...current } = row ?? { ...EMPTY, revision: 0 };
    const next = { ...current, ...change(current) };
    const items = { ...next, revision: revision + 1 };

    if (row) {
      const { data, error } = await table()
        .update({ ...toColumns(next), items })
        .eq("project_id", projectId)
        .eq("items->>revision", String(revision))
        .select("id");
      if (error) throw error;
      if (data.length) return next;
    } else {
      const { error } = await table().insert({
        project_id: projectId,
        target_year: new Date().getUTCFullYear() + 1,
        ...toColumns(next),
        items,
      });
      if (!error) return next;
      if (error.code !== UNIQUE_VIOLATION) throw error;
    }
    // Something else was saved first, so start again from the newer version.
  }
  throw new ApiError("CONFLICT", "Your plan was changed somewhere else. Reload and try again.");
}
