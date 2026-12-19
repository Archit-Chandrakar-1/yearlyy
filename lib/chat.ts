// Responsibility: answers questions about a project and stores or loads the conversation. Callers
// must check ownership first. Questions and answers are never logged.
//
// chat_messages has one JSON column, `evidence`. For answers it holds a StoredAnswer, so the
// summary, limitations and evidence stay together without a schema change. Questions leave it empty.
import "server-only";
import { z } from "zod";
import { prepareChatContext } from "@/lib/ai/context-source";
import { assertGeminiConfigured } from "@/lib/ai/gemini";
import { answerQuestion } from "@/lib/ai/grounded";
import { ApiError } from "@/lib/api-response";
import { hasConsent, recordConsent } from "@/lib/consent";
import { CHAT_CONSENT_VERSION } from "@/lib/constants";
import { loadSources, storedEvidenceSchema } from "@/lib/evidence-sources";
import type { Owner } from "@/lib/ownership";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import type { ChatHistory, ChatMessage } from "@/lib/types";
import type { ChatRequestInput } from "@/lib/validators/project";

const MAX_HISTORY = 100;
const MESSAGE_COLUMNS = "id, role, content, evidence, created_at";

const storedAnswerSchema = z.object({
  shortSummary: z.string().nullable(),
  interpretation: z.string().nullable(),
  limitations: z.string().nullable(),
  confidence: z.number(),
  isInsufficient: z.boolean(),
  followUpQuestions: z.array(z.string()),
  evidence: z.array(storedEvidenceSchema),
});
type StoredAnswer = z.infer<typeof storedAnswerSchema>;

interface MessageRow {
  id: string;
  role: "user" | "assistant";
  content: string;
  evidence: unknown;
  created_at: string;
}

/** Adds each cited entry's date, file and position, which are looked up fresh. */
async function toMessages(projectId: string, rows: MessageRow[]): Promise<ChatMessage[]> {
  const answers = rows.map((row) =>
    row.role === "assistant" ? (storedAnswerSchema.safeParse(row.evidence).data ?? null) : null,
  );
  const recordIds = [...new Set(answers.flatMap((answer) => answer?.evidence.map((item) => item.recordId) ?? []))];

  const findSource = await loadSources(projectId, recordIds);

  return rows.map((row, index) => {
    const answer = answers[index];
    return {
      id: row.id,
      content: row.content,
      createdAt: row.created_at,
      answer: answer && {
        ...answer,
        evidence: answer.evidence.flatMap(findSource),
      },
    };
  });
}

/** Makes sure consent to the current notice is on record before any data leaves the server. */
async function requireConsent(projectId: string, isGivenNow: boolean): Promise<void> {
  if (await hasConsent(projectId, "ai_chat", CHAT_CONSENT_VERSION)) return;
  if (!isGivenNow) throw new ApiError("VALIDATION_ERROR", "Agree to the notice before asking a question");
  await recordConsent(projectId, "ai_chat", CHAT_CONSENT_VERSION);
}

async function getYear(projectId: string): Promise<number> {
  const { data, error } = await createAdminSupabaseClient()
    .from("projects")
    .select("year")
    .eq("id", projectId)
    .single();
  if (error) throw error;
  return data.year;
}

/** Answers a question, then stores it with its answer. If answering fails, nothing is stored. */
export async function askQuestion(
  owner: Owner,
  { projectId, question, consentVersion }: ChatRequestInput,
): Promise<ChatMessage[]> {
  assertGeminiConfigured();
  const askedAt = Date.now();
  const [year] = await Promise.all([getYear(projectId), requireConsent(projectId, Boolean(consentVersion))]);

  const result = await answerQuestion(question, await prepareChatContext(owner, projectId, question, year));
  let content: string;
  let answer: StoredAnswer;
  if (result.status === "ok") {
    const { text, ...details } = result.data;
    content = text;
    answer = { ...details, isInsufficient: false };
  } else {
    content = result.message;
    answer = {
      shortSummary: null,
      interpretation: null,
      limitations: null,
      confidence: 0,
      isInsufficient: true,
      followUpQuestions: [],
      evidence: [],
    };
  }

  const { data, error } = await createAdminSupabaseClient()
    .from("chat_messages")
    .insert([
      { project_id: projectId, role: "user", content: question, evidence: [], created_at: new Date(askedAt).toISOString() },
      {
        project_id: projectId,
        role: "assistant",
        content,
        evidence: answer,
        // Always later than the question, so the two load in the right order.
        created_at: new Date(Math.max(Date.now(), askedAt + 1)).toISOString(),
      },
    ])
    .select(MESSAGE_COLUMNS);
  if (error) throw error;
  return toMessages(projectId, data);
}

export async function getChatHistory(projectId: string): Promise<ChatHistory> {
  const [messages, consent] = await Promise.all([
    createAdminSupabaseClient()
      .from("chat_messages")
      .select(MESSAGE_COLUMNS)
      .eq("project_id", projectId)
      .order("created_at", { ascending: false })
      .limit(MAX_HISTORY),
    hasConsent(projectId, "ai_chat", CHAT_CONSENT_VERSION),
  ]);
  if (messages.error) throw messages.error;
  return { messages: await toMessages(projectId, messages.data.reverse()), hasConsent: consent };
}
