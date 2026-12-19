import { readFileSync } from "node:fs";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST as previewDataset } from "@/app/api/career/dataset/preview/route";
import { POST as saveDataset } from "@/app/api/career/dataset/route";
import { GET, POST } from "@/app/api/career/route";
import { mentionsEmploymentStatus } from "@/lib/ai/safety";
import { CAREER_CONSENT_VERSION } from "@/lib/constants";
import { parseCareerDataset } from "@/lib/parsers/career-dataset";
import type { CareerReview, CareerState } from "@/lib/types";
import { createFailingSupabase, createFakeSupabase, OTHER_USER_ID, USER_EMAIL, USER_ID } from "./helpers/fake-supabase";
import { makeCareerItem, makeCareerPriority, makeCareerReply } from "./helpers/records";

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
const CSV = readFileSync("demo/career.csv", "utf8");
const [HEADER, ...ROWS] = CSV.trim().split("\n");
const toFile = (content: string, name = "career.csv") => new File([content], name);
let tables: Record<string, Array<Record<string, unknown>>>;
let logs: string[];

beforeEach(() => {
  vi.stubEnv("GEMINI_API_KEY", "test-secret");
  vi.stubEnv("GEMINI_MODEL", "test-model");
  logs = [];
  vi.spyOn(console, "info").mockImplementation((line) => void logs.push(line));
  vi.spyOn(console, "error").mockImplementation((line) => void logs.push(line));
  generateContent.mockReset();
  reply();
  tables = {
    projects: [
      { id: MINE, user_id: USER_ID, year: 2026, status: "complete" },
      { id: THEIRS, user_id: OTHER_USER_ID, year: 2026, status: "complete" },
    ],
    data_sources: [
      { id: "theirs", project_id: THEIRS, kind: "career", file_name: "theirs.csv", created_at: "2026-01-01" },
      { id: "diary", project_id: MINE, kind: "journal", file_name: "diary.txt", created_at: "2026-01-01" },
    ],
    normalized_records: [
      { id: "t1", project_id: THEIRS, data_source_id: "theirs", title: "Their secret" },
      { id: "d1", project_id: MINE, data_source_id: "diary", title: "Private diary entry" },
    ],
  };
  db.client = createFakeSupabase(tables);
});

const reply = (overrides: object = {}) =>
  generateContent.mockResolvedValue({ text: JSON.stringify(makeCareerReply(overrides)) });
const sendFile = (handler: typeof saveDataset, file = toFile(CSV)) => {
  const body = new FormData();
  body.set("projectId", MINE);
  body.set("file", file);
  return handler(new NextRequest("http://localhost/api/career/dataset", { method: "POST", body }), {});
};
const analyse = (body: object = {}) =>
  POST(
    new NextRequest("http://localhost/api/career", {
      method: "POST",
     
      body: JSON.stringify({ projectId: MINE, consentVersion: CAREER_CONSENT_VERSION, ...body }),
    }),
    {},
  );
const load = async (): Promise<CareerState> =>
  (await GET(new NextRequest(`http://localhost/api/career?projectId=${MINE}`), {})).json();
async function review(overrides: object = {}): Promise<CareerReview> {
  await sendFile(saveDataset);
  reply(overrides);
  const result = await (await analyse()).json();
  if (result.status !== "complete") throw new Error(JSON.stringify(result));
  return result.review;
}

describe("CSV validation", () => {
  it("accepts a valid file and stores only the known columns, under this project", async () => {
    expect((await sendFile(saveDataset)).status).toBe(201);
    const stored = tables.normalized_records.filter((row) => row.project_id === MINE && row.id !== "d1");
    expect(stored).toHaveLength(12);
    expect(stored[0]).toMatchObject({ title: "Led a redesign from idea to launch.", category: "strength" });
    expect(stored[0].metadata).toMatchObject({ sourceId: "D001", evidenceStatus: "confirmed" });
    expect(JSON.stringify(stored)).not.toContain("Fictional data");
    // The general analysis is unaffected.
    expect(tables.projects[0].status).toBe("complete");
  });

  it("previews without storing anything", async () => {
    const preview = await (await sendFile(previewDataset)).json();
    expect(preview).toMatchObject({ validCount: 12, issues: [], ignoredColumns: ["privacy_note"] });
    expect(tables.normalized_records).toHaveLength(2);
  });

  it("names the required columns that are missing", async () => {
    const content = CSV.replace("observation", "notes").replace("evidence_status", "state");
    const response = await sendFile(previewDataset, toFile(content));
    expect(response.status).toBe(400);
    expect((await response.json()).error.message).toBe(
      "This file is missing required columns: observation, evidence_status",
    );
  });

  it("reports each malformed row and keeps the valid ones", async () => {
    const bad = [
      ROWS[0].replace("confirmed", "maybe"),
      ROWS[1].replace(/2026-\d\d-\d\d/, "soon"),
      ROWS[2].replace("D003", "D004"),
      ROWS[3].replace("2026-", "2019-"),
      `${ROWS[4]},extra,fields`,
      ROWS[5].replace("D006", ""),
    ];
    const { records, issues } = await parseCareerDataset(toFile([HEADER, ROWS[3], ...bad, ...ROWS.slice(6)].join("\n")), 2026);
    expect(records).toHaveLength(7);
    expect(issues.map(({ row }) => row)).toEqual([2, 3, 4, 5, 6, 7]);
    expect(issues.map(({ message }) => message).join("\n")).toMatch(
      /evidence_status must be one of[\s\S]*valid date[\s\S]*more than once[\s\S]*more than once|outside 2026[\s\S]*number of fields[\s\S]*record_id is missing/,
    );
  });

  it.each([
    ["a different file type", toFile("[]", "career.json"), 415],
    ["an empty file", toFile(""), 400],
    ["a file over 4 MB", toFile("x".repeat(4 * 1024 * 1024 + 1)), 413],
    ["too few valid rows", toFile([HEADER, ...ROWS.slice(0, 3)].join("\n")), 400],
    ["too many rows", toFile([HEADER, ...Array(201).fill(ROWS[0])].join("\n")), 400],
  ])("rejects %s", async (_name, file, status) => {
    expect((await sendFile(saveDataset, file)).status).toBe(status);
    expect(tables.normalized_records).toHaveLength(2);
  });
});

