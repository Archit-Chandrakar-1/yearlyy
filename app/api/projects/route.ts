// Responsibility: create a year-review project that belongs to the logged-in user.
import { NextResponse } from "next/server";
import { parseInput, readJson, withApiErrors } from "@/lib/api-response";
import { requireOwner } from "@/lib/ownership";
import { createProject } from "@/lib/projects";
import { createProjectSchema } from "@/lib/validators/project";

// Success: 201 { project: Project }
export const POST = withApiErrors(async (request) => {
  const owner = await requireOwner();
  const input = parseInput(createProjectSchema, await readJson(request));
  return NextResponse.json({ project: await createProject(owner, input) }, { status: 201 });
});
