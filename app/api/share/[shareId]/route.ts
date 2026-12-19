// Responsibility: serve a published review to anyone, and let its owner publish or unpublish it.
import { notImplemented, parseInput, readJson, withApiErrors } from "@/lib/api-response";
import { assertProjectOwner, requireOwner } from "@/lib/ownership";
import { shareParamsSchema, updateShareSchema } from "@/lib/validators/project";

type Context = { params: Promise<{ shareId: string }> };

export const maxDuration = 60;

// Meant to be public, but the middleware requires a login on every API route. Allow this one there
// once it is built. Success: 200 { review: SharedReview }. Unpublished reviews must return 404.
export const GET = withApiErrors(async (_request, { params }: Context) => {
  parseInput(shareParamsSchema, await params);
  throw notImplemented("Shared review", 200);
});

// Owner only. Success: 200 { shareId: string, isPublished: boolean }
export const PATCH = withApiErrors(async (request, { params }: Context) => {
  const owner = await requireOwner();
  parseInput(shareParamsSchema, await params);
  const { projectId } = parseInput(updateShareSchema, await readJson(request));
  await assertProjectOwner(owner, projectId);
  // Next: check shareId belongs to projectId, generate the story on
  // first publish, then update is_published.
  throw notImplemented("Review publishing", 200);
});
