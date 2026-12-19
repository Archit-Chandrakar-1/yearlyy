import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getAnalysis } from "@/app/api/analysis/[projectId]/route";
import { POST as runAnalysis } from "@/app/api/analysis/route";
import {
  DELETE as deleteActionPlan,
  GET as getActionPlan,
  PATCH as updateActionPlan,
  POST as createActionPlan,
} from "@/app/api/action-plan/route";
import { GET as getChat } from "@/app/api/chat/[projectId]/route";
import { POST as chat } from "@/app/api/chat/route";
import { DELETE as deleteProject, GET as getProject } from "@/app/api/projects/[projectId]/route";
import { PATCH as updateShare } from "@/app/api/share/[shareId]/route";
import { POST as preview } from "@/app/api/uploads/preview/route";
import { POST as upload } from "@/app/api/uploads/route";
import { prepareAnalysisContext, prepareChatContext } from "@/lib/ai/context-source";
import { CONSENT_VERSION, OWNER_TOKEN_HEADER } from "@/lib/constants";
import { createOwnerToken, requireOwner } from "@/lib/ownership";
import { createFakeSupabase } from "./helpers/fake-supabase";

const db = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminSupabaseClient: () => db.client }));

const MINE = "11111111-1111-4111-8111-111111111111";
const THEIRS = "22222222-2222-4222-8222-222222222222";
const FILTER = { dateRange: { from: "2025-01-01", to: "2025-12-31" } };
const mine = createOwnerToken();
const theirs = createOwnerToken();

const recordsFor = (projectId: string, title: string) =>
  Array.from({ length: 12 }, (_, index) => ({
    id: `${title}-${index}`,
    project_id: projectId,
    data_source_id: `source-${title}`,
    source_row: index + 1,
    occurred_on: `2025-${String(index + 1).padStart(2, "0")}-01`,
    title,
    description: null,
    category: null,
    amount: null,
    currency: null,
    metadata: { secret: "never sent" },
  }));

beforeEach(() => {
  vi.spyOn(console, "info").mockImplementation(() => {});
  db.client = createFakeSupabase({
    projects: [
      { id: MINE, owner_token_hash: mine.tokenHash },
      { id: THEIRS, owner_token_hash: theirs.tokenHash },
    ],
    data_sources: [
      { id: "source-mine", project_id: MINE, kind: "journal" },
      { id: "source-theirs", project_id: THEIRS, kind: "journal" },
    ],
    normalized_records: [...recordsFor(MINE, "mine"), ...recordsFor(THEIRS, "theirs")],
  });
});

const ownerOf = (token: string) =>
  requireOwner(new Request("http://localhost", { headers: { [OWNER_TOKEN_HEADER]: token } }));

describe("AI data access", () => {
  it("loads only the owner's project records", async () => {
    const owner = ownerOf(mine.token);
    for (const result of [
      await prepareAnalysisContext(owner, MINE, FILTER),
      await prepareChatContext(owner, MINE, "What did I write in my journal?", 2025),
    ]) {
      if (result.status !== "ready") throw new Error(result.message);
      expect(result.context.items).toHaveLength(12);
      expect(result.context.items.every((item) => item.fields.title === "mine")).toBe(true);
      expect(JSON.stringify(result.context.items)).not.toContain("never sent");
    }
  });

  it("refuses another project before reading any records", async () => {
    await expect(prepareAnalysisContext(ownerOf(mine.token), THEIRS, FILTER)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(prepareChatContext(ownerOf(mine.token), THEIRS, "journal", 2025)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });
});

describe("private API routes", () => {
  const projectContext = { params: Promise.resolve({ projectId: THEIRS }) };
  const json = (body: object) => ({ method: "POST", body: JSON.stringify(body) });
  const form = () => {
    const body = new FormData();
    body.set("projectId", THEIRS);
    body.set("kind", "journal");
    body.set("file", new File(["a,b"], "a.csv"));
    body.set("excludedColumns", "[]");
    return { method: "POST", body };
  };
  const routes: Array<[string, () => RequestInit, (request: NextRequest) => Promise<Response>]> = [
    ["GET project", () => ({}), (request) => getProject(request, projectContext)],
    ["DELETE project", () => ({}), (request) => deleteProject(request, projectContext)],
    ["GET analysis", () => ({}), (request) => getAnalysis(request, projectContext)],
    ["POST analysis", () => json({ projectId: THEIRS, consentVersion: CONSENT_VERSION }), (request) => runAnalysis(request, {})],
    ["POST chat", () => json({ projectId: THEIRS, question: "What happened?" }), (request) => chat(request, {})],
    ["GET chat", () => ({}), (request) => getChat(request, projectContext)],
    ["DELETE action plan", () => json({ projectId: THEIRS }), (request) => deleteActionPlan(request, {})],
    [
      "PATCH action plan",
      () => json({ projectId: THEIRS, actionId: MINE, operation: "remove" }),
      (request) => updateActionPlan(request, {}),
    ],
    ["GET action plan", () => ({}), (request) => getActionPlan(request, {})],
    ["POST action plan", () => json({ projectId: THEIRS }), (request) => createActionPlan(request, {})],
    ["POST upload", form, (request) => upload(request, {})],
    ["POST preview", form, (request) => preview(request, {})],
    [
      "PATCH share",
      () => json({ projectId: THEIRS, isPublished: true }),
      (request) => updateShare(request, { params: Promise.resolve({ shareId: MINE }) }),
    ],
  ];

  it.each(routes)("%s needs a token, and the right one", async (_name, init, call) => {
    const send = (headers: Record<string, string>) =>
      call(new NextRequest(`http://localhost/api?projectId=${THEIRS}`, { ...init(), headers } as ConstructorParameters<typeof NextRequest>[1]));
    expect((await send({})).status).toBe(401);
    expect((await send({ [OWNER_TOKEN_HEADER]: mine.token })).status).toBe(404);
  });
});
