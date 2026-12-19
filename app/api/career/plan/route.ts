// Responsibility: return, generate and change a project's career action plan.
import { NextResponse } from "next/server";
import { parseInput, readJson, withApiErrors } from "@/lib/api-response";
import { generateCareerPlan, getCareerPlan, updateCareerPlan } from "@/lib/career-plan";
import { assertProjectOwner, requireOwner } from "@/lib/ownership";
import { careerPlanProjectSchema, createCareerPlanSchema, updateCareerPlanSchema } from "@/lib/validators/project";

export const maxDuration = 60;

// Success: 200 CareerPlanState
export const GET = withApiErrors(async (request) => {
  const owner = await requireOwner();
  const { projectId } = parseInput(careerPlanProjectSchema, Object.fromEntries(request.nextUrl.searchParams));
  await assertProjectOwner(owner, projectId);
  return NextResponse.json(await getCareerPlan(projectId));
});

// Success: 200 CareerPlanResult
export const POST = withApiErrors(async (request) => {
  const owner = await requireOwner();
  const { projectId, ...options } = parseInput(createCareerPlanSchema, await readJson(request));
  await assertProjectOwner(owner, projectId);
  return NextResponse.json(await generateCareerPlan(projectId, options));
});

// Edits, completes or removes one action. Success: 200 { plan: CareerPlan }
export const PATCH = withApiErrors(async (request) => {
  const owner = await requireOwner();
  const input = parseInput(updateCareerPlanSchema, await readJson(request));
  await assertProjectOwner(owner, input.projectId);
  return NextResponse.json({ plan: await updateCareerPlan(input) });
});
