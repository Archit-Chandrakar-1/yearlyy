// Responsibility: return a project's analysis status and its stored insights.
import { notImplemented, parseInput, withApiErrors } from "@/lib/api-response";
import { requireOwner } from "@/lib/ownership";
import { projectParamsSchema } from "@/lib/validators/project";

type Context = { params: Promise<{ projectId: string }> };

// Success: 200 { status: ProjectStatus, insights: Insight[] }
export const GET = withApiErrors(async (request, { params }: Context) => {
  requireOwner(request);
  parseInput(projectParamsSchema, await params);
  // Next: assertProjectOwner(), then load the status, insights and evidence.
  throw notImplemented("Analysis retrieval", 200);
});
