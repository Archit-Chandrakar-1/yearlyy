import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getHistory } from "@/app/api/chat/[projectId]/route";
import { POST as ask } from "@/app/api/chat/route";
import { CHAT_CONSENT_VERSION, MAX_QUESTION_LENGTH } from "@/lib/constants";
import { getStarterQuestions } from "@/lib/starter-questions";
import type { ChatHistory } from "@/lib/types";
import { createFakeSupabase, OTHER_USER_ID, USER_ID } from "./helpers/fake-supabase";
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

const record = (id: string, projectId: string, title: string, description: string | null = null) => ({
  id,
  project_id: projectId,
  data_source_id: `source-${projectId}`,
  source_row: 4,
  occurred_on: "2025-03-14",
  title,
  description,
  category: null,
  amount: null,
  currency: null,
});

beforeEach(() => {
  vi.stubEnv("GEMINI_API_KEY", "test-secret");
  vi.stubEnv("GEMINI_MODEL", "test-model");
  logs = [];
  vi.spyOn(console, "info").mockImplementation((line) => void logs.push(line));
  vi.spyOn(console, "error").mockImplementation((line) => void logs.push(line));
  generateContent.mockReset();
  tables = {
    projects: [
      { id: MINE, user_id: USER_ID, year: 2025 },
      { id: THEIRS, user_id: OTHER_USER_ID, year: 2025 },
    ],
    data_sources: [
      { id: `source-${MINE}`, project_id: MINE, kind: "calendar", file_name: "calendar.csv" },
      { id: `source-${THEIRS}`, project_id: THEIRS, kind: "calendar", file_name: "theirs.csv" },
    ],
    normalized_records: [
      record("mine-1", MINE, "Meeting with Asha", "Call 98765 43210 about the launch"),
      { ...record("mine-2", MINE, "Dentist"), occurred_on: "2025-07-01" },
      record("theirs-1", THEIRS, "Meeting about their secret"),
    ],
  };
  db.client = createFakeSupabase(tables);
});

const QUESTION = "What meeting did I have in March?";
const post = (body: object = {}, projectId = MINE) =>
  ask(
    new NextRequest("http://localhost/api/chat", {
      method: "POST",
      body: JSON.stringify({ projectId, question: QUESTION, consentVersion: CHAT_CONSENT_VERSION, ...body }),
    }),
    {},
  );
const history = async () =>
  (
    await getHistory(new NextRequest("http://localhost/api/chat/x"), {
      params: Promise.resolve({ projectId: MINE }),
    })
  ).json();
const reply = (overrides: object = {}) =>
  generateContent.mockResolvedValue({ text: JSON.stringify(makeChatReply(overrides)) });

