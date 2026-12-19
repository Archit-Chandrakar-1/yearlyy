// Responsibility: create a year-review project and issue its anonymous owner token.
import { notImplemented, parseInput, readJson, withApiErrors } from "@/lib/api-response";
import { createProjectSchema } from "@/lib/validators/project";

// Success: 201 { project: Project, ownerToken: string }. The token is returned only here.
export const POST = withApiErrors(async (request) => {
  parseInput(createProjectSchema, await readJson(request));
  // Next: createOwnerToken(), insert the project with tokenHash and its unpublished review row.
  throw notImplemented("Project creation", 201);
});