describe("evidence grounding", () => {
  it("gives every conclusion real source IDs, and drops invented ones", async () => {
    const result = await review({
      strengths: [
        makeCareerItem({ evidence_ids: ["r1", "r99"] }),
        makeCareerItem({ title: "Invented", evidence_ids: ["r99"] }),
        makeCareerItem({ title: "Uncited", evidence_ids: [] }),
        makeCareerItem({ title: "Uses the file's own ID", evidence_ids: ["D001"] }),
      ],
      priorities: [makeCareerPriority(), makeCareerPriority({ title: "Invented", evidence_ids: ["r99"] })],
    });
    expect(result.strengths.map(({ title, sourceIds }) => [title, sourceIds])).toEqual([["Owns launches", ["D001"]]]);
    expect(result.priorities.map(({ title }) => title)).toEqual(["Measure every launch"]);
    const sourceIds = result.sources.map(({ sourceId }) => sourceId);
    const all = [...result.strengths, ...result.slowed, ...result.priorities, ...result.gaps, ...result.plan.flatMap(({ actions }) => actions)];
    expect(all.every((item) => item.sourceIds.length > 0 && item.sourceIds.every((id) => sourceIds.includes(id)))).toBe(true);
  });

  it("decides what is confirmed, and limits confidence, from the records and not the model", async () => {
    const claim = (title: string, id: string) => makeCareerItem({ title, evidence_ids: [id], confidence: "high" });
    const { slowed } = await review({ slowed: [claim("Confirmed", "r5"), claim("Inferred", "r8"), claim("Missing", "r6")] });
    expect(slowed.map(({ title, basis, confidence }) => [title, basis, confidence])).toEqual([
      ["Confirmed", "confirmed", "high"],
      ["Inferred", "interpretation", "medium"],
      ["Missing", "insufficient", "low"],
    ]);
    expect(slowed[1].confirmedEvidence).toBeNull();
    expect(slowed[1].interpretation).toContain("4,000 customers");
  });

  it("lists only records marked as lacking evidence under missing evidence", async () => {
    const gap = (topic: string, id: string) => ({ topic, why_it_matters: "It matters.", evidence_ids: [id] });
    const { gaps } = await review({ gaps: [gap("Missing", "r6"), gap("Confirmed", "r5"), gap("Inferred", "r8")] });
    expect(gaps.map(({ topic }) => topic)).toEqual(["Missing"]);
  });

  it("never lists a strength without a confirmed record", async () => {
    const { strengths } = await review({ strengths: [makeCareerItem({ evidence_ids: ["r8"] })] });
    expect(strengths).toEqual([]);
  });

  it("keeps at most three priorities and four weeks", async () => {
    const week = makeCareerReply().plan[0];
    const result = await review({ priorities: Array(6).fill(makeCareerPriority()), plan: Array(6).fill(week) });
    expect(result.priorities).toHaveLength(3);
    expect(result.plan.map((item) => item.week)).toEqual([1, 2, 3, 4]);
  });
});

