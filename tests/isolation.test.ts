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
import { POST as previewCareerDataset } from "@/app/api/career/dataset/preview/route";
import { POST as saveCareerDataset } from "@/app/api/career/dataset/route";
import {
  GET as getCareerPlan,
  PATCH as updateCareerPlan,
  POST as createCareerPlan,
} from "@/app/api/career/plan/route";
import { GET as getCareer, POST as runCareer } from "@/app/api/career/route";
import { GET as getChat } from "@/app/api/chat/[projectId]/route";
import { POST as chat } from "@/app/api/chat/route";
import { DELETE as deleteProject, GET as getProject } from "@/app/api/projects/[projectId]/route";
import { POST as createProject } from "@/app/api/projects/route";
import { PATCH as updateShare } from "@/app/api/share/[shareId]/route";
import { POST as preview } from "@/app/api/uploads/preview/route";
import { POST as upload } from "@/app/api/uploads/route";
import { prepareAnalysisContext, prepareChatContext } from "@/lib/ai/context-source";
import { CONSENT_VERSION } from "@/lib/constants";
import { requireOwner } from "@/lib/ownership";
import { listProjects } from "@/lib/projects";
import { createFakeSupabase, OTHER_USER_ID, USER_ID } from "./helpers/fake-supabase";

const db = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("@/lib/supabase/env", () => ({ getSupabaseEnv: () => ({}) }));
vi.mock("@/lib/supabase/server", () => ({ createServerSupabaseClient: () => db.client }));

const MINE = "11111111-1111-4111-8111-111111111111";
const THEIRS = "22222222-2222-4222-8222-222222222222";
const FILTER = { dateRange: { from: "2025-01-01", to: "2025-12-31" } };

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

let tables: Parameters<typeof createFakeSupabase>[0];

beforeEach(() => {
  vi.spyOn(console, "info").mockImplementation(() => {});
  tables = {
    projects: [
      { id: MINE, user_id: USER_ID },
      { id: THEIRS, user_id: OTHER_USER_ID },
    ],
    data_sources: [
      { id: "source-mine", project_id: MINE, kind: "journal" },
      { id: "source-theirs", project_id: THEIRS, kind: "journal" },
    ],
    normalized_records: [...recordsFor(MINE, "mine"), ...recordsFor(THEIRS, "theirs")],
  };
  db.client = createFakeSupabase(tables);
});

describe("AI data access", () => {
  it("loads only the owner's project records", async () => {
    const owner = await requireOwner();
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
    await expect(prepareAnalysisContext(await requireOwner(), THEIRS, FILTER)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(prepareChatContext(await requireOwner(), THEIRS, "journal", 2025)).rejects.toMatchObject({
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
    ["GET career plan", () => ({}), (request) => getCareerPlan(request, {})],
    ["POST career plan", () => json({ projectId: THEIRS }), (request) => createCareerPlan(request, {})],
    [
      "PATCH career plan",
      () => json({ projectId: THEIRS, actionId: MINE, operation: "remove" }),
      (request) => updateCareerPlan(request, {}),
    ],
    ["GET career", () => ({}), (request) => getCareer(request, {})],
    ["POST career", () => json({ projectId: THEIRS }), (request) => runCareer(request, {})],
    ["POST career dataset", form, (request) => saveCareerDataset(request, {})],
    ["POST career dataset preview", form, (request) => previewCareerDataset(request, {})],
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

  it.each(routes)("%s needs a logged-in user, and the right one", async (_name, init, call) => {
    const send = () =>
      call(new NextRequest(`http://localhost/api?projectId=${THEIRS}`, init() as ConstructorParameters<typeof NextRequest>[1]));
    expect((await send()).status).toBe(404);
    db.client = createFakeSupabase(tables, null);
    expect((await send()).status).toBe(401);
  });

  it("creates projects for the logged-in user only, and lists only theirs", async () => {
    const create = () =>
      createProject(
        new NextRequest("http://localhost/api/projects", {
          method: "POST",
          body: JSON.stringify({ title: "My 2025", year: 2025, focus: "both", user_id: OTHER_USER_ID }),
        }),
        {},
      );
    const { project } = await (await create()).json();
    expect(tables.projects.find(({ id }) => id === project.id)).toMatchObject({ user_id: USER_ID });
    const listed = await listProjects(await requireOwner());
    expect(listed.map(({ id }) => id).sort()).toEqual([MINE, project.id].sort());

    db.client = createFakeSupabase(tables, null);
    expect((await create()).status).toBe(401);
  });
});
