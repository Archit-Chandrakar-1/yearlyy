// Responsibility: return a project's saved questions and answers to its owner.
import { NextResponse } from "next/server";
import { parseInput, withApiErrors } from "@/lib/api-response";
import { getChatHistory } from "@/lib/chat";
import { assertProjectOwner, requireOwner } from "@/lib/ownership";
import { projectParamsSchema } from "@/lib/validators/project";

type Context = { params: Promise<{ projectId: string }> };

// Success: 200 ChatHistory
export const GET = withApiErrors(async (request, { params }: Context) => {
  const owner = requireOwner(request);
  const { projectId } = parseInput(projectParamsSchema, await params);
  await assertProjectOwner(owner, projectId);
  return NextResponse.json(await getChatHistory(projectId));
});
