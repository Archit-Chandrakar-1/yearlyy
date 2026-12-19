import { readFileSync } from "node:fs";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getAnalysis } from "@/app/api/analysis/[projectId]/route";
import { POST as runAnalysis } from "@/app/api/analysis/route";
import { POST as preview } from "@/app/api/uploads/preview/route";
import { POST as upload } from "@/app/api/uploads/route";
import { CONSENT_VERSION, OWNER_TOKEN_HEADER } from "@/lib/constants";
import { createOwnerToken } from "@/lib/ownership";
import { createFakeSupabase } from "./helpers/fake-supabase";
import { makeAnalysisItem, makeAnalysisReply } from "./helpers/records";

const db = vi.hoisted(() => ({ client: null as unknown }));
const generateContent = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase/admin", () => ({ createAdminSupabaseClient: () => db.client }));
vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    models = { generateContent };
  },
}));

const MINE = "11111111-1111-4111-8111-111111111111";
const THEIRS = "22222222-2222-4222-8222-222222222222";
const { token, tokenHash } = createOwnerToken();
const headers = { [OWNER_TOKEN_HEADER]: token };
let tables: Record<string, Array<Record<string, unknown>>>;

beforeEach(() => {
  vi.stubEnv("GEMINI_API_KEY", "test-secret");
  vi.stubEnv("GEMINI_MODEL", "test-model");
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "info").mockImplementation(() => {});
  generateContent.mockReset();
  tables = {
    projects: [
      { id: MINE, owner_token_hash: tokenHash, year: 2026, status: "draft", updated_at: "2026-01-01" },
      { id: THEIRS, owner_token_hash: "0".repeat(64), year: 2026, status: "draft", updated_at: "2026-01-01" },
    ],
    data_sources: [{ id: "their-source", project_id: THEIRS, kind: "journal", file_name: "theirs.txt" }],
    normalized_records: [
      { id: "their-record", project_id: THEIRS, data_source_id: "their-source", title: "Their secret", occurred_on: "2026-02-02" },
    ],
  };
  db.client = createFakeSupabase(tables);
});

const demoFile = (name: string) => new File([readFileSync(`demo/${name}`)], name);

function uploadRequest(file: File, excludedColumns: string[] = []) {
  const body = new FormData();
  body.set("projectId", MINE);
  body.set("kind", "calendar");
  body.set("file", file);
  body.set("excludedColumns", JSON.stringify(excludedColumns));
  return new NextRequest("http://localhost/api/uploads", { method: "POST", headers, body });
}
const analyse = (body: object = { projectId: MINE, consentVersion: CONSENT_VERSION }) =>
  runAnalysis(new NextRequest("http://localhost/api/analysis", { method: "POST", headers, body: JSON.stringify(body) }), {});
const loadInsights = async () =>
  (await getAnalysis(new NextRequest("http://localhost/api/analysis/x", { headers }), { params: Promise.resolve({ projectId: MINE }) })).json();
const myRecords = () => tables.normalized_records.filter((row) => row.project_id === MINE);

const reply = (...achievements: object[]) =>
  generateContent.mockResolvedValue({ text: JSON.stringify(makeAnalysisReply({ achievements })) });

describe("upload", () => {
  it("previews without storing, and flags personal columns", async () => {
    const response = await preview(uploadRequest(demoFile("calendar.csv")), {});
    expect(await response.json()).toMatchObject({
      recordCount: 21,
      skippedCount: 1,
      dateRange: { from: "2026-01-12", to: "2026-12-07" },
      columns: expect.arrayContaining([{ name: "Attendees", isSensitive: true }, { name: "Title", isSensitive: false }]),
    });
    expect(myRecords()).toHaveLength(0);
  });

  it("never stores excluded columns or entries from another year", async () => {
    const response = await upload(uploadRequest(demoFile("calendar.csv"), ["Attendees"]), {});
    expect(response.status).toBe(201);
    expect(myRecords()).toHaveLength(21);
    expect(JSON.stringify(myRecords())).not.toMatch(/example\.com|Attendees|Old planning/);
  });

  it("rejects unsupported types on the server", async () => {
    expect((await upload(uploadRequest(new File(["x"], "a.pdf")), {})).status).toBe(415);
    expect(myRecords()).toHaveLength(0);
  });
});

