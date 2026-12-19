// Responsibility: answer a question using only the project's uploaded records.
import { notImplemented, parseInput, readJson, withApiErrors } from "@/lib/api-response";
import { requireOwner } from "@/lib/ownership";
import { chatRequestSchema } from "@/lib/validators/project";

export const maxDuration = 60;

// Success: 200 { message: ChatMessage }
export const POST = withApiErrors(async (request) => {
  requireOwner(request);
  parseInput(chatRequestSchema, await readJson(request));
  // Next: assertProjectOwner(), load records, call Gemini, validateEvidence(), store messages.
  throw notImplemented("Chat", 200);
});
