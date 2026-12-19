// Responsibility: generate, return, change and delete a project's next-year action plan.
import { NextResponse } from "next/server";
import { createActionPlan, deleteActionPlan, getActionPlan, updateActionPlan } from "@/lib/action-plan";
import { parseInput, readJson, withApiErrors } from "@/lib/api-response";
import { assertProjectOwner, requireOwner } from "@/lib/ownership";
import { actionPlanProjectSchema, createActionPlanSchema, updateActionPlanSchema } from "@/lib/validators/project";

export const maxDuration = 60;

// Success: 200 ActionPlanState
export const GET = withApiErrors(async (request) => {
  const owner = requireOwner(request);
  const { projectId } = parseInput(actionPlanProjectSchema, Object.fromEntries(request.nextUrl.searchParams));
  await assertProjectOwner(owner, projectId);
  return NextResponse.json(await getActionPlan(projectId));
});

// Success: 200 CreatePlanResult
export const POST = withApiErrors(async (request) => {
  const owner = requireOwner(request);
  const { projectId, replaceExisting } = parseInput(createActionPlanSchema, await readJson(request));
  await assertProjectOwner(owner, projectId);
  return NextResponse.json(await createActionPlan(owner, projectId, replaceExisting));
});

// Success: 200 ActionPlanState
export const PATCH = withApiErrors(async (request) => {
  const owner = requireOwner(request);
  const input = parseInput(updateActionPlanSchema, await readJson(request));
  await assertProjectOwner(owner, input.projectId);
  return NextResponse.json(await updateActionPlan(input));
});

// Deletes the whole plan. To remove one action, use PATCH. Success: 200 { plan: null }
export const DELETE = withApiErrors(async (request) => {
  const owner = requireOwner(request);
  const { projectId } = parseInput(actionPlanProjectSchema, await readJson(request));
  await assertProjectOwner(owner, projectId);
  await deleteActionPlan(projectId);
  return NextResponse.json({ plan: null });
});
