// Responsibility: creates, stores and edits a project's action plan. Callers must check ownership
// first. Plan content is never logged.
//
// action_plans has one row per project. Its JSON column, `items`, holds a StoredState. Every write
// names the revision it read, so two edits at once, or an edit during generation, cannot silently
// overwrite each other.
import "server-only";
import { z } from "zod";
import { prepareActionPlanContext } from "@/lib/ai/context-source";
import { assertGeminiConfigured } from "@/lib/ai/gemini";
import { generateActionPlan } from "@/lib/ai/grounded";
import { getAnalysis, getObjective } from "@/lib/analysis";
import { ApiError } from "@/lib/api-response";
import { hasConsent } from "@/lib/consent";
import { CONSENT_VERSION, LEVELS } from "@/lib/constants";
import { loadSources, storedEvidenceSchema, type StoredEvidence } from "@/lib/evidence-sources";
import type { Owner } from "@/lib/ownership";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import type { ActionPlan, ActionPlanState, PlanAction } from "@/lib/types";
import type { UpdateActionPlanInput } from "@/lib/validators/project";

// Longer than the route's maxDuration, so a run this old has certainly stopped.
const STALE_RUN_MS = 2 * 60 * 1000;
const MAX_EDIT_ATTEMPTS = 3;
const UNIQUE_VIOLATION = "23505";

