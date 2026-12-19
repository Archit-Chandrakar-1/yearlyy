// Responsibility: return one private project to its owner, or permanently delete it.
import { NextResponse } from "next/server";
import { parseInput, withApiErrors } from "@/lib/api-response";
import { assertProjectOwner, requireOwner } from "@/lib/ownership";
import { deleteProject, getProject } from "@/lib/projects";
import { projectParamsSchema } from "@/lib/validators/project";

type Context = { params: Promise<{ projectId: string }> };

// Success: 200 { project: Project, dataSources: DataSource[], coverage: Coverage | null }
export const GET = withApiErrors(async (request, { params }: Context) => {
  const owner = await requireOwner();
  const { projectId } = parseInput(projectParamsSchema, await params);
  await assertProjectOwner(owner, projectId);
  return NextResponse.json(await getProject(projectId));
});

// Success: 204. Deletes the project and everything that belongs to it.
export const DELETE = withApiErrors(async (request, { params }: Context) => {
  const owner = await requireOwner();
  const { projectId } = parseInput(projectParamsSchema, await params);
  await assertProjectOwner(owner, projectId);
  await deleteProject(projectId);
  return new Response(null, { status: 204 });
});
