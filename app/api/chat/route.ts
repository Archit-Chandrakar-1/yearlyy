// Responsibility: answer a question using only the project's uploaded records.
import { NextResponse } from "next/server";
import { parseInput, readJson, withApiErrors } from "@/lib/api-response";
import { askQuestion } from "@/lib/chat";
import { assertProjectOwner, requireOwner } from "@/lib/ownership";
import { chatRequestSchema } from "@/lib/validators/project";

export const maxDuration = 60;

// Success: 201 { conversationId: string, messages: [question, answer] }
export const POST = withApiErrors(async (request) => {
  const owner = await requireOwner();
  const input = parseInput(chatRequestSchema, await readJson(request));
  await assertProjectOwner(owner, input.projectId);
  return NextResponse.json(await askQuestion(owner, input), { status: 201 });
});
