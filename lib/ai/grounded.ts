// Responsibility: runs each AI task end to end: sufficiency check, prompt, model call, schema
// validation and evidence validation. Route handlers should call these, never Gemini directly.
import "server-only";
import type { ActionPlanContext, AiContext, ContextResult } from "@/lib/ai/context-builder";
import { resolveEvidenceIds } from "@/lib/ai/evidence-validator";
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
  type AnalysisOutput,
} from "@/lib/ai/schemas";
import { isUnsafeAdvice } from "@/lib/ai/safety";
import { LEVELS, MAX_ACTION_LENGTH, MAX_QUESTION_LENGTH, MAX_SCHEDULE_LENGTH } from "@/lib/constants";
import type { ActionPlan, ChatAnswer, EvidenceReference, Insight, InsightType } from "@/lib/types";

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

export interface GroundedAnswer extends Omit<ChatAnswer, "evidence" | "isInsufficient"> {
  text: string;
  evidence: ContextEvidence[];
}

/** Evidence as the AI saw it: the title and quote are the redacted versions. */
export type ContextEvidence = Pick<EvidenceReference, "recordId" | "quote"> & { title: string };

const MAX_STATEMENTS = 5;
const MAX_ANSWER_EVIDENCE = 10;
const MAX_FOLLOW_UPS = 3;

function describeEvidence(ids: string[], context: AiContext): ContextEvidence[] {
  const fieldsById = new Map(context.items.map(({ ref, fields }) => [context.idByRef.get(ref), fields]));
  return resolveEvidenceIds(ids, context).map(({ recordId, quote }) => {
    const { title, amount, currency } = fieldsById.get(recordId) ?? {};
    const price = amount === undefined ? "" : ` (${[currency, amount].filter(Boolean).join(" ")})`;
    return { recordId, title: String(title ?? "Entry"), quote: `${quote}${price}` };
  });
}

/** Removes any statement that cites nothing it was given, then answers only with what is left. */
export async function answerQuestion(question: string, prepared: ContextResult): Promise<Grounded<GroundedAnswer>> {
  if (prepared.status === "insufficient") return prepared;
  const { context } = prepared;
  const output = await generateStructured(buildChatPrompt(question, context), chatOutputSchema);

  const statements = output.answer.slice(0, MAX_STATEMENTS);
  const supported = statements.filter(({ evidence_ids: ids }) => ids.some((id) => context.idByRef.has(id)));
  if (output.insufficient_evidence || !supported.length) {
    return insufficient(
      ["Insufficient evidence: your uploaded data doesn’t answer this question.", output.limitations]
        .filter(Boolean)
        .join(" "),
    );
  }

  const isComplete = supported.length === statements.length;
  const ids = [...supported.flatMap((statement) => statement.evidence_ids), ...output.evidence_ids];
  return {
    status: "ok",
    data: {
      text: supported.map(({ statement }) => statement).join("\n\n"),
      // Both can repeat a statement that was just removed.
      shortSummary: (isComplete && output.short_summary) || null,
      interpretation: (isComplete && output.interpretation) || null,
      limitations: output.limitations || null,
      confidence: output.confidence,
      followUpQuestions: output.suggested_follow_up_questions
        .filter((followUp) => followUp && followUp.length <= MAX_QUESTION_LENGTH)
        .slice(0, MAX_FOLLOW_UPS),
      evidence: describeEvidence(ids, context).slice(0, MAX_ANSWER_EVIDENCE),
    },
  };
}

type DraftPlan = ActionPlan<ContextEvidence>;
export type GroundedPlan = Pick<DraftPlan, "title" | "direction" | "focusAreas" | "limitations" | "confidence">;

const MAX_PLAN_ITEMS = 3;
const MAX_PLAN_EVIDENCE = 4;

/**
 * Keeps only advice that cites supplied records and is safe to give. A focus area or goal goes
 * if it fails either check itself, or if nothing inside it is left.
 */
export async function generateActionPlan(
  prepared: ContextResult<ActionPlanContext>,
  objective: AnalysisObjective,
): Promise<Grounded<GroundedPlan>> {
  if (prepared.status === "insufficient") return prepared;
  const { context } = prepared;
  const output = await generateStructured(buildActionPlanPrompt(context, objective), actionPlanOutputSchema);

  /** Evidence for an item, or null if the item must be rejected. */
  const check = (ids: string[], ...texts: string[]) => {
    const evidence = describeEvidence(ids, context).slice(0, MAX_PLAN_EVIDENCE);
    return evidence.length && !texts.some(isUnsafeAdvice) ? evidence : null;
  };

  const focusAreas = output.focus_areas.slice(0, MAX_PLAN_ITEMS).flatMap((area) => {
    const evidence = check(area.related_evidence_ids, area.title, area.reason);
    if (!evidence) return [];
    const goals = area.goals.slice(0, MAX_PLAN_ITEMS).flatMap((goal) => {
      const goalEvidence = check(goal.evidence_ids, goal.title, goal.desired_outcome, goal.success_metric, goal.rationale);
      if (!goalEvidence) return [];
      const actions = goal.action_items.slice(0, MAX_PLAN_ITEMS).flatMap((item) => {
        const actionEvidence = check(item.evidence_ids, item.action, item.expected_impact, item.frequency_or_deadline);
        if (!actionEvidence) return [];
        return {
          id: crypto.randomUUID(),
          action: item.action.slice(0, MAX_ACTION_LENGTH),
          schedule: item.frequency_or_deadline.slice(0, MAX_SCHEDULE_LENGTH),
          effort: item.effort,
          expectedImpact: item.expected_impact,
          evidence: actionEvidence,
          isAccepted: false,
          isEdited: false,
        };
      });
      if (!actions.length) return [];
      return {
        id: crypto.randomUUID(),
        title: goal.title,
        desiredOutcome: goal.desired_outcome,
        timeframe: goal.timeframe,
        successMetric: goal.success_metric,
        rationale: goal.rationale,
        evidence: goalEvidence,
        actions,
      };
    });
    if (!goals.length) return [];
    const { title, reason, priority } = area;
    return { id: crypto.randomUUID(), title, reason, priority, evidence, goals };
  });

  if (output.insufficient_evidence || !focusAreas.length) {
    return insufficient(
      "Insufficient evidence: your insights don’t support a reliable plan yet. Add more data and run the analysis again.",
    );
  }
  const year = objective.year + 1;
  return {
    status: "ok",
    data: {
      title: isUnsafeAdvice(output.plan_title) ? `Your ${year} plan` : output.plan_title,
      direction: isUnsafeAdvice(output.overall_direction) ? "" : output.overall_direction,
      focusAreas: focusAreas.sort((a, b) => LEVELS.indexOf(a.priority) - LEVELS.indexOf(b.priority)),
      limitations: output.limitations || null,
      confidence: output.confidence,
    },
  };
}
