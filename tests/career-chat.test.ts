import { readFileSync } from "node:fs";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST as saveDataset } from "@/app/api/career/dataset/route";
import { GET as getHistory } from "@/app/api/chat/[projectId]/route";
import { POST as ask } from "@/app/api/chat/route";
import { hasInventedDetails } from "@/lib/ai/fact-check";
import { CHAT_CONSENT_VERSION } from "@/lib/constants";
import { CAREER_STARTER_QUESTIONS } from "@/lib/starter-questions";
import type { ChatHistory, ChatMessage } from "@/lib/types";
import { createFailingSupabase, createFakeSupabase, OTHER_USER_ID, USER_EMAIL, USER_ID } from "./helpers/fake-supabase";
import { makeChatReply } from "./helpers/records";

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

/** What the model was sent, as a list of records. */
const sentRecords = (): Array<{ ref: string; fields: Record<string, string> }> =>
  JSON.parse(/<records>(.*?)<\/records>/s.exec(generateContent.mock.calls.at(-1)![0].contents)![1]);

/** Answers with one statement that cites the record containing `evidence`. */
function answerFrom(evidence: string, statement: string, overrides: object = {}) {
  generateContent.mockImplementation(async () => {
    const ref = sentRecords().find(({ fields }) => fields.evidence.includes(evidence))?.ref ?? "r999";
    const reply = { short_summary: "", interpretation: "", answer: [{ statement, evidence_ids: [ref] }], evidence_ids: [ref] };
    return { text: JSON.stringify(makeChatReply({ ...reply, ...overrides })) };
  });
}

const post = (question: string, body: object = {}) =>
  ask(
    new NextRequest("http://localhost/api/chat", {
      method: "POST",
     
      body: JSON.stringify({ projectId: MINE, question, scope: "career", consentVersion: CHAT_CONSENT_VERSION, ...body }),
    }),
    {},
  );
const answerTo = async (question: string): Promise<ChatMessage> => (await (await post(question)).json()).messages[1];
const history = async (scope: string): Promise<ChatHistory> =>
  (
    await getHistory(new NextRequest(`http://localhost/api/chat/x?scope=${scope}`), {
      params: Promise.resolve({ projectId: MINE }),
    })
  ).json();

beforeEach(async () => {
  vi.stubEnv("GEMINI_API_KEY", "test-secret");
  vi.stubEnv("GEMINI_MODEL", "test-model");
  logs = [];
  vi.spyOn(console, "info").mockImplementation((line) => void logs.push(line));
  vi.spyOn(console, "error").mockImplementation((line) => void logs.push(line));
  generateContent.mockReset();
  tables = {
    projects: [
      { id: MINE, user_id: USER_ID, year: 2026, status: "draft" },
      { id: THEIRS, user_id: OTHER_USER_ID, year: 2026, status: "draft" },
    ],
    data_sources: [
      { id: "theirs", project_id: THEIRS, kind: "career", file_name: "theirs.csv", created_at: "2026-01-01" },
      { id: "diary", project_id: MINE, kind: "journal", file_name: "diary.txt", created_at: "2026-01-01" },
    ],
    normalized_records: [
      { id: "t1", project_id: THEIRS, data_source_id: "theirs", title: "Their strongest achievement", category: "strength" },
      { id: "d1", project_id: MINE, data_source_id: "diary", title: "Diary: proud of my achievements" },
    ],
  };
  db.client = createFakeSupabase(tables);
  const body = new FormData();
  body.set("projectId", MINE);
  body.set("file", new File([readFileSync("demo/career.csv")], "career.csv"));
  await saveDataset(new NextRequest("http://localhost/api/career/dataset", { method: "POST", body }), {});
});

describe("retrieval", () => {
  it.each([
    [CAREER_STARTER_QUESTIONS[0], ["strength"]],
    [CAREER_STARTER_QUESTIONS[1], ["gap", "synthesis"]],
    [CAREER_STARTER_QUESTIONS[2], ["gap", "synthesis"]],
    [CAREER_STARTER_QUESTIONS[3], ["action", "gap"]],
    [CAREER_STARTER_QUESTIONS[4], ["action", "synthesis"]],
  ])("ranks the records that can answer '%s' first", async (question, categories) => {
    answerFrom("", "Nothing to add.");
    await post(question);
    const sent = sentRecords().map(({ fields }) => fields.category);
    const matching = sent.filter((category) => categories.includes(category)).length;
    expect(matching).toBeGreaterThan(0);
    expect([...new Set(sent.slice(0, matching))].sort()).toEqual(expect.arrayContaining(categories.slice(0, 1)));
    expect(sent.length).toBeLessThanOrEqual(12);
  });

  it("leaves out records that do not bear on the question", async () => {
    answerFrom("", "Nothing to add.");
    await post("How did my customer interviews go?");
    const sent = JSON.stringify(sentRecords());
    expect(sent).toContain("24 interviews");
    expect(sent).not.toContain("Nine of ten");
  });

  it("uses only this project's career dataset, without IDs, dates or file names", async () => {
    answerFrom("booking app", "You shipped the booking app.");
    await post(CAREER_STARTER_QUESTIONS[0]);
    const sent = generateContent.mock.calls[0][0].contents;
    expect(sent).not.toMatch(/Their strongest|Diary|career\.csv|D001|2026-01-15|Fictional data|test-secret/);
    expect(sent).not.toContain(MINE);
    expect(sent).not.toMatch(new RegExp(`${USER_ID}|${USER_EMAIL}`));
  });

  it("refuses another project", async () => {
    expect((await post(CAREER_STARTER_QUESTIONS[0], { projectId: THEIRS })).status).toBe(404);
    expect(generateContent).not.toHaveBeenCalled();
  });
});