describe("analysis", () => {
  it("needs consent to the current notice before anything is sent", async () => {
    await upload(uploadRequest(demoFile("calendar.csv")), {});
    expect((await analyse({ projectId: MINE })).status).toBe(400);
    expect((await analyse({ projectId: MINE, consentVersion: "old" })).status).toBe(400);
    expect(generateContent).not.toHaveBeenCalled();
  });

  it("stores only insights with real evidence, sends only this project, and reuses the result", async () => {
    await upload(uploadRequest(demoFile("calendar.csv"), ["Attendees"]), {});
    reply(makeAnalysisItem(["r8"], "You shipped the redesign"), makeAnalysisItem(["r500"], "Invented"));

    expect(await (await analyse()).json()).toEqual({ status: "complete", insightCount: 2 });
    expect(JSON.stringify(generateContent.mock.calls)).not.toContain("Their secret");
    expect(tables.consent_records).toMatchObject([{ project_id: MINE, purpose: "ai_analysis", version: CONSENT_VERSION }]);
    const state = await loadInsights();
    expect(state.status).toBe("complete");
    expect(state.insights.find((insight: { type: string }) => insight.type === "achievement").evidence).toMatchObject([
      { record: { title: "Redesign launch", occurredOn: "2026-04-14", fileName: "calendar.csv", sourceRow: 8 } },
    ]);

    await analyse();
    expect(generateContent).toHaveBeenCalledTimes(1);
  });

  it("explains when there is too little data, without calling the model", async () => {
    await upload(uploadRequest(new File(["date,title\n2026-01-01,One\n"], "a.csv")), {});
    expect(await (await analyse()).json()).toMatchObject({ status: "insufficient" });
    expect(generateContent).not.toHaveBeenCalled();
    expect(tables.projects[0].status).toBe("draft");
  });

  it("stops with a clear error, and changes nothing, when the API key is missing", async () => {
    await upload(uploadRequest(demoFile("calendar.csv")), {});
    vi.stubEnv("GEMINI_API_KEY", "");
    const response = await analyse();
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      error: { code: "SERVICE_UNAVAILABLE", message: "The AI service is not set up on this server yet" },
    });
    expect(tables.projects[0].status).toBe("draft");
  });

  it.each([
    [429, 429, "RATE_LIMITED"],
    [500, 502, "AI_ERROR"],
  ])("stores nothing when Gemini fails with %i", async (status, expected, code) => {
    await upload(uploadRequest(demoFile("calendar.csv")), {});
    generateContent.mockRejectedValue(Object.assign(new Error("key test-secret is bad"), { status }));
    const response = await analyse();
    expect(response.status).toBe(expected);
    const body = await response.text();
    expect(body).toContain(code);
    expect(body).not.toContain("test-secret");
    expect(tables.insights ?? []).toHaveLength(0);
    expect((await loadInsights()).insights).toEqual([]);
  });

  it("can be retried after the AI service fails, but not run twice at once", async () => {
    await upload(uploadRequest(demoFile("calendar.csv")), {});
    generateContent.mockRejectedValueOnce(new Error("boom"));
    expect((await analyse()).status).toBe(502);
    expect(tables.projects[0].status).toBe("failed");

    reply(makeAnalysisItem(["r8"]));
    const statuses = (await Promise.all([analyse(), analyse()])).map((response) => response.status);
    expect(statuses.sort()).toEqual([200, 409]);
    expect(generateContent).toHaveBeenCalledTimes(2);
  });
});
