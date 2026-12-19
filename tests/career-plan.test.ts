import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE as deleteYearPlan } from "@/app/api/action-plan/route";
import { GET, PATCH, POST } from "@/app/api/career/plan/route";
import { addDays } from "@/lib/ai/career-plan";
import { CAREER_CONSENT_VERSION } from "@/lib/constants";
import type { CareerPlan, CareerPlanState, CareerReview } from "@/lib/types";
import { createFailingSupabase, createFakeSupabase, OTHER_USER_ID, USER_ID } from "./helpers/fake-supabase";
import { makeCareerAction } from "./helpers/records";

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
const TODAY = new Date().toISOString().slice(0, 10);
let tables: Record<string, Array<Record<string, unknown>>>;
let logs: string[];

const conclusion = (title: string, confirmedEvidence: string | null, ...sourceIds: string[]) => ({
  title,
  confirmedEvidence,
  interpretation: "An interpretation that should stay out.",
  missingEvidence: null,
  basis: confirmedEvidence ? ("confirmed" as const) : ("interpretation" as const),
  confidence: "high" as const,
  sourceIds,
});
const source = (sourceId: string, observation: string, evidence: string, status = "confirmed") =>
  ({ sourceId, observation, evidence, status }) as CareerReview["sources"][number];
const REVIEW: CareerReview = {
  headline: null,
  strengths: [conclusion("Ships products", "You shipped the booking app to 4,000 customers.", "C001")],
  slowed: [
    conclusion("Results are rarely measured", "Two of ten launches had a follow-up metric.", "C005", "C008"),
    conclusion("Split attention", null, "C008"),
  ],
  rootCauses: [],
  gaps: [],
  priorities: [],
  plan: [],
  limitations: null,
  sources: [
    source("C001", "Led a launch.", "Shipped the booking app to 4,000 customers."),
    source("C005", "Results are rarely measured.", "Only two of ten launches had a follow-up metric."),
    source("C008", "Attention was split.", "Five side topics were started.", "inferred_from_pattern"),
  ],
  createdAt: "2026-12-01T00:00:00Z",
};

beforeEach(() => {
  vi.stubEnv("GEMINI_API_KEY", "test-secret");
  vi.stubEnv("GEMINI_MODEL", "test-model");
  logs = [];
  vi.spyOn(console, "info").mockImplementation((line) => void logs.push(line));
  vi.spyOn(console, "error").mockImplementation((line) => void logs.push(line));
  tables = {
    projects: [
      { id: MINE, user_id: USER_ID },
      { id: THEIRS, user_id: OTHER_USER_ID },
    ],
    career_reviews: [
      { project_id: MINE, status: "complete", started_at: "2026-12-01", content: REVIEW },
      {
        project_id: THEIRS,
        status: "complete",
        started_at: "2026-12-01",
        content: { ...REVIEW, strengths: [conclusion("Their secret", "Their secret fact", "C001")] },
      },
    ],
  };
  db.client = createFakeSupabase(tables);
  generateContent.mockReset();
  reply(
    makeCareerAction(),
    makeCareerAction({ priority: "short_term", title: "Publish a case study", days_from_start: 20 }),
    makeCareerAction({ priority: "strategic", title: "Share the method", days_from_start: 80 }),
  );
});

const reply = (...actions: object[]) =>
  generateContent.mockResolvedValue({ text: JSON.stringify({ actions, insufficient_evidence: false }) });
const send = (handler: typeof POST, method: string, body?: object) =>
  handler(
    new NextRequest(`http://localhost/api/career/plan?projectId=${MINE}`, {
      method,
      body: body && JSON.stringify({ projectId: MINE, ...body }),
    }),
    {},
  );
const generate = (body: object = {}) => send(POST, "POST", { consentVersion: CAREER_CONSENT_VERSION, ...body });
const change = (actionId: string, body: object) => send(PATCH, "PATCH", { actionId, ...body });
const load = async (): Promise<CareerPlanState> => (await send(GET, "GET")).json();
async function makePlan(): Promise<CareerPlan> {
  const result = await (await generate()).json();
  if (result.status !== "complete") throw new Error(JSON.stringify(result));
  return result.plan;
}
const titles = (plan: CareerPlan | null) => plan?.actions.map(({ title }) => title);

