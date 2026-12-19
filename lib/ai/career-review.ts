// Responsibility: turns career records into a review that is grounded and safe to show in public.
// The server, not the model, decides what counts as confirmed and how confident a label may be.
import "server-only";
import { getBasis, limitConfidence } from "@/lib/ai/career-basis";
import { selectCareerRecords } from "@/lib/ai/career-scope";
import { cleanValue, sampleEvenly, type AiContext, type ContextResult } from "@/lib/ai/context-builder";
import { CAREER_CHAT_POLICY, CAREER_POLICY, getLimits } from "@/lib/ai/context-policy";
import { generateStructured } from "@/lib/ai/gemini";
import type { Grounded } from "@/lib/ai/grounded";
import { buildCareerPrompt } from "@/lib/ai/prompts";
import { findNames } from "@/lib/ai/redact";
import { isPublicSafe, mentionsEmploymentStatus } from "@/lib/ai/safety";
import { careerOutputSchema } from "@/lib/ai/schemas";
import { MIN_CAREER_ROWS } from "@/lib/constants";
import type { CareerMetadata } from "@/lib/parsers/career-dataset";
import type { CareerConclusion, CareerReview, CareerSource } from "@/lib/types";

export interface CareerRecord {
  id: string;
  category: string | null;
  observation: string;
  evidence: string;
  metadata: CareerMetadata;
}

export interface CareerContext extends AiContext {
  sourceByRef: Map<string, CareerSource>;
}

const insufficient = (message: string) => ({ status: "insufficient" as const, message });

/** Evidence is shown with results, so it has to be safe to show in public as well. */
const isUsable = ({ observation, evidence, metadata }: CareerRecord) =>
  ![observation, evidence, ...Object.values(metadata)].some(mentionsEmploymentStatus);

/** Keeps only the fields the AI needs. File name, dates and the file's own record IDs stay here. */
function toCareerContext(
  records: CareerRecord[],
  policy: { maxRecords: number; maxCharacters: number },
  pick: (count: number) => CareerRecord[],
): CareerContext {
  const { maxRecords, maxCharacters } = getLimits(policy);
  const build = (count: number): CareerContext => {
    const chosen = pick(count);
    const names = findNames(chosen.flatMap(({ observation, evidence }) => [observation, evidence]));
    const clean = (value: string) => String(cleanValue(value, names) ?? "");
    const sourceByRef = new Map<string, CareerSource>();
    const items = chosen.map(({ category, observation, evidence, metadata }, index) => {
      const ref = `r${index + 1}`;
      const source = {
        sourceId: metadata.sourceId,
        observation: clean(observation),
        evidence: clean(evidence),
        status: metadata.evidenceStatus,
      };
      sourceByRef.set(ref, source);
      const optional = {
        root_cause: clean(metadata.rootCause),
        suggested_action: clean(metadata.recommendedAction),
        success_measure: clean(metadata.successMeasure),
      };
      return {
        ref,
        fields: {
          category: category ?? "",
          signal: clean(metadata.signalType),
          observation: source.observation,
          evidence: source.evidence,
          impact: clean(metadata.careerImpact),
          status: source.status,
          confidence: metadata.confidence,
          ...Object.fromEntries(Object.entries(optional).filter(([, value]) => value)),
        },
      };
    });
    return {
      items,
      sourceByRef,
      idByRef: new Map(chosen.map(({ id }, index) => [`r${index + 1}`, id])),
      characters: JSON.stringify(items).length,
      relevantCount: records.length,
      names,
      totals: null,
    };
  };

  let count = Math.min(records.length, maxRecords);
  let context = build(count);
  while (context.characters > maxCharacters && count > 1) {
    count = Math.max(1, Math.min(count - 1, Math.floor((count * maxCharacters) / context.characters)));
    context = build(count);
  }
  return context;
}

export function buildCareerContext(records: CareerRecord[]): Grounded<CareerContext> {
  const usable = records.filter(isUsable);
  const confirmed = usable.filter(({ metadata }) => metadata.evidenceStatus === "confirmed");
  if (usable.length < MIN_CAREER_ROWS || !confirmed.length) {
    return insufficient(
      `Insufficient evidence: a career review needs at least ${MIN_CAREER_ROWS} usable rows, including one marked confirmed.`,
    );
  }
  return { status: "ok", data: toCareerContext(usable, CAREER_POLICY, (count) => sampleEvenly(usable, count)) };
}

