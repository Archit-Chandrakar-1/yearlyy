// Responsibility: generate and store a next-year action plan from a project's insights.
import { notImplemented, parseInput, readJson, withApiErrors } from "@/lib/api-response";
import { assertProjectOwner, requireOwner } from "@/lib/ownership";
import { actionPlanRequestSchema } from "@/lib/validators/project";

export const maxDuration = 60;

// Success: 201 { actionPlan: ActionPlan }
export const POST = withApiErrors(async (request) => {
  const owner = requireOwner(request);
  const { projectId } = parseInput(actionPlanRequestSchema, await readJson(request));
  await assertProjectOwner(owner, projectId);
  // Next: load insights, buildActionPlanContext(), generateActionPlan(), store the plan.
  throw notImplemented("Action plan", 201);
});
