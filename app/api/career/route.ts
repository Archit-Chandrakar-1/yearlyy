// Responsibility: return a project's career review, or make one from its career dataset.
import { NextResponse } from "next/server";
import { parseInput, readJson, withApiErrors } from "@/lib/api-response";
import { getCareerState, runCareerReview } from "@/lib/career";
import { assertProjectOwner, requireOwner } from "@/lib/ownership";
import { careerProjectSchema, runCareerReviewSchema } from "@/lib/validators/project";

export const maxDuration = 60;

// Success: 200 CareerState
export const GET = withApiErrors(async (request) => {
  const owner = await requireOwner();
  const { projectId } = parseInput(careerProjectSchema, Object.fromEntries(request.nextUrl.searchParams));
  await assertProjectOwner(owner, projectId);
  return NextResponse.json(await getCareerState(projectId));
});

// Success: 200 CareerResult
export const POST = withApiErrors(async (request) => {
  const owner = await requireOwner();
  const { projectId, ...options } = parseInput(runCareerReviewSchema, await readJson(request));
  await assertProjectOwner(owner, projectId);
  return NextResponse.json(await runCareerReview(projectId, options));
});
