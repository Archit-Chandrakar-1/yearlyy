// Responsibility: return one private project and its data sources to its owner.
import { notImplemented, parseInput, withApiErrors } from "@/lib/api-response";
import { requireOwner } from "@/lib/ownership";
import { projectParamsSchema } from "@/lib/validators/project";

type Context = { params: Promise<{ projectId: string }> };

// Success: 200 { project: Project, dataSources: DataSource[] }
export const GET = withApiErrors(async (request, { params }: Context) => {
  requireOwner(request);
  parseInput(projectParamsSchema, await params);
  // Next: assertProjectOwner(), then load the project and its data sources.
  throw notImplemented("Project retrieval", 200);
});
