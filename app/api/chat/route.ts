// Responsibility: answer a question using only the project's uploaded records.
import { notImplemented, parseInput, readJson, withApiErrors } from "@/lib/api-response";
import { assertProjectOwner, requireOwner } from "@/lib/ownership";
import { chatRequestSchema } from "@/lib/validators/project";

export const maxDuration = 60;

// Success: 200 { message: ChatMessage }
export const POST = withApiErrors(async (request) => {
  const owner = requireOwner(request);
  const { projectId } = parseInput(chatRequestSchema, await readJson(request));
  await assertProjectOwner(owner, projectId);
  // Next: prepareChatContext(), answerQuestion(), store both messages.
  throw notImplemented("Chat", 200);
});
