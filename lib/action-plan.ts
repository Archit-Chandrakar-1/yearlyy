// Responsibility: creates, stores and edits a project's plan for the next year. Callers must check ownership
// first. Plan content is never logged.
import "server-only";
import { prepareActionPlanContext } from "@/lib/ai/context-source";
import { assertGeminiConfigured } from "@/lib/ai/gemini";
import { generateActionPlan } from "@/lib/ai/grounded";
import { getAnalysis, getObjective } from "@/lib/analysis";
import { ApiError } from "@/lib/api-response";
import { hasConsent } from "@/lib/consent";
import { CONSENT_VERSION } from "@/lib/constants";
import { loadSources, type StoredEvidence } from "@/lib/evidence-sources";
import type { Owner } from "@/lib/ownership";
import { isRunning, loadPlans, updatePlans } from "@/lib/plan-store";
import type { ActionPlan, ActionPlanState, PlanAction } from "@/lib/types";
import type { UpdateActionPlanInput } from "@/lib/validators/project";

type StoredPlan = ActionPlan<StoredEvidence>;

const alreadyGenerating = () => new ApiError("CONFLICT", "Your plan is already being made. Check again in a minute.");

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
  const { plan, generatingSince } = await loadPlans(projectId);
  return { plan: plan && (await toPlan(projectId, plan)), isGenerating: isRunning(generatingSince) };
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
  const [saved, analysis, objective, isAllowed] = await Promise.all([
    loadPlans(projectId),
    getAnalysis(projectId),
    getObjective(projectId),
    hasConsent(projectId, "ai_analysis", CONSENT_VERSION),
  ]);
  if (saved.plan && !replaceExisting) {
    throw new ApiError("CONFLICT", "You already have a plan. Confirm that you want to replace it.");
  }
  if (analysis.status !== "complete" || !isAllowed) {
    throw new ApiError("CONFLICT", "Run the analysis on your current data first");
  }

  const startedAt = new Date().toISOString();
  await updatePlans(projectId, ({ generatingSince }) => {
    if (isRunning(generatingSince)) throw alreadyGenerating();
    return { generatingSince: startedAt };
  });
  /** Saves only if this run has not been replaced by a newer one. */
  const finish = (plan?: StoredPlan) =>
    updatePlans(projectId, ({ generatingSince }) => {
      if (generatingSince !== startedAt) {
        throw new ApiError("CONFLICT", "Your plan changed while a new one was being made. Try again.");
      }
      return { generatingSince: null, ...(plan && { plan }) };
    });

  try {
    const context = await prepareActionPlanContext(owner, projectId, analysis.insights);
    const result = await generateActionPlan(context, objective);
    if (result.status === "insufficient") {
      await finish();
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
    await finish(plan);
    return { status: "complete", plan: await toPlan(projectId, plan) };
  } catch (error) {
    // If this also fails, the run simply becomes stale and can be retried after two minutes.
    await finish().catch(() => undefined);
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
  const { plan } = await updatePlans(projectId, (state) => {
    if (!state.plan) throw new ApiError("NOT_FOUND", "There is no plan to change");
    if (isRunning(state.generatingSince)) throw alreadyGenerating();
    return {
      plan: changeAction(state.plan, actionId, (action) => {
        if (input.operation === "remove") return [];
        if (input.operation === "accept") return [{ ...action, isAccepted: input.isAccepted }];
        const { action: text, schedule, effort } = input;
        const isReworded = text !== action.action || schedule !== action.schedule;
        return [{ ...action, action: text, schedule, effort, isEdited: action.isEdited || isReworded }];
      }),
    };
  });
  return { plan: plan && (await toPlan(projectId, plan)), isGenerating: false };
}

/** Deletes only the year plan. A career plan in the same row is kept. */
export async function deleteActionPlan(projectId: string): Promise<void> {
  await updatePlans(projectId, () => ({ plan: null, generatingSince: null }));
}
