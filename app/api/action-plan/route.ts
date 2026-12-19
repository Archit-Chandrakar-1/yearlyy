// Responsibility: generate and store a next-year action plan from a project's insights.
import { notImplemented, parseInput, readJson, withApiErrors } from "@/lib/api-response";
import { requireOwner } from "@/lib/ownership";
import { actionPlanRequestSchema } from "@/lib/validators/project";

export const maxDuration = 60;

// Success: 201 { actionPlan: ActionPlan }
export const POST = withApiErrors(async (request) => {
  requireOwner(request);
  parseInput(actionPlanRequestSchema, await readJson(request));
  // Next: assertProjectOwner(), load insights, call Gemini, check insightIds, store the plan.
  throw notImplemented("Action plan", 201);
});
