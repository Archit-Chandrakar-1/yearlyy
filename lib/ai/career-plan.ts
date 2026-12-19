// Responsibility: writes career plan actions from confirmed insights only, and rejects any that are
// not tied to a confirmed insight and its evidence, add invented details, or are unsafe to show.
import "server-only";
import { hasInventedDetails } from "@/lib/ai/fact-check";
import { generateStructured } from "@/lib/ai/gemini";
import type { Grounded } from "@/lib/ai/grounded";
import { buildCareerPlanPrompt } from "@/lib/ai/prompts";
import { redactIdentifiers } from "@/lib/ai/redact";
import { isPublicSafe } from "@/lib/ai/safety";
import { careerPlanOutputSchema } from "@/lib/ai/schemas";
import { HORIZON_DAYS, PLAN_HORIZONS } from "@/lib/constants";
import type { CareerAction, CareerReview, CareerSource, PlanHorizon } from "@/lib/types";

const MAX_PLAN_TOKENS = 4096;
const MAX_TITLE = 120;

export const addDays = (isoDate: string, days: number): string =>
  new Date(Date.parse(`${isoDate}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

interface ConfirmedInsight {
  title: string;
  fact: string;
  kind: string;
  sources: CareerSource[];
}

/** Conclusions resting on confirmed records, with only those records as their evidence. */
export function getConfirmedInsights(review: CareerReview): ConfirmedInsight[] {
  const confirmed = new Map(
    review.sources.filter(({ status }) => status === "confirmed").map((source) => [source.sourceId, source]),
  );
  const sections = [
    ["strength", review.strengths],
    ["progress slowed", review.slowed],
    ["root cause", review.rootCauses],
  ] as const;
  return sections.flatMap(([kind, conclusions]) =>
    conclusions.flatMap(({ title, confirmedEvidence, basis, sourceIds }) => {
      const sources = sourceIds.flatMap((id) => confirmed.get(id) ?? []);
      return basis === "confirmed" && confirmedEvidence && sources.length
        ? { title, fact: confirmedEvidence, kind, sources }
        : [];
    }),
  );
}

interface PlanRequest {
  insights: ConfirmedInsight[];
  /** How many new actions each priority level has room for. */
  counts: Partial<Record<PlanHorizon, number>>;
  avoid: string[];
  startDate: string;
}

export async function generateCareerActions({
  insights,
  counts,
  avoid,
  startDate,
}: PlanRequest): Promise<Grounded<CareerAction[]>> {
  const insufficient = {
    status: "insufficient" as const,
    message: "Insufficient evidence: your confirmed insights don’t support a reliable action here yet.",
  };
  if (!insights.length) return insufficient;

  // Short references stand in for record IDs, which are never sent.
  const sources = [...new Map(insights.flatMap((item) => item.sources).map((source) => [source.sourceId, source])).values()];
  const refById = new Map(sources.map(({ sourceId }, index) => [sourceId, `r${index + 1}`]));
  const sourceByRef = new Map(sources.map((source, index) => [`r${index + 1}`, source]));
  const insightByRef = new Map(insights.map((insight, index) => [`i${index + 1}`, insight]));
  const records = sources.map(({ sourceId, observation, evidence }) => ({ ref: refById.get(sourceId), observation, evidence }));
  const listed = [...insightByRef].map(([ref, { title, fact, kind, sources: cited }]) => ({
    ref,
    kind,
    title,
    fact,
    evidence: cited.map(({ sourceId }) => refById.get(sourceId)),
  }));

  const output = await generateStructured(
    buildCareerPlanPrompt({ insights: listed, records, counts, avoid: avoid.map((title) => redactIdentifiers(title)) }),
    careerPlanOutputSchema,
    MAX_PLAN_TOKENS,
  );
  if (output.insufficient_evidence) return insufficient;

  const room = { ...counts };
  const repeated = new Set(avoid.map((title) => title.toLowerCase()));
  const actions = output.actions.flatMap((item): CareerAction[] => {
    const insight = insightByRef.get(item.related_insight);
    // Evidence has to belong to the insight the action claims to come from.
    const cited = [...new Set(item.evidence_ids)].flatMap((ref) => sourceByRef.get(ref) ?? []);
    const supporting = cited.filter((source) => insight?.sources.includes(source));
    if (!insight || !supporting.length || !room[item.priority]) return [];
    if (repeated.has(item.title.toLowerCase())) return [];

    const goals = [item.title, item.expected_outcome, item.completion_criteria];
    const facts = JSON.stringify([insight.title, insight.fact, supporting]);
    // A word is not a name if the same action also uses it in lower case.
    const ordinary = [...goals, item.why_it_matters].join(" ").match(/(?<!\p{L})\p{Ll}\p{L}*/gu) ?? [];
    const text = `${facts} ${ordinary.join(" ")}`;
    const isInvented =
      hasInventedDetails(item.why_it_matters, { text }) ||
      goals.some((goal) => hasInventedDetails(goal, { text, allowsNewNumbers: true }));
    if (isInvented || !isPublicSafe(item.why_it_matters, ...goals)) return [];

    room[item.priority]! -= 1;
    repeated.add(item.title.toLowerCase());
    const [first, last] = HORIZON_DAYS[item.priority];
    return [
      {
        id: crypto.randomUUID(),
        title: item.title.slice(0, MAX_TITLE),
        whyItMatters: item.why_it_matters,
        relatedInsight: insight.title,
        expectedOutcome: item.expected_outcome,
        completionCriteria: item.completion_criteria,
        priority: item.priority,
        targetDate: addDays(startDate, Math.min(Math.max(item.days_from_start, first), last)),
        isComplete: false,
        isEdited: false,
        sources: supporting,
      },
    ];
  });
  return actions.length ? { status: "ok", data: sortActions(actions) } : insufficient;
}

/** By priority level, then by date. */
export const sortActions = (actions: CareerAction[]): CareerAction[] =>
  [...actions].sort(
    (a, b) =>
      PLAN_HORIZONS.indexOf(a.priority) - PLAN_HORIZONS.indexOf(b.priority) ||
      a.targetDate.localeCompare(b.targetDate),
  );