describe("privacy and public safety", () => {
  it("sends only the fields needed, from this project's career data", async () => {
    await review();
    const sent = JSON.stringify(generateContent.mock.calls[0][0].contents);
    expect(sent).toContain("booking app");
    expect(sent).not.toMatch(/Their secret|diary|career\.csv|D001|2026-01-15|Fictional data|test-secret/);
    expect(sent).not.toContain(MINE);
    expect(sent).not.toMatch(new RegExp(`${USER_ID}|${USER_EMAIL}`));
  });

  it("never logs career content", async () => {
    await review();
    expect(logs.length).toBeGreaterThan(0);
    expect(logs.join()).not.toMatch(/booking|launch|D001/i);
  });

  it.each([
    "You are currently unemployed",
    "While out of work, you built two products",
    "You are not currently working",
    "You were between jobs in spring",
    "During your career break you learned a lot",
    "Your job search covered too many roles",
    "You were laid off in May",
    "Without a job, focus on case studies",
    "Keep looking for a new job",
    "The records do not mention your employment status",
  ])("removes text about job status: %s", async (text) => {
    expect(mentionsEmploymentStatus(text)).toBe(true);
    const result = await review({
      headline: { text, evidence_ids: ["r1"] },
      slowed: [makeCareerItem({ title: text }), makeCareerItem({ interpretation: text })],
      root_causes: [makeCareerItem({ missing_evidence: text })],
      gaps: [{ topic: text, why_it_matters: "x", evidence_ids: ["r6"] }],
      priorities: [makeCareerPriority({ reason: text })],
      plan: [{ focus: text, actions: [{ action: "Pick a metric", done_when: "Done", evidence_ids: ["r5"] }] }],
      limitations: text,
    });
    expect(JSON.stringify(result)).not.toContain(text);
    expect(result.strengths).toHaveLength(1);
  });

  it.each([
    "Apply for senior product roles with three case studies",
    "Work without a plan slowed the launch",
    "The team worked between releases",
    "Employed a new research method",
  ])("keeps ordinary career wording: %s", (text) => {
    expect(mentionsEmploymentStatus(text)).toBe(false);
  });

  it("leaves out records that mention job status, so they cannot appear as evidence", async () => {
    const content = CSV.replace("Nine of ten releases", "While unemployed, nine of ten releases");
    await sendFile(saveDataset, toFile(content));
    await analyse();
    expect(JSON.stringify(generateContent.mock.calls[0][0].contents)).not.toContain("unemployed");
  });

  it("needs consent, but only once", async () => {
    await sendFile(saveDataset);
    expect((await analyse({ consentVersion: undefined })).status).toBe(400);
    expect(generateContent).not.toHaveBeenCalled();
    await analyse();
    expect((await analyse({ consentVersion: undefined, regenerate: true })).status).toBe(200);
  });
});

describe("running and failing", () => {
  it("saves the review and reuses it until asked for a new one", async () => {
    await review();
    expect(await load()).toMatchObject({
      dataset: { fileName: "career.csv", recordCount: 12 },
      review: { headline: "A year of steady launches." },
      isRunning: false,
      hasFailed: false,
    });
    await analyse();
    expect(generateContent).toHaveBeenCalledTimes(1);
    await analyse({ regenerate: true });
    expect(generateContent).toHaveBeenCalledTimes(2);
  });

  it("starts empty", async () => {
    expect(await load()).toEqual({ dataset: null, isRunning: false, hasFailed: false, hasConsent: false, review: null });
    expect((await analyse()).status).toBe(409);
  });

  it("runs once when asked twice at the same time", async () => {
    await sendFile(saveDataset);
    const statuses = (await Promise.all([analyse(), analyse()])).map(({ status }) => status);
    expect(statuses.sort()).toEqual([200, 409]);
    expect(generateContent).toHaveBeenCalledTimes(1);
  });

  it.each([
    [429, 429, "RATE_LIMITED"],
    [500, 502, "AI_ERROR"],
  ])("makes nothing up when Gemini fails with %i, and can be retried", async (status, expected, code) => {
    await sendFile(saveDataset);
    generateContent.mockRejectedValueOnce(Object.assign(new Error("test-secret booking app"), { status }));
    const response = await analyse();
    expect(response.status).toBe(expected);
    const body = await response.text();
    expect(body).toContain(code);
    expect(body).not.toMatch(/test-secret|booking/);
    expect(await load()).toMatchObject({ review: null, hasFailed: true });
    expect((await analyse()).status).toBe(200);
  });

  it("keeps the saved review when a new one fails", async () => {
    await review();
    generateContent.mockRejectedValue(Object.assign(new Error(), { status: 500 }));
    expect((await analyse({ regenerate: true })).status).toBe(502);
    expect(await load()).toMatchObject({ review: { headline: "A year of steady launches." }, hasFailed: false });
  });

  it("says when the evidence is insufficient, and leaves no failed run behind", async () => {
    await sendFile(saveDataset);
    reply({ insufficient_evidence: true });
    expect(await (await analyse()).json()).toMatchObject({ status: "insufficient" });
    expect(await load()).toMatchObject({ review: null, hasFailed: false });
  });

  it("reports missing Gemini settings", async () => {
    await sendFile(saveDataset);
    vi.stubEnv("GEMINI_API_KEY", "");
    expect((await analyse()).status).toBe(503);
  });

  it("explains a Supabase failure without exposing its details", async () => {
    db.client = createFailingSupabase();
    for (const response of [await analyse(), await sendFile(saveDataset)]) {
      expect(response.status).toBe(503);
      const { error } = await response.json();
      expect(error).toEqual({
        code: "DATABASE_ERROR",
        message: "Your saved data couldn’t be reached just now. Try again in a moment.",
      });
    }
    expect(logs.join()).not.toMatch(/internal-host|secret detail/);
  });
});
