// Responsibility: runs each AI task end to end: sufficiency check, prompt, model call, schema
// validation and evidence validation. Route handlers should call these, never Gemini directly.
import "server-only";
import type { ContextResult } from "@/lib/ai/context-builder";
import { validateEvidence } from "@/lib/ai/evidence-validator";
import { generateStructured } from "@/lib/ai/gemini";
import { buildActionPlanPrompt, buildAnalysisPrompt, buildChatPrompt } from "@/lib/ai/prompts";
import {
  actionPlanOutputSchema,
  analysisOutputSchema,
  chatOutputSchema,
  type ActionPlanOutput,
  type AnalysisOutput,
} from "@/lib/ai/schemas";
import type { EvidenceReference } from "@/lib/types";

export type Grounded<Data> = { status: "ok"; data: Data } | { status: "insufficient"; message: string };

const insufficient = (message: string) => ({ status: "insufficient" as const, message });

export async function generateInsights(prepared: ContextResult): Promise<Grounded<AnalysisOutput["insights"]>> {
  if (prepared.status === "insufficient") return prepared;
  const { context } = prepared;
  const output = await generateStructured(buildAnalysisPrompt(context), analysisOutputSchema);

  const insights = output.insights
    .map((insight) => ({ ...insight, evidence: validateEvidence(insight.evidence, context) }))
    .filter((insight) => insight.evidence.length > 0);
  if (!insights.length) {
    return insufficient("Insufficient evidence: no conclusion could be traced back to your data.");
  }
  return { status: "ok", data: insights };
}

export async function answerQuestion(
  question: string,
  prepared: ContextResult,
): Promise<Grounded<{ answer: string; evidence: EvidenceReference[] }>> {
  if (prepared.status === "insufficient") return prepared;
  const { context } = prepared;
  const output = await generateStructured(buildChatPrompt(question, context), chatOutputSchema);

  const evidence = validateEvidence(output.evidence, context);
  if (!output.answerable || !evidence.length) {
    return insufficient("Insufficient evidence: your uploaded data does not answer this question.");
  }
  return { status: "ok", data: { answer: output.answer, evidence } };
}

export async function generateActionPlan(prepared: ContextResult): Promise<Grounded<ActionPlanOutput>> {
  if (prepared.status === "insufficient") return prepared;
  const { context } = prepared;
  const output = await generateStructured(buildActionPlanPrompt(context), actionPlanOutputSchema);

  const items = output.items
    .map((item) => ({
      ...item,
      insightIds: item.insightIds.flatMap((ref) => context.idByRef.get(ref) ?? []),
    }))
    .filter((item) => item.insightIds.length > 0);
  if (!items.length) return insufficient("Insufficient evidence: no action could be tied to your insights.");
  return { status: "ok", data: { ...output, items } };
}