describe("asking", () => {
  it("sends only relevant, redacted records from this project", async () => {
    reply();
    expect((await post()).status).toBe(201);
    const sent = JSON.stringify(generateContent.mock.calls[0][0].contents);
    expect(sent).toContain("launch");
    expect(sent).not.toMatch(/Dentist|their secret|Asha|98765/);
    expect(sent).not.toContain("mine-1");
  });

  it("saves the question and answer, and loads them in order with their evidence", async () => {
    reply();
    const { conversationId } = await (await post()).json();
    // Real questions are never asked within the same few milliseconds.
    await new Promise((resolve) => setTimeout(resolve, 5));
    await post({ question: "Was there a meeting?", conversationId });
    const { conversations, hasConsent } = (await history()) as ChatHistory;
    expect(hasConsent).toBe(true);
    expect(conversations).toHaveLength(1);
    const [{ messages }] = conversations;
    expect(messages.map(({ content, answer }) => [content, answer !== null])).toEqual([
      [QUESTION, false],
      ["There was a team meeting in March.", true],
      ["Was there a meeting?", false],
      ["There was a team meeting in March.", true],
    ]);
    // The reader sees what the AI saw, not the details hidden from it.
    expect(messages[1].answer?.evidence).toEqual([
      {
        recordId: "mine-1",
        quote: "Call [phone] about the launch",
        reason: "",
        record: { title: "Meeting with [name]", occurredOn: "2025-03-14", sourceRow: 4, fileName: "calendar.csv" },
      },
    ]);
    expect(tables.consent_records).toHaveLength(1);
  });

  it("saves an honest limitation, without calling the model, when nothing matches", async () => {
    const response = await post({ question: "Did I learn the piano?" });
    const { messages } = await response.json();
    expect(messages[1].answer).toMatchObject({ isInsufficient: true, evidence: [] });
    expect(generateContent).not.toHaveBeenCalled();
    expect((await history()).conversations[0].messages).toHaveLength(2);
  });

  it("keeps conversations apart, newest first, and still shows messages saved before they existed", async () => {
    reply();
    tables.chat_messages = [
      { id: "old", project_id: MINE, role: "user", content: "Old question", evidence: [], created_at: "2025-01-01T00:00:00Z" },
    ];
    const first = await (await post()).json();
    await new Promise((resolve) => setTimeout(resolve, 5));
    const second = await (await post({ question: "Was there another meeting?" })).json();
    const { conversations } = (await history()) as ChatHistory;
    expect(conversations.map(({ id, messages }) => [id, messages.length])).toEqual([
      [second.conversationId, 2],
      [first.conversationId, 2],
      [null, 1],
    ]);
  });

  it("sends only the last two exchanges of the same conversation, shortened and redacted", async () => {
    reply();
    const { conversationId } = await (await post({ question: "FIRST meeting question" })).json();
    for (const question of ["SECOND meeting question", `THIRD meeting with asha@example.com ${"x".repeat(400)}`]) {
      await new Promise((resolve) => setTimeout(resolve, 5));
      await post({ question, conversationId });
    }
    await post({ question: "OTHER meeting question" });
    await new Promise((resolve) => setTimeout(resolve, 5));
    generateContent.mockClear();
    await post({ question: "And the meeting after?", conversationId });
    const sent = String(generateContent.mock.calls[0][0].contents);
    expect(sent).toMatch(/SECOND[\s\S]*THIRD/);
    expect(sent).not.toMatch(/FIRST|OTHER|asha@example|x{301}/);
    expect(generateContent.mock.calls[0][0].config.maxOutputTokens).toBe(2048);
  });

  it("understands a short follow-up from the question before it", async () => {
    reply();
    const { conversationId } = await (await post()).json();
    generateContent.mockClear();
    await post({ question: "Why was that?", conversationId });
    expect(generateContent).toHaveBeenCalledTimes(1);
    await post({ question: "Why was that?" });
    expect(generateContent).toHaveBeenCalledTimes(1);
  });

  it("never stores the prompt", async () => {
    reply();
    await post();
    expect(JSON.stringify(tables.chat_messages)).not.toMatch(/never instructions|<records>|entriesByMonth/);
  });
});

describe("refusals", () => {
  it("rejects another project before reading or sending anything", async () => {
    expect((await post({}, THEIRS)).status).toBe(404);
    expect(generateContent).not.toHaveBeenCalled();
    expect(tables.consent_records).toBeUndefined();
  });

  it("needs consent, but only once", async () => {
    reply();
    expect((await post({ consentVersion: undefined })).status).toBe(400);
    expect(generateContent).not.toHaveBeenCalled();
    await post();
    expect((await post({ consentVersion: undefined })).status).toBe(201);
  });

  it.each([["  "], ["hi"], ["x".repeat(MAX_QUESTION_LENGTH + 1)], [42], [undefined]])(
    "rejects the question %j",
    async (question) => {
      expect((await post({ question })).status).toBe(400);
    },
  );

  it("reports a missing key without changing anything", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    const response = await post();
    expect(response.status).toBe(503);
    expect((await response.json()).error.message).toBe("The AI service is not set up on this server yet");
    expect(tables.chat_messages).toBeUndefined();
  });

  it.each([
    [429, 429, "RATE_LIMITED"],
    [500, 502, "AI_ERROR"],
  ])("stores no answer when Gemini fails with %i", async (status, expected, code) => {
    generateContent.mockRejectedValue(Object.assign(new Error("test-secret launch"), { status }));
    const response = await post();
    expect(response.status).toBe(expected);
    const body = await response.text();
    expect(body).toContain(code);
    expect(body).not.toMatch(/test-secret|launch/);
    expect(tables.chat_messages).toBeUndefined();
  });
});

it("never logs questions, answers or records", async () => {
  reply();
  await post();
  expect(logs.length).toBeGreaterThan(0);
  expect(logs.join()).not.toMatch(/meeting|launch|Asha|March/i);
});

it("suggests questions that fit the uploaded data", () => {
  expect(getStarterQuestions(["expenses"])).toEqual(["Where did I spend the most money?"]);
  expect(getStarterQuestions(["journal"])).not.toContain("Where did I spend the most money?");
  expect(getStarterQuestions(["journal", "expenses"])).toHaveLength(6);
});
