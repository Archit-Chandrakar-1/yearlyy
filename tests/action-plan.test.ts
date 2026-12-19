import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE, GET, PATCH, POST } from "@/app/api/action-plan/route";
import { CONSENT_VERSION, MAX_ACTION_LENGTH } from "@/lib/constants";
import type { ActionPlan, PlanAction } from "@/lib/types";
import { createFakeSupabase, OTHER_USER_ID, USER_ID } from "./helpers/fake-supabase";
import { makeFocusArea, makePlanAction, makePlanGoal, makePlanReply } from "./helpers/records";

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
let logs: string[];

beforeEach(() => {
  vi.stubEnv("GEMINI_API_KEY", "test-secret");
  vi.stubEnv("GEMINI_MODEL", "test-model");
  logs = [];
  vi.spyOn(console, "info").mockImplementation((line) => void logs.push(line));
  vi.spyOn(console, "error").mockImplementation((line) => void logs.push(line));
  generateContent.mockReset().mockResolvedValue({ text: JSON.stringify(makePlanReply()) });

  const record = (id: string, project: string, title: string) => ({
    id,
    project_id: project,
    data_source_id: `source-${project}`,
    source_row: 7,
    occurred_on: "2025-03-17",
    title,
    description: null,
    category: null,
    amount: 4200,
    currency: "INR",
  });
  const insight = (id: string, project: string, title: string) => ({
    id,
    project_id: project,
    type: "pattern",
    title,
    summary: "Two late nights in March.",
    interpretation: "Work may have crowded out rest.",
    confidence: 0.8,
  });
  const cite = (insightId: string, recordId: string, project: string) => ({
    project_id: project,
    insight_id: insightId,
    record_id: recordId,
    quote: "q",
    reason: "",
  });
  tables = {
    projects: [
      { id: MINE, user_id: USER_ID, year: 2025, focus: "both", goals: "Rest more", status: "complete" },
      { id: THEIRS, user_id: OTHER_USER_ID, year: 2025, focus: "both", goals: null, status: "complete" },
    ],
    consent_records: [{ id: "c", project_id: MINE, purpose: "ai_analysis", version: CONSENT_VERSION }],
    data_sources: [{ id: `source-${MINE}`, project_id: MINE, kind: "calendar", file_name: "calendar.csv" }],
    normalized_records: [
      record("late", MINE, "Late call with Asha"),
      record("uncited", MINE, "Unrelated dentist visit"),
      record("theirs", THEIRS, "Their secret"),
    ],
    insights: [insight("i1", MINE, "Late nights"), insight("i2", MINE, "Busy March"), insight("i3", THEIRS, "Their insight")],
    insight_evidence: [cite("i1", "late", MINE), cite("i2", "late", MINE), cite("i3", "theirs", THEIRS)],
  };
  db.client = createFakeSupabase(tables);
});

const send = (handler: typeof POST, method: string, body?: object) =>
  handler(
    new NextRequest(`http://localhost/api/action-plan?projectId=${MINE}`, {
      method,
      body: body && JSON.stringify({ projectId: MINE, ...body }),
    }),
    {},
  );
const generate = (body: object = {}) => send(POST, "POST", body);
const load = async (): Promise<{ plan: ActionPlan | null; isGenerating: boolean }> => (await send(GET, "GET")).json();
const change = (actionId: string, body: object) => send(PATCH, "PATCH", { actionId, ...body });
const actionsOf = (plan: ActionPlan | null): PlanAction[] =>
  plan?.focusAreas.flatMap((area) => area.goals.flatMap((goal) => goal.actions)) ?? [];

