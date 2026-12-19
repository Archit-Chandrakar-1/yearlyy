// Responsibility: return a project's analysis status and its stored insights.
import { notImplemented, parseInput, withApiErrors } from "@/lib/api-response";
import { assertProjectOwner, requireOwner } from "@/lib/ownership";
import { projectParamsSchema } from "@/lib/validators/project";

type Context = { params: Promise<{ projectId: string }> };

// Success: 200 { status: ProjectStatus, insights: Insight[] }
export const GET = withApiErrors(async (request, { params }: Context) => {
  const owner = requireOwner(request);
  const { projectId } = parseInput(projectParamsSchema, await params);
  await assertProjectOwner(owner, projectId);
  // Next: load the status, insights and evidence.
  throw notImplemented("Analysis retrieval", 200);
});
