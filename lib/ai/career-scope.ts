// Responsibility: picks the career records that bear on a question, best matches first, so the
// rest of the dataset is never sent. Deliberately simple and deterministic: no AI call.
import "server-only";
import type { CareerRecord } from "@/lib/ai/career-review";
import { countWordMatches, getKeywords, toStems } from "@/lib/ai/question-scope";
import type { CareerCategory } from "@/lib/types";

// What a question is after, and the kinds of record that can answer it.
const TOPICS: Array<[RegExp, CareerCategory[]]> = [
  [/^(achiev\w*|accomplish\w*|strengths?|strong\w*|best|proud\w*|wins?|success\w*|highlights?)$/, ["strength"]],
  [/^(slow\w*|stall\w*|stuck|difficult\w*|hard\w*|struggl\w*|gaps?|weak\w*|missing|lack\w*)$/, ["gap", "synthesis"]],
  [/^(why|causes?|caused|reasons?|root|unable|prevent\w*|demonstrat\w*)$/, ["synthesis", "gap"]],
  [/^(skills?|priorit\w*|improv\w*|develop\w*|focus\w*|learn\w*)$/, ["gap", "action"]],
  [/^(next|plan\w*|days?|weeks?|steps?|actions?|start)$/, ["action", "synthesis"]],
];
const TOPIC_WEIGHT = 2;

export function selectCareerRecords(question: string, records: CareerRecord[]): CareerRecord[] {
  const words = question.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  const topics = TOPICS.filter(([pattern]) => words.some((word) => pattern.test(word)));
  const categories = new Set<string>(topics.flatMap(([, matching]) => matching));
  const stems = toStems(getKeywords(words).filter((word) => !TOPICS.some(([pattern]) => pattern.test(word))));

  return records
    .map((record) => {
      const { signalType, careerImpact, rootCause, recommendedAction } = record.metadata;
      const text = [record.observation, record.evidence, signalType.replace(/_/g, " "), careerImpact, rootCause.replace(/_/g, " "), recommendedAction].join(" ");
      const isOnTopic = categories.has(record.category ?? "");
      return { record, score: (isOnTopic ? TOPIC_WEIGHT : 0) + countWordMatches(text, stems) };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .map(({ record }) => record);
}
