// Responsibility: return a project's saved conversations to its owner.
import { NextResponse } from "next/server";
import { parseInput, withApiErrors } from "@/lib/api-response";
import { getChatHistory } from "@/lib/chat";
import { assertProjectOwner, requireOwner } from "@/lib/ownership";
import { chatHistorySchema } from "@/lib/validators/project";

type Context = { params: Promise<{ projectId: string }> };

// Success: 200 ChatHistory
export const GET = withApiErrors(async (request, { params }: Context) => {
  const owner = await requireOwner();
  const { projectId, scope } = parseInput(chatHistorySchema, {
    ...Object.fromEntries(request.nextUrl.searchParams),
    ...(await params),
  });
  await assertProjectOwner(owner, projectId);
  return NextResponse.json(await getChatHistory(projectId, scope));
});
