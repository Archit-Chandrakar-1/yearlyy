// Responsibility: run the Gemini analysis for a project and store evidence-backed insights.
import { NextResponse } from "next/server";
import { runAnalysis } from "@/lib/analysis";
import { parseInput, readJson, withApiErrors } from "@/lib/api-response";
import { assertProjectOwner, requireOwner } from "@/lib/ownership";
import { runAnalysisSchema } from "@/lib/validators/project";

// The analysis runs inside this request because the MVP has no background workers.
export const maxDuration = 60;

// Success: 200 AnalysisResult
export const POST = withApiErrors(async (request) => {
  const owner = requireOwner(request);
  const { projectId } = parseInput(runAnalysisSchema, await readJson(request));
  await assertProjectOwner(owner, projectId);
  return NextResponse.json(await runAnalysis(owner, projectId));
});
