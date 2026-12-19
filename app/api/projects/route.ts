// Responsibility: create a year-review project and issue its anonymous owner token.
import { NextResponse } from "next/server";
import { parseInput, readJson, withApiErrors } from "@/lib/api-response";
import { createProject } from "@/lib/projects";
import { createProjectSchema } from "@/lib/validators/project";

// Success: 201 { project: Project, ownerToken: string }. The token is returned only here.
export const POST = withApiErrors(async (request) => {
  const input = parseInput(createProjectSchema, await readJson(request));
  return NextResponse.json(await createProject(input), { status: 201 });
});
