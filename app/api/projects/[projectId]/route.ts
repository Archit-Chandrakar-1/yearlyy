// Responsibility: return one private project to its owner, or permanently delete it.
import { notImplemented, parseInput, withApiErrors } from "@/lib/api-response";
import { assertProjectOwner, requireOwner } from "@/lib/ownership";
import { deleteProject } from "@/lib/projects";
import { projectParamsSchema } from "@/lib/validators/project";

type Context = { params: Promise<{ projectId: string }> };

// Success: 200 { project: Project, dataSources: DataSource[] }
export const GET = withApiErrors(async (request, { params }: Context) => {
  const owner = requireOwner(request);
  const { projectId } = parseInput(projectParamsSchema, await params);
  await assertProjectOwner(owner, projectId);
  // Next: load the project and its data sources.
  throw notImplemented("Project retrieval", 200);
});

// Success: 204. Deletes the project and everything that belongs to it.
export const DELETE = withApiErrors(async (request, { params }: Context) => {
  const owner = requireOwner(request);
  const { projectId } = parseInput(projectParamsSchema, await params);
  await assertProjectOwner(owner, projectId);
  await deleteProject(projectId);
  return new Response(null, { status: 204 });
});
