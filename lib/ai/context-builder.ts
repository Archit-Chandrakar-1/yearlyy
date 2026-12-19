// Responsibility: turns a project's records or insights into the smallest context an AI task
// needs: relevant, limited to allowed fields, redacted, size-capped and labelled with source
// references. When there is too little evidence it says so instead of returning a context.
import "server-only";
import {
  ACTION_PLAN_POLICY,
  getLimits,
  MAX_FIELD_CHARACTERS,
  RECORD_POLICIES,
  type RecordPurpose,
} from "@/lib/ai/context-policy";
import type { DateRange, QuestionScope } from "@/lib/ai/question-scope";
import { findNames, redactIdentifiers } from "@/lib/ai/redact";
import type { DataSourceKind, Insight, NormalizedRecord } from "@/lib/types";

export type SourceRecord = Omit<NormalizedRecord, "metadata"> & { sourceKind: DataSourceKind };

export interface ContextItem {
  /** Short reference used in the prompt, such as "r1". Database IDs are never sent. */
  ref: string;
  fields: Record<string, string | number>;
}

export interface AiContext {
  items: ContextItem[];
  /** Maps each reference back to its database ID. */
  idByRef: Map<string, string>;
  characters: number;
  /** Relevant items found, which can be more than the number sent. */
  relevantCount: number;
}

export type ContextResult =
  | { status: "ready"; context: AiContext }
  | { status: "insufficient"; message: string };

function cleanValue(value: unknown, names: string[]): string | number | null {
  if (typeof value === "number") return value;
  if (typeof value !== "string" || !value.trim()) return null;
  // Redaction patterns slow down sharply on very long text, so bound the input first, at a word
  // boundary. The final cut comes after redaction so it cannot leave part of an identifier.
  const limit = MAX_FIELD_CHARACTERS * 4;
  const bounded = value.length > limit ? value.slice(0, value.lastIndexOf(" ", limit) + 1) : value;
  return redactIdentifiers(bounded, names).slice(0, MAX_FIELD_CHARACTERS) || null;
}

function toItem<Source extends object>(
  source: Source,
  fields: readonly (keyof Source & string)[],
  ref: string,
  names: string[],
): ContextItem {
  const entries = fields.flatMap((field) => {
    // Dates are already validated, and must not be mistaken for an identifier.
    const value = field === "occurredOn" ? source[field] : cleanValue(source[field], names);
    return value === null || value === undefined ? [] : [[field, value] as const];
  });
  return { ref, fields: Object.fromEntries(entries) as ContextItem["fields"] };
}

function toContext<Source extends { id: string }>(
  sources: Source[],
  fields: readonly (keyof Source & string)[],
  prefix: string,
  relevantCount: number,
  names: string[] = [],
): AiContext {
  const items = sources.map((source, index) => toItem(source, fields, `${prefix}${index + 1}`, names));
  return {
    items,
    idByRef: new Map(sources.map((source, index) => [`${prefix}${index + 1}`, source.id])),
    characters: JSON.stringify(items).length,
    relevantCount,
  };
}

/** Data the caller selected: a date range, and optionally only some kinds of source. */
export interface RecordFilter {
  dateRange: DateRange;
  kinds?: DataSourceKind[];
}

/** Undated records are kept, because the upload already limited the file to the review year. */
const matchesFilter = (record: SourceRecord, { dateRange, kinds }: RecordFilter) =>
  (record.occurredOn === null ||
    (record.occurredOn >= dateRange.from && record.occurredOn <= dateRange.to)) &&
  (!kinds?.length || kinds.includes(record.sourceKind));

/** Picks `count` entries spread evenly, so a long year is not cut off at its end. */
function sampleEvenly<Item>(items: Item[], count: number): Item[] {
  if (items.length <= count) return items;
  return Array.from({ length: count }, (_, index) => items[Math.floor((index * items.length) / count)]);
}