describe("answers", () => {
  it("come with their source record IDs and evidence", async () => {
    answerFrom("booking app", "You shipped the booking app to 4,000 customers in April.", { confidence: 1 });
    const { content, answer } = await answerTo(CAREER_STARTER_QUESTIONS[0]);
    expect(content).toBe("You shipped the booking app to 4,000 customers in April.");
    expect(answer?.evidence.map(({ record }) => [record.sourceId, record.status])).toEqual([["D001", "confirmed"]]);
    expect(answer?.evidence[0].quote).toContain("4,000 customers");
    expect(answer?.confidence).toBe(1);
  });

  it("are only as confident as their records allow", async () => {
    answerFrom("Five side topics", "Side topics were started.", { confidence: 1 });
    expect((await answerTo("Where did progress slow down?")).answer?.confidence).toBe(0.7);
    answerFrom("No strategy document", "Strategy work is not shown yet.", { confidence: 1 });
    expect((await answerTo("What strategy gaps are there?")).answer?.confidence).toBe(0.4);
    // One confirmed statement does not lift the others.
    generateContent.mockImplementation(async () => {
      const refOf = (text: string) => sentRecords().find(({ fields }) => fields.evidence.includes(text))!.ref;
      const answer = [
        { statement: "Few launches had a metric.", evidence_ids: [refOf("follow-up metric")] },
        { statement: "Side topics were started.", evidence_ids: [refOf("Five side topics")] },
      ];
      return { text: JSON.stringify(makeChatReply({ short_summary: "", answer, confidence: 1 })) };
    });
    expect((await answerTo("Where did progress slow down?")).answer?.confidence).toBe(0.7);
  });

  it("say so, without calling the model, when nothing matches the question", async () => {
    const { content, answer } = await answerTo("What is the capital of France?");
    expect(answer).toMatchObject({ isInsufficient: true, evidence: [] });
    expect(content).toContain("Insufficient evidence");
    expect(generateContent).not.toHaveBeenCalled();
  });

  it.each([
    ["an invented employer", "You shipped the booking app at Google."],
    ["an invented number", "You shipped the booking app to 9,000 customers."],
    ["an invented date", "You shipped the booking app in October."],
    ["job status", "You shipped the booking app while out of work."],
  ])("are rejected for %s", async (_name, statement) => {
    answerFrom("booking app", statement);
    const { content, answer } = await answerTo(CAREER_STARTER_QUESTIONS[0]);
    expect(answer?.isInsufficient).toBe(true);
    expect(content).not.toContain(statement);
  });

  it("drop unsafe or invented text from every other part too", async () => {
    const bad = "You were unemployed and worked at Google.";
    answerFrom("booking app", "You shipped the booking app.", {
      short_summary: bad,
      interpretation: bad,
      limitations: bad,
      suggested_follow_up_questions: ["Why was I unemployed?", "What did I ship?"],
    });
    const message = await answerTo(CAREER_STARTER_QUESTIONS[0]);
    expect(JSON.stringify(message)).not.toMatch(/unemployed|Google/);
    expect(message.answer?.followUpQuestions).toEqual(["What did I ship?"]);
  });
});

describe("fact check", () => {
  const text = 'Shipped RightHand.ai to 385 users, 2026-04-14, cost 1250.5';
  it.each([
    ["You shipped RightHand.ai to 385 users in April.", false],
    ["RightHand.ai's launch cost 1,250.5. You planned it in 3 steps.", false],
    ["You shipped it to 386 users.", true],
    ["You shipped it with Acme.", true],
    ["You shipped it in May 2025.", true],
  ])("%s", (statement, isInvented) => {
    expect(hasInventedDetails(statement, { text })).toBe(isInvented);
  });

  it("allows numbers from the question, but not names", () => {
    const question = "What should I do in 30 days at Google?";
    expect(hasInventedDetails("Ship it within 30 days.", { text, question })).toBe(false);
    expect(hasInventedDetails("You worked at Google.", { text, question })).toBe(true);
  });
});

describe("storage and failures", () => {
  it("keeps career conversations separate from the general ones", async () => {
    answerFrom("booking app", "You shipped the booking app.");
    await post(CAREER_STARTER_QUESTIONS[0]);
    expect(tables.chat_messages.every((row) => row.project_id === MINE)).toBe(true);
    expect((await history("career")).conversations).toHaveLength(1);
    expect((await history("year")).conversations).toHaveLength(0);
  });

  it.each([
    [429, 429, "RATE_LIMITED"],
    [500, 502, "AI_ERROR"],
  ])("stores nothing when Gemini fails with %i", async (status, expected, code) => {
    generateContent.mockRejectedValue(Object.assign(new Error("test-secret"), { status }));
    const response = await post(CAREER_STARTER_QUESTIONS[0]);
    expect(response.status).toBe(expected);
    const body = await response.text();
    expect(body).toContain(code);
    expect(body).not.toContain("test-secret");
    expect(tables.chat_messages).toBeUndefined();
  });

  it("explains a Supabase failure without exposing its details", async () => {
    db.client = createFailingSupabase();
    const response = await post(CAREER_STARTER_QUESTIONS[0]);
    expect(response.status).toBe(503);
    expect((await response.json()).error.code).toBe("DATABASE_ERROR");
    expect(generateContent).not.toHaveBeenCalled();
    expect(logs.join()).not.toMatch(/internal-host|secret detail/);
  });

  it("never logs questions or answers", async () => {
    answerFrom("booking app", "You shipped the booking app.");
    await post(CAREER_STARTER_QUESTIONS[0]);
    expect(logs.join()).not.toMatch(/booking|achievements|D001/);
  });
});
