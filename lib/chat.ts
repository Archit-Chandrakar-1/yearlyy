// Responsibility: answers questions about a project and stores or loads the conversation. Callers
// must check ownership first. Questions and answers are never logged.
//
// chat_messages has one JSON column, `evidence`. Every message keeps its conversation there, and
// answers add their summary, limitations and evidence, so no schema change is needed.
import "server-only";
import { z } from "zod";
import { MAX_PRIOR_EXCHANGES } from "@/lib/ai/context-policy";
import { prepareChatContext } from "@/lib/ai/context-source";
import { assertGeminiConfigured } from "@/lib/ai/gemini";
import { answerQuestion } from "@/lib/ai/grounded";
import type { PriorExchange } from "@/lib/ai/prompts";
import { prepareCareerQuestion } from "@/lib/career";
import { hasConsent, requireConsent } from "@/lib/consent";
import { CHAT_CONSENT_VERSION, CHAT_SCOPES } from "@/lib/constants";
import { loadSources, storedEvidenceSchema } from "@/lib/evidence-sources";
import type { Owner } from "@/lib/ownership";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { ChatHistory, ChatMessage, ChatScope } from "@/lib/types";
import type { ChatRequestInput } from "@/lib/validators/project";

const MAX_HISTORY = 100;
const MAX_CONVERSATIONS = 20;
const MESSAGE_COLUMNS = "id, role, content, evidence, created_at";

const conversationSchema = z.object({ conversationId: z.string(), scope: z.enum(CHAT_SCOPES) });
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

async function getYear(projectId: string): Promise<number> {
  const { data, error } = await createServerSupabaseClient()
    .from("projects")
    .select("year")
    .eq("id", projectId)
    .single();
  if (error) throw error;
  return data.year;
}

/** The last few exchanges of this conversation, oldest first. */
async function loadPrior(projectId: string, conversationId: string): Promise<PriorExchange[]> {
  const { data, error } = await createServerSupabaseClient()
    .from("chat_messages")
    .select(MESSAGE_COLUMNS)
    .eq("project_id", projectId)
    .eq("evidence->>conversationId", conversationId)
    .order("created_at", { ascending: false })
    .limit(MAX_PRIOR_EXCHANGES * 2);
  if (error) throw error;
  const rows = data.reverse();
  return rows.flatMap((row, index) => {
    const reply = rows[index + 1];
    if (row.role !== "user" || reply?.role !== "assistant") return [];
    const { shortSummary } = storedAnswerSchema.safeParse(reply.evidence).data ?? {};
    return { question: row.content, answer: shortSummary ?? reply.content };
  });
}

/** Answers a question, then stores it with its answer. If answering fails, nothing is stored. */
export async function askQuestion(
  owner: Owner,
  { projectId, question, scope, conversationId: existingId, consentVersion }: ChatRequestInput,
): Promise<{ conversationId: string; messages: ChatMessage[] }> {
  assertGeminiConfigured();
  const askedAt = Date.now();
  const [year, prior] = await Promise.all([
    getYear(projectId),
    existingId ? loadPrior(projectId, existingId) : [],
    requireConsent(projectId, "ai_chat", CHAT_CONSENT_VERSION, Boolean(consentVersion)),
  ]);

  const prepare = (text: string) =>
    scope === "career" ? prepareCareerQuestion(projectId, text) : prepareChatContext(owner, projectId, text, year);
  let context = await prepare(question);
  // A follow-up such as "why?" matches nothing by itself, so look again with the question before it.
  const previous = prior.at(-1);
  if (context.status === "insufficient" && previous) context = await prepare(`${previous.question} ${question}`);

  const result = await answerQuestion(question, context, prior);
  const conversation = { conversationId: existingId ?? crypto.randomUUID(), scope };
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

  const { data, error } = await createServerSupabaseClient()
    .from("chat_messages")
    .insert([
      {
        project_id: projectId,
        role: "user",
        content: question,
        evidence: conversation,
        created_at: new Date(askedAt).toISOString(),
      },
      {
        project_id: projectId,
        role: "assistant",
        content,
        evidence: { ...conversation, ...answer },
        // Always later than the question, so the two load in the right order.
        created_at: new Date(Math.max(Date.now(), askedAt + 1)).toISOString(),
      },
    ])
    .select(MESSAGE_COLUMNS);
  if (error) throw error;
  return { conversationId: conversation.conversationId, messages: await toMessages(projectId, data) };
}

export async function getChatHistory(projectId: string, scope: ChatScope): Promise<ChatHistory> {
  const [recent, consent] = await Promise.all([
    createServerSupabaseClient()
      .from("chat_messages")
      .select(MESSAGE_COLUMNS)
      .eq("project_id", projectId)
      .order("created_at", { ascending: false })
      .limit(MAX_HISTORY),
    hasConsent(projectId, "ai_chat", CHAT_CONSENT_VERSION),
  ]);
  if (recent.error) throw recent.error;

  const rows = recent.data.reverse();
  const messages = await toMessages(projectId, rows);
  const byId = new Map<string | null, ChatMessage[]>();
  rows.forEach((row, index) => {
    const stored = conversationSchema.safeParse(row.evidence).data;
    if ((stored?.scope ?? "year") !== scope) return;
    const id = stored?.conversationId ?? null;
    // Re-adding moves the conversation to the end, so the order follows its latest message.
    const earlier = byId.get(id) ?? [];
    byId.delete(id);
    byId.set(id, [...earlier, messages[index]]);
  });
  return {
    conversations: [...byId].map(([id, list]) => ({ id, messages: list })).reverse().slice(0, MAX_CONVERSATIONS),
    hasConsent: consent,
  };
}