function countKeywordMatches(record: SourceRecord, stems: string[]): number {
  const words =
    `${record.title} ${record.description ?? ""} ${record.category ?? ""}`
      .toLowerCase()
      .match(/[\p{L}\p{N}]+/gu) ?? [];
  return stems.filter((stem) => words.some((word) => word.startsWith(stem))).length;
}

function selectRelevant(records: SourceRecord[], scope: QuestionScope): SourceRecord[] {
  const { dateRange, kinds, keywords } = scope;
  const inScope = records.filter(
    (record) =>
      (!dateRange ||
        (record.occurredOn !== null &&
          record.occurredOn >= dateRange.from &&
          record.occurredOn <= dateRange.to)) &&
      (kinds.length === 0 || kinds.includes(record.sourceKind)),
  );

  const stems = keywords.map((word) => word.replace(/(ing|ed|es|s)$/, "")).filter((stem) => stem.length > 2);
  const matches = inScope
    .map((record) => ({ record, score: countKeywordMatches(record, stems) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .map(({ record }) => record);
  if (matches.length) return matches;

  // A date or source kind narrows the data by itself. With neither, nothing is relevant, and
  // sending everything "just in case" is exactly what this module exists to prevent.
  return dateRange || kinds.length ? inScope : [];
}

/**
 * Drops entries already present in an earlier upload, which would look like extra evidence.
 * Repeats within one file are kept: two identical purchases in a day can both be real.
 */
function removeDuplicates(records: SourceRecord[]): SourceRecord[] {
  const firstSource = new Map<string, string>();
  return records.filter((record) => {
    const key = JSON.stringify([record.occurredOn, record.title, record.description, record.amount]);
    const source = firstSource.get(key) ?? record.dataSourceId;
    firstSource.set(key, source);
    return source === record.dataSourceId;
  });
}

const insufficient = (message: string): ContextResult => ({ status: "insufficient", message });

/** `records` must already be limited to one project: see lib/ai/context-source.ts. */
export function buildRecordContext(
  purpose: RecordPurpose,
  records: SourceRecord[],
  scope?: QuestionScope,
  filter?: RecordFilter,
): ContextResult {
  const policy = RECORD_POLICIES[purpose];
  const { maxRecords, maxCharacters } = getLimits(policy);
  const unique = removeDuplicates(filter ? records.filter((record) => matchesFilter(record, filter)) : records);
  const relevant = scope ? selectRelevant(unique, scope) : unique;

  const months = new Set(relevant.flatMap((record) => record.occurredOn?.slice(0, 7) ?? []));
  if (relevant.length < policy.minRecords || months.size < policy.minMonths) {
    return insufficient(
      scope
        ? "Your uploaded data has nothing that clearly matches this question. Try naming a month or topic, or upload more data."
        : `There is not enough data for a reliable review. Upload at least ${policy.minRecords} records covering ${policy.minMonths} different months.`,
    );
  }

  // Scoped records are ranked, so keep the best. Unscoped ones are sampled across the year.
  const pick = (count: number) => (scope ? relevant.slice(0, count) : sampleEvenly(relevant, count));
  let count = Math.min(relevant.length, maxRecords);
  // Found across the selection, so a name introduced in one record is hidden in all of them.
  const names = findNames(pick(count).flatMap(({ title, description }) => [title, description ?? ""]));
  let context = toContext(pick(count), policy.fields, "r", relevant.length, names);
  while (context.characters > maxCharacters && count > 1) {
    count = Math.max(1, Math.min(count - 1, Math.floor((count * maxCharacters) / context.characters)));
    context = toContext(pick(count), policy.fields, "r", relevant.length, names);
  }
  return { status: "ready", context };
}

export function buildActionPlanContext(insights: Insight[]): ContextResult {
  const supported = insights.filter((insight) => insight.evidence.length > 0);
  if (supported.length < ACTION_PLAN_POLICY.minInsights) {
    return insufficient("There are no evidence-backed insights yet. Run the analysis first.");
  }
  const chosen = [...supported]
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, ACTION_PLAN_POLICY.maxInsights);
  return {
    status: "ready",
    context: toContext(chosen, ACTION_PLAN_POLICY.fields, "i", supported.length),
  };
}