describe("generating", () => {
  it("makes actions for 7, 30 and 90 days with every required part, and saves them", async () => {
    const plan = await makePlan();
    expect(plan.actions.map(({ priority, targetDate }) => [priority, targetDate])).toEqual([
      ["immediate", addDays(TODAY, 5)],
      ["short_term", addDays(TODAY, 20)],
      ["strategic", addDays(TODAY, 80)],
    ]);
    expect(plan.actions[0]).toMatchObject({
      title: "Write down one launch metric",
      whyItMatters: "Only two of ten launches had a follow-up metric.",
      relatedInsight: "Results are rarely measured",
      expectedOutcome: "Your impact may be easier to show.",
      completionCriteria: "One metric is written down.",
      isComplete: false,
      isEdited: false,
    });
    expect((await load()).plan).toEqual(plan);
    expect(tables.action_plans).toMatchObject([{ project_id: MINE }]);
  });

  it("keeps target dates inside their priority level", async () => {
    reply(makeCareerAction({ days_from_start: 60 }), makeCareerAction({ priority: "strategic", title: "Later", days_from_start: 2 }));
    expect((await makePlan()).actions.map(({ targetDate }) => targetDate)).toEqual([addDays(TODAY, 7), addDays(TODAY, 31)]);
  });

  it("uses only confirmed insights and records of this project, without IDs", async () => {
    await makePlan();
    const sent = generateContent.mock.calls[0][0].contents;
    expect(sent).toContain("Results are rarely measured");
    expect(sent).not.toMatch(/Split attention|side topics|should stay out|Their secret|C00\d|test-secret/);
    expect(sent).not.toContain(MINE);
  });

  it("links each action to a confirmed insight and that insight's own records", async () => {
    reply(
      makeCareerAction({ title: "Linked", evidence_ids: ["r2", "r1", "r99"] }),
      makeCareerAction({ title: "Invented insight", related_insight: "i9" }),
      makeCareerAction({ title: "Invented record", evidence_ids: ["r99"] }),
      makeCareerAction({ title: "Wrong record", evidence_ids: ["r1"] }),
      makeCareerAction({ title: "No record", evidence_ids: [] }),
    );
    const { actions } = await makePlan();
    expect(actions.map(({ title, sources }) => [title, sources.map(({ sourceId }) => sourceId)])).toEqual([
      ["Linked", ["C005"]],
    ]);
  });

  it.each([
    ["an employer", { why_it_matters: "Your launches at Google had no metric." }],
    ["a metric", { why_it_matters: "Your launches reached 90% of customers." }],
    ["a company in a goal", { expected_outcome: "You may join Microsoft." }],
    ["job status", { why_it_matters: "You are between jobs." }],
    ["job searching", { title: "Start a job search" }],
    ["unsafe advice", { completion_criteria: "Take out a loan for a course." }],
  ])("rejects invented or unsafe text: %s", async (_name, overrides) => {
    reply(makeCareerAction(overrides));
    expect(await (await generate()).json()).toMatchObject({ status: "insufficient" });
    expect((await load()).plan).toBeNull();
  });

  it("allows new numbers in targets, which are goals and not claims", async () => {
    reply(makeCareerAction({ completion_criteria: "You have 15 notes in LinkedIn drafts." }));
    expect((await makePlan()).actions).toHaveLength(1);
  });

  it("needs a review with confirmed insights, and consent", async () => {
    expect((await generate({ consentVersion: undefined })).status).toBe(400);
    tables.career_reviews[0].content = { ...REVIEW, strengths: [], slowed: [REVIEW.slowed[1]] };
    expect(await (await generate()).json()).toMatchObject({ status: "insufficient" });
    tables.career_reviews = [];
    expect((await generate()).status).toBe(409);
    expect(generateContent).not.toHaveBeenCalled();
  });

  it("runs once when asked twice at the same time", async () => {
    const statuses = (await Promise.all([generate(), generate()])).map(({ status }) => status);
    expect(statuses.sort()).toEqual([200, 409]);
    expect(generateContent).toHaveBeenCalledTimes(1);
  });
});

describe("changing", () => {
  it("edits text, priority and date, and marks the action as the user's", async () => {
    const [first] = (await makePlan()).actions;
    await change(first.id, { operation: "edit", title: "My wording", targetDate: addDays(TODAY, 3) });
    expect((await load()).plan?.actions[0]).toMatchObject({ title: "My wording", targetDate: addDays(TODAY, 3), isEdited: true });
    // A new priority brings its own deadline and moves the action.
    await change(first.id, { operation: "edit", priority: "strategic" });
    expect((await load()).plan?.actions.find(({ id }) => id === first.id)).toMatchObject({
      priority: "strategic",
      targetDate: addDays(TODAY, 90),
    });
  });

  it("does not count saving without changes as an edit", async () => {
    const [first] = (await makePlan()).actions;
    await change(first.id, { operation: "edit", title: first.title });
    expect((await load()).plan?.actions[0].isEdited).toBe(false);
  });

  it("completes, reopens and deletes an action", async () => {
    const [first, second, third] = (await makePlan()).actions;
    await change(first.id, { operation: "complete", isComplete: true });
    expect((await load()).plan?.actions[0].isComplete).toBe(true);
    await change(first.id, { operation: "complete", isComplete: false });
    expect((await load()).plan?.actions[0].isComplete).toBe(false);
    await change(first.id, { operation: "remove" });
    expect((await load()).plan?.actions.map(({ id }) => id)).toEqual([second.id, third.id]);
    expect((await change(first.id, { operation: "remove" })).status).toBe(404);
  });

  it("keeps both changes when two are saved at once", async () => {
    const [first, second] = (await makePlan()).actions;
    const complete = { operation: "complete", isComplete: true };
    await Promise.all([change(first.id, complete), change(second.id, complete)]);
    expect((await load()).plan?.actions.map(({ isComplete }) => isComplete)).toEqual([true, true, false]);
  });

  it.each([
    { operation: "edit", title: "" },
    { operation: "edit", priority: "urgent" },
    { operation: "edit", targetDate: "2026-02-30" },
    { operation: "edit", targetDate: "2199-01-01" },
    { operation: "publish" },
  ])("rejects an invalid change: %j", async (body) => {
    const [first] = (await makePlan()).actions;
    expect((await change(first.id, body)).status).toBe(400);
    expect((await load()).plan?.actions[0]).toEqual(first);
  });
});