/** Context for one question: only the records that bear on it, best matches first. */
export function buildCareerQuestionContext(question: string, records: CareerRecord[]): ContextResult<CareerContext> {
  const relevant = selectCareerRecords(question, records.filter(isUsable));
  if (!relevant.length) {
    return insufficient(
      "Insufficient evidence: nothing in your career dataset matches this question. Try asking about strengths, gaps, priorities or next steps.",
    );
  }
  return {
    status: "ready",
    context: toCareerContext(relevant, CAREER_CHAT_POLICY, (count) => relevant.slice(0, count)),
  };
}

const MAX_PRIORITIES = 3;
const MAX_WEEKS = 4;

export async function generateCareerReview(context: CareerContext): Promise<Grounded<Omit<CareerReview, "createdAt">>> {
  const output = await generateStructured(buildCareerPrompt(context), careerOutputSchema);
  const cited = new Map<string, CareerSource>();

  /** The real sources behind an item, or null if it must be dropped. */
  const check = (ids: string[], ...texts: string[]): CareerSource[] | null => {
    const sources = [...new Set(ids)].flatMap((id) => context.sourceByRef.get(id) ?? []);
    if (!sources.length || !isPublicSafe(...texts)) return null;
    for (const source of sources) cited.set(source.sourceId, source);
    return sources;
  };
  const idsOf = (sources: CareerSource[]) => sources.map(({ sourceId }) => sourceId);

  const toConclusions = (
    items: (typeof output)["strengths"],
    limit: number,
    needsConfirmed = false,
  ): CareerConclusion[] =>
    items.flatMap((item) => {
      const refs = item.evidence_ids.filter((id) => context.sourceByRef.has(id));
      if (needsConfirmed && !refs.some((id) => context.sourceByRef.get(id)?.status === "confirmed")) return [];
      const sources = check(refs, item.title, item.confirmed_evidence, item.interpretation, item.missing_evidence);
      if (!sources) return [];
      const basis = getBasis(sources);
      return {
        title: item.title,
        // A fact is only shown as one when a confirmed record stands behind it.
        confirmedEvidence: (basis === "confirmed" && item.confirmed_evidence) || null,
        interpretation:
          [basis === "confirmed" ? "" : item.confirmed_evidence, item.interpretation].filter(Boolean).join(" ") || null,
        missingEvidence: item.missing_evidence || null,
        basis,
        confidence: limitConfidence(item.confidence, basis),
        sourceIds: idsOf(sources),
      };
    }).slice(0, limit);

  const strengths = toConclusions(output.strengths, 5, true);
  const slowed = toConclusions(output.slowed, 4);
  const rootCauses = toConclusions(output.root_causes, 3);
  if (output.insufficient_evidence || (!strengths.length && !slowed.length)) {
    return insufficient("Insufficient evidence: this dataset doesn’t support a reliable career review yet.");
  }

  // Only records marked as lacking evidence belong here. Confirmed problems are not missing evidence.
  const isMissing = (id: string) => context.sourceByRef.get(id)?.status === "not_sufficiently_evidenced";
  const gaps = output.gaps
    .flatMap((gap) => {
      const sources = check(gap.evidence_ids.filter(isMissing), gap.topic, gap.why_it_matters);
      return sources ? { topic: gap.topic, whyItMatters: gap.why_it_matters, sourceIds: idsOf(sources) } : [];
    })
    .slice(0, 5);
  const priorities = output.priorities
    .flatMap((item) => {
      const sources = check(item.evidence_ids, item.title, item.reason, item.first_step, item.success_measure);
      if (!sources) return [];
      return {
        title: item.title,
        reason: item.reason,
        firstStep: item.first_step,
        successMeasure: item.success_measure,
        confidence: limitConfidence(item.confidence, getBasis(sources)),
        sourceIds: idsOf(sources),
      };
    })
    .slice(0, MAX_PRIORITIES);
  const plan = output.plan.slice(0, MAX_WEEKS).flatMap((week, index) => {
    const actions = week.actions.slice(0, 3).flatMap((item) => {
      const sources = check(item.evidence_ids, item.action, item.done_when);
      return sources ? { action: item.action, doneWhen: item.done_when, sourceIds: idsOf(sources) } : [];
    });
    return actions.length && isPublicSafe(week.focus) ? { week: index + 1, focus: week.focus, actions } : [];
  });

  const { text, evidence_ids: headlineIds } = output.headline;
  const headline = text && check(headlineIds, text) ? text : null;
  return {
    status: "ok",
    data: {
      headline,
      strengths,
      slowed,
      rootCauses,
      gaps,
      priorities,
      plan,
      limitations: (isPublicSafe(output.limitations) && output.limitations) || null,
      sources: [...cited.values()].sort((a, b) => a.sourceId.localeCompare(b.sourceId, "en", { numeric: true })),
    },
  };
}
