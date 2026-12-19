// Responsibility: creates, stores and changes a project's career action plan. Completed actions and
// actions changed by hand belong to the user, so generating never replaces them. Callers must check
// ownership first. Plan content is never logged.
import "server-only";
import { addDays, generateCareerActions, getConfirmedInsights, sortActions } from "@/lib/ai/career-plan";
import { assertGeminiConfigured } from "@/lib/ai/gemini";
import { ApiError } from "@/lib/api-response";
import { getSavedReview } from "@/lib/career";
import { hasConsent, requireConsent } from "@/lib/consent";
import { CAREER_CONSENT_VERSION, HORIZON_DAYS, PLAN_HORIZONS } from "@/lib/constants";
import { isRunning, loadPlans, updatePlans } from "@/lib/plan-store";
import type { CareerAction, CareerPlan, CareerPlanResult, CareerPlanState, PlanHorizon } from "@/lib/types";
import type { UpdateCareerPlanInput } from "@/lib/validators/project";

const ACTIONS_PER_LEVEL = 3;
const MAX_DAYS_AHEAD = 365;

const isKept = ({ isComplete, isEdited }: CareerAction) => isComplete || isEdited;
const today = () => new Date().toISOString().slice(0, 10);
const alreadyGenerating = () =>
  new ApiError("CONFLICT", "Your action plan is already being made. Check again in a minute.");

export async function getCareerPlan(projectId: string): Promise<CareerPlanState> {
  const [{ career, careerGeneratingSince }, saved, isAllowed] = await Promise.all([
    loadPlans(projectId),
    getSavedReview(projectId),
    hasConsent(projectId, "ai_career", CAREER_CONSENT_VERSION),
  ]);
  return {
    plan: career,
    isGenerating: isRunning(careerGeneratingSince),
    hasReview: Boolean(saved?.review),
    hasConsent: isAllowed,
  };
}

function findAction(plan: CareerPlan | null, actionId: string): CareerAction {
  const action = plan?.actions.find(({ id }) => id === actionId);
  if (!action) throw new ApiError("NOT_FOUND", "That action is no longer in your plan");
  return action;
}

function assertReplaceable(action: CareerAction): void {
  if (isKept(action)) {
    throw new ApiError(
      "CONFLICT",
      action.isComplete
        ? "This action is complete, so it won’t be replaced"
        : "You changed this action yourself, so it won’t be replaced",
    );
  }
}

interface GenerateOptions {
  actionId?: string;
  consentVersion?: string;
}

/** Fills the plan, or replaces one action. Nothing changes unless new actions pass every check. */
export async function generateCareerPlan(
  projectId: string,
  { actionId, consentVersion }: GenerateOptions,
): Promise<CareerPlanResult> {
  assertGeminiConfigured();
  const [{ career }, saved] = await Promise.all([loadPlans(projectId), getSavedReview(projectId)]);
  if (!saved?.review) throw new ApiError("CONFLICT", "Make your career review first");
  const replaced = actionId ? findAction(career, actionId) : null;
  if (replaced) assertReplaceable(replaced);
  await requireConsent(projectId, "ai_career", CAREER_CONSENT_VERSION, Boolean(consentVersion));

  const existing = career?.actions ?? [];
  const kept = existing.filter(isKept);
  const counts = replaced
    ? { [replaced.priority]: 1 }
    : Object.fromEntries(
        PLAN_HORIZONS.map((horizon) => [
          horizon,
          Math.max(0, ACTIONS_PER_LEVEL - kept.filter(({ priority }) => priority === horizon).length),
        ]).filter(([, count]) => count),
      );
  if (!Object.keys(counts).length) {
    throw new ApiError("CONFLICT", "Every action is complete or changed by you, so there is nothing to replace");
  }

  const startedAt = new Date().toISOString();
  await updatePlans(projectId, ({ careerGeneratingSince }) => {
    if (isRunning(careerGeneratingSince)) throw alreadyGenerating();
    return { careerGeneratingSince: startedAt };
  });
  /** Decides what to keep from the state at saving time, not from when the run began. */
  const finish = (added?: CareerAction[]) =>
    updatePlans(projectId, ({ career: current, careerGeneratingSince }) => {
      if (careerGeneratingSince !== startedAt) {
        throw new ApiError("CONFLICT", "Your plan changed while this was being made. Try again.");
      }
      if (!added) return { careerGeneratingSince: null };
      const latest = current?.actions ?? [];
      if (replaced) assertReplaceable(findAction(current, replaced.id));
      const hasNew = (horizon: PlanHorizon) => added.some(({ priority }) => priority === horizon);
      const remaining = latest.filter((action) =>
        // A level that got no new actions keeps its old ones rather than going empty.
        replaced ? action.id !== replaced.id : isKept(action) || !hasNew(action.priority),
      );
      return {
        careerGeneratingSince: null,
        career: {
          startDate: current?.startDate ?? today(),
          updatedAt: new Date().toISOString(),
          actions: sortActions([...remaining, ...added]),
        },
      };
    });

  try {
    const result = await generateCareerActions({
      insights: getConfirmedInsights(saved.review),
      counts,
      avoid: (replaced ? existing : kept).map(({ title }) => title),
      startDate: today(),
    });
    if (result.status === "insufficient") {
      await finish();
      return result;
    }
    const { career: plan } = await finish(result.data);
    return { status: "complete", plan: plan! };
  } catch (error) {
    // If this also fails, the run simply becomes stale and can be retried after two minutes.
    await finish().catch(() => undefined);
    throw error;
  }
}

function editAction(
  action: CareerAction,
  { title, expectedOutcome, completionCriteria, priority, targetDate }: Extract<UpdateCareerPlanInput, { operation: "edit" }>,
): CareerAction {
  if (targetDate && (targetDate < addDays(today(), -MAX_DAYS_AHEAD) || targetDate > addDays(today(), MAX_DAYS_AHEAD))) {
    throw new ApiError("VALIDATION_ERROR", "Choose a target date within a year of today");
  }
  const edited = {
    ...action,
    title: title ?? action.title,
    expectedOutcome: expectedOutcome ?? action.expectedOutcome,
    completionCriteria: completionCriteria ?? action.completionCriteria,
    priority: priority ?? action.priority,
    // A new priority level brings its own deadline, unless a date was chosen with it.
    targetDate:
      targetDate ??
      (priority && priority !== action.priority ? addDays(today(), HORIZON_DAYS[priority][1]) : action.targetDate),
  };
  const isChanged = JSON.stringify(edited) !== JSON.stringify(action);
  return { ...edited, isEdited: action.isEdited || isChanged };
}

export async function updateCareerPlan(input: UpdateCareerPlanInput): Promise<CareerPlan> {
  const { career } = await updatePlans(input.projectId, (state) => {
    if (isRunning(state.careerGeneratingSince)) throw alreadyGenerating();
    findAction(state.career, input.actionId);
    const actions = state.career!.actions.flatMap((action) => {
      if (action.id !== input.actionId) return action;
      if (input.operation === "remove") return [];
      if (input.operation === "complete") return { ...action, isComplete: input.isComplete };
      return editAction(action, input);
    });
    return { career: { ...state.career!, updatedAt: new Date().toISOString(), actions: sortActions(actions) } };
  });
  return career!;
}