describe("regenerating", () => {
  it("replaces the plan but never completed or edited actions", async () => {
    const [first, second, third] = (await makePlan()).actions;
    await change(first.id, { operation: "complete", isComplete: true });
    await change(second.id, { operation: "edit", title: "My case study" });
    reply(
      makeCareerAction({ title: "New now" }),
      makeCareerAction({ priority: "short_term", title: "New month" }),
      makeCareerAction({ priority: "strategic", title: "New quarter" }),
    );
    const { actions } = await makePlan();
    expect(actions).toContainEqual({ ...first, isComplete: true });
    expect(actions.map(({ title }) => title).sort()).toEqual(
      [first.title, "My case study", "New month", "New now", "New quarter"].sort(),
    );
    expect(actions.some(({ id }) => id === third.id)).toBe(false);
    expect(generateContent.mock.calls.at(-1)![0].contents).toContain("My case study");
  });

  it("keeps a level's actions when no new ones pass the checks", async () => {
    const before = await makePlan();
    reply(makeCareerAction({ title: "New now" }));
    expect(titles(await makePlan())).toEqual(["New now", ...titles(before)!.slice(1)]);
  });

  it("replaces only the selected action, at the same priority", async () => {
    const { actions } = await makePlan();
    reply(
      makeCareerAction({ priority: "short_term", title: "A different step", days_from_start: 15 }),
      makeCareerAction({ title: "Wrong level" }),
      makeCareerAction({ priority: "short_term", title: "One too many" }),
    );
    expect((await generate({ actionId: actions[1].id })).status).toBe(200);
    const { plan } = await load();
    expect(titles(plan)).toEqual([actions[0].title, "A different step", actions[2].title]);
    expect(plan?.actions[0]).toEqual(actions[0]);
  });

  it("refuses to replace a completed or edited action", async () => {
    const [first, second] = (await makePlan()).actions;
    await change(first.id, { operation: "complete", isComplete: true });
    await change(second.id, { operation: "edit", targetDate: addDays(TODAY, 12) });
    generateContent.mockClear();
    expect((await generate({ actionId: first.id })).status).toBe(409);
    expect((await generate({ actionId: second.id })).status).toBe(409);
    expect(generateContent).not.toHaveBeenCalled();
  });
});

describe("failures and privacy", () => {
  it.each([
    [429, 429, "RATE_LIMITED"],
    [500, 502, "AI_ERROR"],
  ])("keeps the plan when Gemini fails with %i, and can be retried", async (status, expected, code) => {
    const before = await makePlan();
    generateContent.mockRejectedValueOnce(Object.assign(new Error("test-secret booking"), { status }));
    const response = await generate();
    expect(response.status).toBe(expected);
    const body = await response.text();
    expect(body).toContain(code);
    expect(body).not.toMatch(/test-secret|booking/);
    expect(await load()).toMatchObject({ plan: { actions: before.actions }, isGenerating: false });
    expect((await generate()).status).toBe(200);
  });

  it("saves nothing when the reply does not match the schema", async () => {
    generateContent.mockResolvedValue({ text: JSON.stringify({ actions: [{ title: "Half an action" }] }) });
    expect((await generate()).status).toBe(502);
    expect((await load()).plan).toBeNull();
  });

  it("explains a Supabase failure without exposing its details", async () => {
    db.client = createFailingSupabase();
    for (const response of [await send(GET, "GET"), await generate()]) {
      expect(response.status).toBe(503);
      expect((await response.json()).error.code).toBe("DATABASE_ERROR");
    }
    expect(logs.join()).not.toMatch(/internal-host|secret detail/);
  });

  it("keeps the career plan when the year plan in the same row is deleted", async () => {
    const before = await makePlan();
    expect((await send(deleteYearPlan, "DELETE", {})).status).toBe(200);
    expect((await load()).plan).toEqual(before);
  });

  it("never logs plan content", async () => {
    await makePlan();
    expect(logs.length).toBeGreaterThan(0);
    expect(logs.join()).not.toMatch(/metric|booking|C005/);
  });
});