const evidence = z.array(storedEvidenceSchema);
const planSchema = z.object({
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
const stateSchema = z.object({
  revision: z.number().int(),
  generatingSince: z.string().nullable(),
  plan: planSchema.nullable(),
});

type StoredPlan = ActionPlan<StoredEvidence>;
type StoredState = z.infer<typeof stateSchema>;

const table = () => createAdminSupabaseClient().from("action_plans");

const isGenerating = ({ generatingSince }: StoredState) =>
  generatingSince !== null && Date.now() - Date.parse(generatingSince) < STALE_RUN_MS;

const alreadyGenerating = () => new ApiError("CONFLICT", "Your plan is already being made. Check again in a minute.");

async function loadState(projectId: string): Promise<StoredState | null> {
  const { data, error } = await table().select("items").eq("project_id", projectId).maybeSingle();
  if (error) throw error;
  return data && stateSchema.parse(data.items);
}

/** Saves the next state if nothing has changed since `revision`. Returns false if something has. */
async function saveState(projectId: string, revision: number, next: Omit<StoredState, "revision">): Promise<boolean> {
  const { data, error } = await table()
    .update({
      summary: next.plan?.direction ?? "",
      items: { ...next, revision: revision + 1 },
      ...(next.plan && { target_year: next.plan.year, created_at: next.plan.createdAt }),
    })
    .eq("project_id", projectId)
    .eq("items->>revision", String(revision))
    .select("id");
  if (error) throw error;
  return data.length > 0;
}

/** Marks the plan as being generated, keeping any saved plan. Returns the revision now held. */
async function claimGeneration(projectId: string, state: StoredState | null, year: number): Promise<number> {
  const generatingSince = new Date().toISOString();
  if (state) {
    if (isGenerating(state) || !(await saveState(projectId, state.revision, { generatingSince, plan: state.plan }))) {
      throw alreadyGenerating();
    }
    return state.revision + 1;
  }
  const { error } = await table().insert({
    project_id: projectId,
    target_year: year,
    summary: "",
    items: { revision: 1, generatingSince, plan: null },
  });
  // Another request created the row first.
  if (error?.code === UNIQUE_VIOLATION) throw alreadyGenerating();
  if (error) throw error;
  return 1;
}

async function toPlan(projectId: string, plan: StoredPlan): Promise<ActionPlan> {
  const goals = plan.focusAreas.flatMap((area) => area.goals);
  const cited = [...plan.focusAreas, ...goals, ...goals.flatMap((goal) => goal.actions)];
  const findSource = await loadSources(
    projectId,
    cited.flatMap((item) => item.evidence.map(({ recordId }) => recordId)),
  );
  const withSources = <Item extends { evidence: StoredEvidence[] }>(item: Item) => ({
    ...item,
    evidence: item.evidence.flatMap(findSource),
  });
  return {
    ...plan,
    focusAreas: plan.focusAreas.map((area) => ({
      ...withSources(area),
      goals: area.goals.map((goal) => ({ ...withSources(goal), actions: goal.actions.map(withSources) })),
    })),
  };
}

export async function getActionPlan(projectId: string): Promise<ActionPlanState> {
  const state = await loadState(projectId);
  return {
    plan: state?.plan ? await toPlan(projectId, state.plan) : null,
    isGenerating: state !== null && isGenerating(state),
  };
}

export type CreatePlanResult =
  | { status: "complete"; plan: ActionPlan }
  | { status: "insufficient"; message: string };

/** The saved plan stays untouched until a new one has passed every check. */
export async function createActionPlan(
  owner: Owner,
  projectId: string,
  replaceExisting: boolean,
): Promise<CreatePlanResult> {
  assertGeminiConfigured();
  const [state, analysis, objective, isAllowed] = await Promise.all([
    loadState(projectId),
    getAnalysis(projectId),
    getObjective(projectId),
    hasConsent(projectId, "ai_analysis", CONSENT_VERSION),
  ]);
  if (state?.plan && !replaceExisting) {
    throw new ApiError("CONFLICT", "You already have a plan. Confirm that you want to replace it.");
  }
  if (analysis.status !== "complete" || !isAllowed) {
    throw new ApiError("CONFLICT", "Run the analysis on your current data first");
  }

  const revision = await claimGeneration(projectId, state, objective.year + 1);
  const previous = state?.plan ?? null;
  const release = () => saveState(projectId, revision, { generatingSince: null, plan: previous });
  try {
    const context = await prepareActionPlanContext(owner, projectId, analysis.insights);
    const result = await generateActionPlan(context, objective);
    if (result.status === "insufficient") {
      await release();
      return result;
    }
    const now = new Date().toISOString();
    const plan: StoredPlan = {
      ...result.data,
      year: objective.year + 1,
      status: "draft",
      createdAt: now,
      updatedAt: now,
    };
    if (!(await saveState(projectId, revision, { generatingSince: null, plan }))) {
      throw new ApiError("CONFLICT", "Your plan changed while a new one was being made. Try again.");
    }
    return { status: "complete", plan: await toPlan(projectId, plan) };
  } catch (error) {
    // If this also fails, the run simply becomes stale and can be retried after two minutes.
    await release().catch(() => undefined);
    throw error;
  }
}

/** Applies a change to one action. Goals and focus areas left with no actions are removed. */
function changeAction(
  plan: StoredPlan,
  actionId: string,
  change: (action: PlanAction<StoredEvidence>) => PlanAction<StoredEvidence>[],
): StoredPlan {
  let isFound = false;
  const focusAreas = plan.focusAreas
    .map((area) => ({
      ...area,
      goals: area.goals
        .map((goal) => ({
          ...goal,
          actions: goal.actions.flatMap((action) => {
            if (action.id !== actionId) return action;
            isFound = true;
            return change(action);
          }),
        }))
        .filter((goal) => goal.actions.length > 0),
    }))
    .filter((area) => area.goals.length > 0);
  if (!isFound) throw new ApiError("NOT_FOUND", "That action is no longer in your plan");

  const actions = focusAreas.flatMap((area) => area.goals.flatMap((goal) => goal.actions));
  return {
    ...plan,
    focusAreas,
    status: actions.length > 0 && actions.every((action) => action.isAccepted) ? "accepted" : "draft",
    updatedAt: new Date().toISOString(),
  };
}

export async function updateActionPlan(input: UpdateActionPlanInput): Promise<ActionPlanState> {
  const { projectId, actionId } = input;
  for (let attempt = 0; attempt < MAX_EDIT_ATTEMPTS; attempt += 1) {
    const state = await loadState(projectId);
    if (!state?.plan) throw new ApiError("NOT_FOUND", "There is no plan to change");
    if (isGenerating(state)) throw alreadyGenerating();

    const plan = changeAction(state.plan, actionId, (action) => {
      if (input.operation === "remove") return [];
      if (input.operation === "accept") return [{ ...action, isAccepted: input.isAccepted }];
      const { action: text, schedule, effort } = input;
      const isReworded = text !== action.action || schedule !== action.schedule;
      return [{ ...action, action: text, schedule, effort, isEdited: action.isEdited || isReworded }];
    });
    if (await saveState(projectId, state.revision, { generatingSince: null, plan })) {
      return { plan: await toPlan(projectId, plan), isGenerating: false };
    }
    // Something else was saved in between, so apply the change to the newer version.
  }
  throw new ApiError("CONFLICT", "Your plan was changed somewhere else. Reload and try again.");
}

export async function deleteActionPlan(projectId: string): Promise<void> {
  const { error } = await table().delete().eq("project_id", projectId);
  if (error) throw error;
}