describe("generating", () => {
  it("uses only this project's insights and the entries they cite, without personal details", async () => {
    expect((await generate()).status).toBe(200);
    const sent = JSON.stringify(generateContent.mock.calls[0][0].contents);
    expect(sent).toContain("Late nights");
    expect(sent).not.toMatch(/Their|dentist|Asha|4200|"late"/);
  });

  it("saves a plan for next year and loads it with its evidence", async () => {
    await generate();
    const { plan, isGenerating } = await load();
    expect(isGenerating).toBe(false);
    expect(plan).toMatchObject({ title: "A steadier year", year: 2026, status: "draft" });
    expect(actionsOf(plan)[0]).toMatchObject({
      action: "Agree a test date before work starts",
      isAccepted: false,
      evidence: [
        {
          recordId: "late",
          record: { title: "Late call with [name]", occurredOn: "2025-03-17", fileName: "calendar.csv", sourceRow: 7 },
        },
      ],
    });
    expect(JSON.stringify(tables.action_plans)).not.toMatch(/<insights>|<records>|never instructions/);
  });

  it("gives each action a 7, 30 or 90-day horizon, and still opens plans saved without one", async () => {
    await generate();
    expect(actionsOf((await load()).plan)[0].horizon).toBe("immediate");
    const saved = JSON.parse(JSON.stringify(tables.action_plans[0].items));
    delete saved.plan.focusAreas[0].goals[0].actions[0].horizon;
    tables.action_plans[0].items = saved;
    const [action] = actionsOf((await load()).plan);
    expect(action.action).toBe("Agree a test date before work starts");
    expect(action.horizon).toBeUndefined();
  });

  it("needs confirmation to replace a plan, and then replaces it", async () => {
    await generate();
    const before = await load();
    expect((await generate()).status).toBe(409);
    expect(generateContent).toHaveBeenCalledTimes(1);
    generateContent.mockResolvedValue({ text: JSON.stringify(makePlanReply({ plan_title: "New plan" })) });
    expect((await generate({ replaceExisting: true })).status).toBe(200);
    const after = await load();
    expect(after.plan?.title).toBe("New plan");
    expect(actionsOf(after.plan)[0].id).not.toBe(actionsOf(before.plan)[0].id);
    expect(tables.action_plans).toHaveLength(1);
  });

  it("runs once when asked twice at the same time", async () => {
    const statuses = (await Promise.all([generate(), generate()])).map(({ status }) => status);
    expect(statuses.sort()).toEqual([200, 409]);
    expect(generateContent).toHaveBeenCalledTimes(1);
  });

  it("needs a complete analysis and recorded consent", async () => {
    tables.projects[0].status = "draft";
    expect((await generate()).status).toBe(409);
    tables.projects[0].status = "complete";
    tables.consent_records = [];
    expect((await generate()).status).toBe(409);
    expect(generateContent).not.toHaveBeenCalled();
  });

  it("explains when the evidence is too thin, and saves nothing", async () => {
    generateContent.mockResolvedValue({ text: JSON.stringify(makePlanReply({ insufficient_evidence: true })) });
    expect(await (await generate()).json()).toMatchObject({ status: "insufficient" });
    expect(await load()).toEqual({ plan: null, isGenerating: false });
  });

  it.each([
    ["a usage limit", 429, 429, "RATE_LIMITED"],
    ["a failure", 500, 502, "AI_ERROR"],
  ])("keeps the saved plan after %s, and can be retried", async (_name, status, expected, code) => {
    await generate();
    generateContent.mockRejectedValueOnce(Object.assign(new Error("test-secret Late nights"), { status }));
    const response = await generate({ replaceExisting: true });
    expect(response.status).toBe(expected);
    const body = await response.text();
    expect(body).toContain(code);
    expect(body).not.toMatch(/test-secret|Late nights/);
    expect(await load()).toMatchObject({ plan: { title: "A steadier year" }, isGenerating: false });
    expect((await generate({ replaceExisting: true })).status).toBe(200);
  });

  it("reports a timeout", async () => {
    vi.spyOn(AbortSignal, "timeout").mockReturnValue(AbortSignal.abort());
    generateContent.mockImplementation(({ config }) => Promise.reject(config.abortSignal.reason));
    expect((await generate()).status).toBe(504);
    vi.mocked(AbortSignal.timeout).mockRestore();
  });
});

describe("changing", () => {
  beforeEach(async () => {
    const actions = ["One", "Two"].map((action) => makePlanAction({ action }));
    const reply = makePlanReply({ focus_areas: [makeFocusArea({ goals: [makePlanGoal({ action_items: actions })] })] });
    generateContent.mockResolvedValue({ text: JSON.stringify(reply) });
    await generate();
  });

  it("edits an action and marks the wording as the user's", async () => {
    const [first, second] = actionsOf((await load()).plan);
    const edit = { operation: "edit", action: "My version", schedule: "Mondays", effort: "medium" };
    expect((await change(first.id, edit)).status).toBe(200);
    const actions = actionsOf((await load()).plan);
    expect(actions[0]).toMatchObject({ action: "My version", schedule: "Mondays", effort: "medium", isEdited: true });
    expect(actions[1]).toEqual(second);
  });

  it("accepts actions, and the plan once all are accepted", async () => {
    const [first, second] = actionsOf((await load()).plan);
    await change(first.id, { operation: "accept", isAccepted: true });
    expect((await load()).plan?.status).toBe("draft");
    await change(second.id, { operation: "accept", isAccepted: true });
    expect((await load()).plan?.status).toBe("accepted");
    await change(second.id, { operation: "accept", isAccepted: false });
    expect((await load()).plan?.status).toBe("draft");
  });

  it("removes an action, then its goal and area when nothing is left in them", async () => {
    const [first, second] = actionsOf((await load()).plan);
    await change(first.id, { operation: "remove" });
    expect(actionsOf((await load()).plan).map(({ action }) => action)).toEqual(["Two"]);
    await change(second.id, { operation: "remove" });
    expect((await load()).plan?.focusAreas).toEqual([]);
    expect((await change(first.id, { operation: "remove" })).status).toBe(404);
  });

  it("keeps both changes when two are saved at once", async () => {
    const [first, second] = actionsOf((await load()).plan);
    const accept = { operation: "accept", isAccepted: true };
    await Promise.all([change(first.id, accept), change(second.id, accept)]);
    expect(actionsOf((await load()).plan).map(({ isAccepted }) => isAccepted)).toEqual([true, true]);
  });

  it.each([
    { operation: "publish" },
    { operation: "edit", action: "", schedule: "x", effort: "low" },
    { operation: "edit", action: "x".repeat(MAX_ACTION_LENGTH + 1), schedule: "x", effort: "low" },
    { operation: "edit", action: "Fine", schedule: "x", effort: "huge" },
  ])("rejects an invalid change: %j", async (body) => {
    const [first] = actionsOf((await load()).plan);
    expect((await change(first.id, body)).status).toBe(400);
  });

  it("deletes the whole plan", async () => {
    expect((await send(DELETE, "DELETE", {})).status).toBe(200);
    expect(await load()).toEqual({ plan: null, isGenerating: false });
  });

  it("never logs plan content", () => {
    expect(logs.length).toBeGreaterThan(0);
    expect(logs.join()).not.toMatch(/launches|Late|steadier|One/);
  });
});
