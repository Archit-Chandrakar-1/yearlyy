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
  /** People's names hidden in this context, so they can be hidden in the question as well. */
  names: string[];
  /** Totals over every relevant record, worked out here because models add up unreliably. */
  totals: ContextTotals | null;
}

export interface ContextTotals {
  entriesByMonth: Record<string, number>;
  spending?: Array<{ group: string; currency: string; total: number; entries: number }>;
}

export interface ActionPlanContext extends AiContext {
  insights: Array<{ type: string; title: string; fact: string; interpretation?: string; evidence: string[] }>;
}

export type ContextResult<Context = AiContext> =
  | { status: "ready"; context: Context }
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
    names,
    totals: null,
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

interface Selection {
  /** Best matches, most relevant first. */
  ranked: SourceRecord[];
  /** Also relevant, with none better than another, so these are sampled evenly. */
  unranked: SourceRecord[];
}

function selectRelevant(records: SourceRecord[], scope: QuestionScope): Selection {
  const { dateRange, kinds, keywords, isBroad } = scope;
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
  if (isBroad) {
    const matched = new Set(matches);
    return { ranked: matches, unranked: inScope.filter((record) => !matched.has(record)) };
  }
  if (matches.length) return { ranked: matches, unranked: [] };

  // A date or source kind narrows the data by itself. With neither, nothing is relevant, and
  // sending everything "just in case" is exactly what this module exists to prevent.
  if (!dateRange && !kinds.length) return { ranked: [], unranked: [] };
  // For money, the largest entries say the most.
  if (kinds.includes("expenses")) {
    const bySize = [...inScope].sort((a, b) => Math.abs(b.amount ?? 0) - Math.abs(a.amount ?? 0));
    return { ranked: bySize, unranked: [] };
  }
  return { ranked: [], unranked: inScope };
}

const MAX_SPENDING_GROUPS = 12;

function getTotals(records: SourceRecord[], includeSpending: boolean, names: string[]): ContextTotals {
  const entriesByMonth: Record<string, number> = {};
  const spending = new Map<string, { group: string; currency: string; total: number; entries: number }>();

  for (const { occurredOn, category, title, amount, currency } of records) {
    if (occurredOn) {
      const month = occurredOn.slice(0, 7);
      entriesByMonth[month] = (entriesByMonth[month] ?? 0) + 1;
    }
    if (!includeSpending || amount === null) continue;
    const group = String(cleanValue(category ?? title, names));
    const key = JSON.stringify([group, currency]);
    const row = spending.get(key) ?? { group, currency: currency ?? "unknown", total: 0, entries: 0 };
    spending.set(key, { ...row, total: row.total + amount, entries: row.entries + 1 });
  }

  if (!includeSpending) return { entriesByMonth };
  const largest = [...spending.values()]
    .sort((a, b) => Math.abs(b.total) - Math.abs(a.total))
    .slice(0, MAX_SPENDING_GROUPS)
    .map((row) => ({ ...row, total: Math.round(row.total * 100) / 100 }));
  return { entriesByMonth, spending: largest };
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

const insufficient = (message: string): ContextResult<never> => ({ status: "insufficient", message });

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
  const { ranked, unranked } = scope ? selectRelevant(unique, scope) : { ranked: [], unranked: unique };
  const relevant = [...ranked, ...unranked];

  const months = new Set(relevant.flatMap((record) => record.occurredOn?.slice(0, 7) ?? []));
  if (relevant.length < policy.minRecords || months.size < policy.minMonths) {
    return insufficient(
      scope
        ? "Your uploaded data has nothing that clearly matches this question. Try naming a month or topic, or upload more data."
        : `There is not enough data for a reliable review. Upload at least ${policy.minRecords} records covering ${policy.minMonths} different months.`,
    );
  }

  const pick = (count: number) => [
    ...ranked.slice(0, count),
    ...sampleEvenly(unranked, Math.max(0, count - ranked.length)),
  ];
  let count = Math.min(relevant.length, maxRecords);
  // Found across the selection, so a name introduced in one record is hidden in all of them.
  const names = findNames(pick(count).flatMap(({ title, description }) => [title, description ?? ""]));
  let context = toContext(pick(count), policy.fields, "r", relevant.length, names);
  while (context.characters > maxCharacters && count > 1) {
    count = Math.max(1, Math.min(count - 1, Math.floor((count * maxCharacters) / context.characters)));
    context = toContext(pick(count), policy.fields, "r", relevant.length, names);
  }
  if (scope) context.totals = getTotals(relevant, purpose === "chatMoney", names);
  return { status: "ready", context };
}

/** Most cited first: the model's own confidence varies too little to rank by. */
export const byStrength = (a: Insight, b: Insight) =>
  b.evidence.length - a.evidence.length || b.confidence - a.confidence;

/** `records` must be the project's own records that the insights cite. */
export function buildActionPlanContext(
  insights: Insight[],
  records: Omit<SourceRecord, "sourceKind">[],
): ContextResult<ActionPlanContext> {
  const { maxRecords, maxCharacters } = getLimits(ACTION_PLAN_POLICY);
  const recordById = new Map(records.map((record) => [record.id, record]));
  const ranked = [...insights].sort(byStrength).slice(0, ACTION_PLAN_POLICY.maxInsights);

  const build = (insightCount: number): ActionPlanContext => {
    const cited = ranked
      .slice(0, insightCount)
      .flatMap((insight) => insight.evidence.flatMap(({ recordId }) => recordById.get(recordId) ?? []));
    const chosen = [...new Set(cited)].slice(0, maxRecords);
    const names = findNames([
      ...chosen.flatMap(({ title, description }) => [title, description ?? ""]),
      ...ranked.flatMap(({ title, summary, interpretation }) => [title, summary, interpretation ?? ""]),
    ]);
    const context = toContext(chosen, ACTION_PLAN_POLICY.fields, "r", records.length, names);
    const refById = new Map([...context.idByRef].map(([ref, id]) => [id, ref]));
    const text = (value: string) => String(cleanValue(value, names) ?? "");

    const listed = ranked.slice(0, insightCount).flatMap((insight) => {
      const evidence = insight.evidence.flatMap(({ recordId }) => refById.get(recordId) ?? []);
      if (!evidence.length) return [];
      return {
        type: insight.type,
        title: text(insight.title),
        fact: text(insight.summary),
        ...(insight.interpretation && { interpretation: text(insight.interpretation) }),
        evidence,
      };
    });
    return { ...context, insights: listed, characters: context.characters + JSON.stringify(listed).length };
  };

  let count = ranked.length;
  let context = build(count);
  while (context.characters > maxCharacters && count > 1) {
    count -= 1;
    context = build(count);
  }
  if (context.insights.length < ACTION_PLAN_POLICY.minInsights) {
    return insufficient(
      "Insufficient evidence: there are too few evidence-backed insights for a useful plan. Add more data and run the analysis again.",
    );
  }
  return { status: "ready", context };
}
