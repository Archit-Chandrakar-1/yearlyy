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
import { CHAT_CONSENT_VERSION } from "@/lib/constants";
import type { Owner } from "@/lib/ownership";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import type { ChatHistory, ChatMessage } from "@/lib/types";
import type { ChatRequestInput } from "@/lib/validators/project";

const CONSENT_PURPOSE = "ai_chat";
const MAX_HISTORY = 100;
const MESSAGE_COLUMNS = "id, role, content, evidence, created_at";

const storedAnswerSchema = z.object({
  shortSummary: z.string().nullable(),
  interpretation: z.string().nullable(),
  limitations: z.string().nullable(),
  confidence: z.number(),
  isInsufficient: z.boolean(),
  followUpQuestions: z.array(z.string()),
  evidence: z.array(z.object({ recordId: z.string(), title: z.string(), quote: z.string() })),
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

  const supabase = createAdminSupabaseClient();
  const [records, sources] = recordIds.length
    ? await Promise.all([
        supabase
          .from("normalized_records")
          .select("id, data_source_id, source_row, occurred_on")
          .eq("project_id", projectId)
          .in("id", recordIds),
        supabase.from("data_sources").select("id, file_name").eq("project_id", projectId),
      ])
    : [
        { data: [], error: null },
        { data: [], error: null },
      ];
  if (records.error) throw records.error;
  if (sources.error) throw sources.error;
  const recordById = new Map(records.data.map((row) => [row.id, row]));
  const fileNameById = new Map(sources.data.map((row) => [row.id, row.file_name]));

  return rows.map((row, index) => {
    const answer = answers[index];
    return {
      id: row.id,
      content: row.content,
      createdAt: row.created_at,
      answer: answer && {
        ...answer,
        evidence: answer.evidence.flatMap(({ recordId, title, quote }) => {
          const record = recordById.get(recordId);
          if (!record) return [];
          return {
            recordId,
            quote,
            reason: "",
            record: {
              title,
              occurredOn: record.occurred_on,
              sourceRow: record.source_row,
              fileName: fileNameById.get(record.data_source_id) ?? "",
            },
          };
        }),
      },
    };
  });
}

async function hasConsent(projectId: string): Promise<boolean> {
  const { data, error } = await createAdminSupabaseClient()
    .from("consent_records")
    .select("id")
    .eq("project_id", projectId)
    .eq("purpose", CONSENT_PURPOSE)
    .eq("version", CHAT_CONSENT_VERSION)
    .limit(1);
  if (error) throw error;
  return data.length > 0;
}

/** Makes sure consent to the current notice is on record before any data leaves the server. */
async function requireConsent(projectId: string, isGivenNow: boolean): Promise<void> {
  if (await hasConsent(projectId)) return;
  if (!isGivenNow) throw new ApiError("VALIDATION_ERROR", "Agree to the notice before asking a question");
  const { error } = await createAdminSupabaseClient()
    .from("consent_records")
    .insert({ project_id: projectId, purpose: CONSENT_PURPOSE, version: CHAT_CONSENT_VERSION });
  if (error) throw error;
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
  const askedAt = new Date().toISOString();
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
      { project_id: projectId, role: "user", content: question, evidence: [], created_at: askedAt },
      {
        project_id: projectId,
        role: "assistant",
        content,
        evidence: answer,
        created_at: new Date().toISOString(),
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
    hasConsent(projectId),
  ]);
  if (messages.error) throw messages.error;
  return { messages: await toMessages(projectId, messages.data.reverse()), hasConsent: consent };
}
