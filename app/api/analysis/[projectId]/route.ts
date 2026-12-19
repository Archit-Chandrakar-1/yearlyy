// Responsibility: return a project's analysis status and its stored insights.
import { NextResponse } from "next/server";
import { getAnalysis } from "@/lib/analysis";
import { parseInput, withApiErrors } from "@/lib/api-response";
import { assertProjectOwner, requireOwner } from "@/lib/ownership";
import { projectParamsSchema } from "@/lib/validators/project";

type Context = { params: Promise<{ projectId: string }> };

// Success: 200 AnalysisState
export const GET = withApiErrors(async (request, { params }: Context) => {
  const owner = requireOwner(request);
  const { projectId } = parseInput(projectParamsSchema, await params);
  await assertProjectOwner(owner, projectId);
  return NextResponse.json(await getAnalysis(projectId));
});
