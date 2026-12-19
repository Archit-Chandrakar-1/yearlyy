// Responsibility: the only way to load records for AI use. It checks ownership, then filters by
// project in every query. The admin client bypasses row level security, so both steps matter.
import "server-only";
import {
  buildActionPlanContext,
  buildRecordContext,
  type ActionPlanContext,
  type AiContext,
  type ContextResult,
  type RecordFilter,
  type SourceRecord,
} from "@/lib/ai/context-builder";
import { MAX_CANDIDATE_RECORDS } from "@/lib/ai/context-policy";
import { scopeQuestion, toStems, type QuestionScope } from "@/lib/ai/question-scope";
import { assertProjectOwner, type Owner } from "@/lib/ownership";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { measure } from "@/lib/timing";
import type { DataSourceKind, Insight } from "@/lib/types";

// Supabase returns at most 1,000 rows per request by default.
const PAGE_SIZE = 1000;

// `metadata` is deliberately left out.
const RECORD_COLUMNS =
  "id, project_id, data_source_id, source_row, occurred_on, title, description, category, amount, currency";

interface RecordRow {
  id: string;
  project_id: string;
  data_source_id: string;
  source_row: number;
  occurred_on: string | null;
  title: string;
  description: string | null;
  category: string | null;
  amount: number | string | null;
  currency: string | null;
}

const toRecord = (row: RecordRow): Omit<SourceRecord, "sourceKind"> => ({
  id: row.id,
  projectId: row.project_id,
  dataSourceId: row.data_source_id,
  sourceRow: row.source_row,
  occurredOn: row.occurred_on,
  title: row.title,
  description: row.description,
  category: row.category,
  // Postgres numerics can arrive as text.
  amount: row.amount === null ? null : Number(row.amount),
  currency: row.currency,
});

const SEARCHED_COLUMNS = ["title", "description", "category"];

type LoadScope = Pick<QuestionScope, "kinds"> & Partial<QuestionScope>;

/**
 * With no date, kind or broad topic, only word matches can be relevant, so the database does that
 * search. Returns null when every record in scope is a candidate. It finds a little more than
 * selectRelevant (lib/ai/context-builder.ts) keeps, never less. Stems are letters and digits only.
 */
function getWordFilter({ keywords, dateRange, kinds, isBroad }: LoadScope): string[] | null {
  if (!keywords || dateRange || kinds.length || isBroad) return null;
  return toStems(keywords).flatMap((stem) => SEARCHED_COLUMNS.map((column) => `${column}.ilike.%${stem}%`));
}

async function loadRecords(projectId: string, scope: LoadScope): Promise<SourceRecord[]> {
  const wordFilter = getWordFilter(scope);
  if (wordFilter?.length === 0) return [];
  const supabase = createServerSupabaseClient();

  let sourceQuery = supabase.from("data_sources").select("id, kind").eq("project_id", projectId);
  if (scope.kinds.length) sourceQuery = sourceQuery.in("kind", scope.kinds);
  const { data: sources, error: sourceError } = await sourceQuery;
  if (sourceError) throw sourceError;
  if (!sources.length) return [];
  const kindById = new Map(sources.map((source) => [source.id as string, source.kind as DataSourceKind]));

  const records: SourceRecord[] = [];
  for (let from = 0; from < MAX_CANDIDATE_RECORDS; from += PAGE_SIZE) {
    let query = supabase
      .from("normalized_records")
      .select(RECORD_COLUMNS)
      .eq("project_id", projectId)
      .in("data_source_id", [...kindById.keys()]);
    if (wordFilter) query = query.or(wordFilter.join(","));
    if (scope.dateRange) {
      query = query.gte("occurred_on", scope.dateRange.from).lte("occurred_on", scope.dateRange.to);
    }
    const { data, error } = await query
      .order("occurred_on")
      .order("id")
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw error;

    for (const row of data) {
      records.push({ ...toRecord(row), sourceKind: kindById.get(row.data_source_id)! });
    }
    if (data.length < PAGE_SIZE) break;
  }
  return records;
}

const describeContext = (result: ContextResult<AiContext>) =>
  result.status === "ready"
    ? { records: result.context.items.length, contextCharacters: result.context.characters }
    : { records: 0, contextCharacters: 0 };

export async function prepareAnalysisContext(
  owner: Owner,
  projectId: string,
  filter: RecordFilter,
): Promise<ContextResult> {
  await assertProjectOwner(owner, projectId);
  return measure(
    "ai.context.analysis",
    async () => buildRecordContext("analysis", await loadRecords(projectId, { kinds: filter.kinds ?? [] }), undefined, filter),
    describeContext,
  );
}

export async function prepareChatContext(
  owner: Owner,
  projectId: string,
  question: string,
  year: number,
): Promise<ContextResult> {
  await assertProjectOwner(owner, projectId);
  const scope = scopeQuestion(question, year);
  const purpose = scope.kinds.includes("expenses") ? "chatMoney" : scope.isBroad ? "chatBroad" : "chat";
  return measure(
    "ai.context.chat",
    async () => buildRecordContext(purpose, await loadRecords(projectId, scope), scope),
    describeContext,
  );
}

/** Loads only the records that the project's validated insights cite. */
export async function prepareActionPlanContext(
  owner: Owner,
  projectId: string,
  insights: Insight[],
): Promise<ContextResult<ActionPlanContext>> {
  await assertProjectOwner(owner, projectId);
  const citedIds = [...new Set(insights.flatMap(({ evidence }) => evidence.map(({ recordId }) => recordId)))];
  return measure(
    "ai.context.action_plan",
    async () => {
      const { data, error } = await createServerSupabaseClient()
        .from("normalized_records")
        .select(RECORD_COLUMNS)
        .eq("project_id", projectId)
        .in("id", citedIds);
      if (error) throw error;
      return buildActionPlanContext(insights, data.map(toRecord));
    },
    describeContext,
  );
}
