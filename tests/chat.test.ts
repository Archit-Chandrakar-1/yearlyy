import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getHistory } from "@/app/api/chat/[projectId]/route";
import { POST as ask } from "@/app/api/chat/route";
import { CHAT_CONSENT_VERSION, MAX_QUESTION_LENGTH, OWNER_TOKEN_HEADER } from "@/lib/constants";
import { createOwnerToken } from "@/lib/ownership";
import { getStarterQuestions } from "@/lib/starter-questions";
import type { ChatMessage } from "@/lib/types";
import { createFakeSupabase } from "./helpers/fake-supabase";
import { makeChatReply } from "./helpers/records";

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
const mine = createOwnerToken();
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
      { id: MINE, owner_token_hash: mine.tokenHash, year: 2025 },
      { id: THEIRS, owner_token_hash: "0".repeat(64), year: 2025 },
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
      headers: { [OWNER_TOKEN_HEADER]: mine.token },
      body: JSON.stringify({ projectId, question: QUESTION, consentVersion: CHAT_CONSENT_VERSION, ...body }),
    }),
    {},
  );
const history = async () =>
  (
    await getHistory(new NextRequest("http://localhost/api/chat/x", { headers: { [OWNER_TOKEN_HEADER]: mine.token } }), {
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
    await post();
    // Real questions are never asked within the same few milliseconds.
    await new Promise((resolve) => setTimeout(resolve, 5));
    await post({ question: "Was there a meeting?" });
    const { messages, hasConsent } = (await history()) as { messages: ChatMessage[]; hasConsent: boolean };
    expect(hasConsent).toBe(true);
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
    expect((await history()).messages).toHaveLength(2);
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
