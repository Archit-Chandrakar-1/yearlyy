// Checks that requests read only what they need, and that stuck requests end.
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as runAnalysis } from "@/app/api/analysis/route";
import { GET as getProject } from "@/app/api/projects/[projectId]/route";
import { prepareAnalysisContext, prepareChatContext } from "@/lib/ai/context-source";
import { apiRequest, toErrorDetails } from "@/lib/api-client";
import { CONSENT_VERSION, UPLOAD_KINDS } from "@/lib/constants";
import { summariseCoverage } from "@/lib/coverage";
import { createFakeSupabase, OTHER_USER_ID, USER_EMAIL, USER_ID } from "./helpers/fake-supabase";

const db = vi.hoisted(() => ({ client: null as unknown }));
const generateContent = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase/env", () => ({ getSupabaseEnv: () => ({}) }));
vi.mock("@/lib/supabase/server", () => ({ createServerSupabaseClient: () => db.client }));
vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    models = { generateContent };
  },
}));

const MINE = "11111111-1111-4111-8111-111111111111";
const THEIRS = "22222222-2222-4222-8222-222222222222";
let tables: Record<string, Array<Record<string, unknown>>>;
/** Every table read, and every row that came back from normalized_records. */
let reads: string[];
let loaded: unknown[];

const makeOwner = () => ({ userId: USER_ID, email: USER_EMAIL });

beforeEach(() => {
  vi.stubEnv("GEMINI_API_KEY", "test");
  vi.stubEnv("GEMINI_MODEL", "test-model");
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  generateContent.mockReset();
  const record = (id: string, source: string, title: string, month: number, projectId = MINE) => ({
    id, project_id: projectId, data_source_id: source, source_row: 1, title, description: null, category: null,
    occurred_on: `2026-${String(month).padStart(2, "0")}-10`, amount: null, currency: null,
  });
  tables = {
    projects: [
      { id: MINE, user_id: USER_ID, year: 2026, focus: "both", goals: null, status: "draft", updated_at: "2026-01-01" },
      { id: THEIRS, user_id: OTHER_USER_ID, year: 2026, focus: "both", goals: null, status: "draft", updated_at: "2026-01-01" },
    ],
    shared_reviews: [{ project_id: MINE, share_id: "s" }],
    data_sources: [
      { id: "calendar", project_id: MINE, kind: "calendar" },
      { id: "career", project_id: MINE, kind: "career" },
    ],
    normalized_records: [
      ...Array.from({ length: 12 }, (_, index) => record(`m${index}`, "calendar", "Team meeting", index + 1)),
      record("run", "calendar", "Morning Running club", 5),
      record("career-row", "career", "Career observation", 5),
    ],
  };
  reads = [];
  loaded = [];
  const fake = createFakeSupabase(tables);
  db.client = {
    ...fake,
    from(table: string) {
      reads.push(table);
      const query = fake.from(table);
      if (table === "normalized_records") {
        const { then } = query;
        query.then = (resolve) =>
          then((reply) => {
            loaded.push(...(reply.data ?? []));
            return resolve(reply);
          });
      }
      return query;
    },
  };
});
afterEach(() => vi.unstubAllGlobals());

const count = (table: string) => reads.filter((name) => name === table).length;

describe("database reads", () => {
  it("checks ownership once per request, and again for another request or project", async () => {
    const { assertProjectOwner } = await import("@/lib/ownership");
    const owner = makeOwner();
    await assertProjectOwner(owner, MINE);
    await assertProjectOwner(owner, MINE);
    expect(count("projects")).toBe(1);
    await expect(assertProjectOwner(owner, THEIRS)).rejects.toThrow("Project not found");
    await expect(assertProjectOwner(owner, THEIRS)).rejects.toThrow("Project not found");
    await assertProjectOwner(makeOwner(), MINE);
    expect(count("projects")).toBe(4);
  });

  it("never loads career records for the year analysis", async () => {
    const result = await prepareAnalysisContext(makeOwner(), MINE, {
      dateRange: { from: "2026-01-01", to: "2026-12-31" },
      kinds: UPLOAD_KINDS,
    });
    expect(result.status).toBe("ready");
    expect(loaded).toHaveLength(13);
  });

  it("loads only matching records for a question about a topic", async () => {
    const result = await prepareChatContext(makeOwner(), MINE, "Did I keep up my running?", 2026);
    expect(result).toMatchObject({ status: "ready", context: { relevantCount: 1 } });
    expect(loaded).toMatchObject([{ id: "run" }]);
  });

  it("loads nothing for a question with no usable words", async () => {
    expect((await prepareChatContext(makeOwner(), MINE, "So what is it?", 2026)).status).toBe("insufficient");
    expect(count("normalized_records")).toBe(0);
  });

  it("answers a repeated analysis from the stored result without loading entries or calling the AI", async () => {
    tables.projects[0].status = "complete";
    tables.insights = [{ id: "i1", project_id: MINE }];
    const response = await runAnalysis(
      new NextRequest("http://localhost/api/analysis", {
        method: "POST",
        body: JSON.stringify({ projectId: MINE, consentVersion: CONSENT_VERSION }),
      }),
      {},
    );
    expect(await response.json()).toEqual({ status: "complete", insightCount: 1 });
    expect(generateContent).not.toHaveBeenCalled();
    expect(count("normalized_records") + count("insight_evidence")).toBe(0);
  });
});

describe("coverage", () => {
  const load = async () =>
    (await getProject(new NextRequest("http://localhost/api/projects/x"), { params: Promise.resolve({ projectId: MINE }) })).json();

  it("comes with the project, and the project still loads without it", async () => {
    expect((await load()).coverage).toMatchObject({ undated: 0, entriesByMonth: { "2026-01": 1 } });
    (db.client as { rpc: unknown }).rpc = async () => ({ data: null, error: { code: "PGRST202", message: "missing" } });
    expect(await load()).toMatchObject({ project: { id: MINE }, coverage: null });
  });

  it("says how far short the data falls, and counts undated entries only as entries", () => {
    expect(summariseCoverage({ entriesByMonth: { "2026-01": 4, "2026-03": 2 }, undated: 1 }, 2026)).toMatchObject({
      entries: 7, monthsCovered: 2, missingEntries: 3, missingMonths: 1, isEnough: false,
    });
    expect(summariseCoverage({ entriesByMonth: { "2026-01": 8, "2026-03": 1, "2026-12": 1 }, undated: 0 }, 2026)).toMatchObject({
      entries: 10, monthsCovered: 3, isEnough: true,
    });
  });
});

describe("browser requests", () => {
  it("have a time limit, and explain a timeout", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new DOMException("timed out", "TimeoutError"));
    vi.stubGlobal("fetch", fetchMock);
    const error = await apiRequest("/api/analysis", { method: "POST", body: {} }).catch((failure: unknown) => failure);
    expect(fetchMock.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
    expect(toErrorDetails(error).message).toContain("taking longer");
  });
});
