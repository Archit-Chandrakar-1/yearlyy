// Responsibility: run the Gemini analysis for a project and store evidence-backed insights.
import { notImplemented, parseInput, readJson, withApiErrors } from "@/lib/api-response";
import { requireOwner } from "@/lib/ownership";
import { runAnalysisSchema } from "@/lib/validators/project";

// The analysis runs inside this request because the MVP has no background workers.
export const maxDuration = 60;

// Success: 200 { insights: Insight[] }
export const POST = withApiErrors(async (request) => {
  requireOwner(request);
  parseInput(runAnalysisSchema, await readJson(request));
  // Next: assertProjectOwner(), load records, call Gemini, validateEvidence(), store insights.
  throw notImplemented("Analysis", 200);
});
