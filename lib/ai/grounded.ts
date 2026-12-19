// Responsibility: runs each AI task end to end: sufficiency check, prompt, model call, schema
// validation and evidence validation. Route handlers should call these, never Gemini directly.
import "server-only";
import type { ContextResult } from "@/lib/ai/context-builder";
import { resolveEvidenceIds, validateEvidence } from "@/lib/ai/evidence-validator";
import { generateStructured } from "@/lib/ai/gemini";
import {
  buildActionPlanPrompt,
  buildAnalysisPrompt,
  buildChatPrompt,
  type AnalysisObjective,
} from "@/lib/ai/prompts";
import {
  actionPlanOutputSchema,
  analysisOutputSchema,
  chatOutputSchema,
  type ActionPlanOutput,
  type AnalysisOutput,
} from "@/lib/ai/schemas";
import type { EvidenceReference, Insight, InsightType } from "@/lib/types";

export type Grounded<Data> = { status: "ok"; data: Data } | { status: "insufficient"; message: string };

const insufficient = (message: string) => ({ status: "insufficient" as const, message });

export type GroundedInsight = Pick<
  Insight,
  "type" | "title" | "summary" | "interpretation" | "confidence" | "evidence"
>;

const MAX_ITEMS_PER_SECTION = 3;
const MAX_EVIDENCE = 5;

/** Lists every part of the reply as an insight, still with the model's unchecked evidence IDs. */
function listItems(output: AnalysisOutput) {
  const sections: Array<[InsightType, AnalysisOutput["achievements"]]> = [
    ["achievement", output.achievements],
    ["pattern", output.patterns],
    ["challenge", output.difficult_periods],
    ["turning_point", output.turning_points],
    ["blind_spot", output.blind_spots],
    ["recommendation", output.recommendations],
  ];
  return sections.flatMap(([type, items]) =>
    items.slice(0, MAX_ITEMS_PER_SECTION).map((item) => ({
      type,
      title: item.title,
      summary: item.observed_fact,
      interpretation: item.interpretation as string | null,
      confidence: item.confidence,
      evidenceIds: item.evidence_ids,
    })),
  );
}

/** Returns only insights that cite records the model was given. There is never a fallback. */
export async function generateInsights(
  prepared: ContextResult,
  objective: AnalysisObjective,
): Promise<Grounded<GroundedInsight[]>> {
  if (prepared.status === "insufficient") return prepared;
  const { context } = prepared;
  const output = await generateStructured(buildAnalysisPrompt(context, objective), analysisOutputSchema);

  const check = ({ evidenceIds, ...insight }: ReturnType<typeof listItems>[number]): GroundedInsight[] => {
    const evidence = resolveEvidenceIds(evidenceIds, context).slice(0, MAX_EVIDENCE);
    return evidence.length ? [{ ...insight, evidence }] : [];
  };
  const insights = output.insufficient_evidence ? [] : listItems(output).flatMap(check);
  if (!insights.length) {
    return insufficient(
      "Insufficient evidence: your data doesn’t support reliable insights yet. Add more entries, or more detail.",
    );
  }

  const { text, evidence_ids: evidenceIds } = output.year_summary;
  const summary = text
    ? check({
        type: "year_summary",
        title: `Your ${objective.year}`,
        summary: text,
        interpretation: null,
        confidence: output.confidence,
        evidenceIds,
      })
    : [];
  return { status: "ok", data: [...summary, ...insights] };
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
