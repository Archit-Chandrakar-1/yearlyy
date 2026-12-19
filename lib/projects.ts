// Responsibility: project persistence. Callers must check ownership before loading or deleting one project.
import "server-only";
import { logDatabaseError } from "@/lib/api-response";
import type { Owner } from "@/lib/ownership";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { Coverage, DataSource, Project, ProjectSummary } from "@/lib/types";
import type { CreateProjectInput } from "@/lib/validators/project";

// Named columns, so internal ones can never end up in a response.
const PROJECT_COLUMNS = "id, title, year, focus, goals, status, created_at, updated_at";

interface ProjectRow {
  id: string;
  title: string;
  year: number;
  focus: Project["focus"];
  goals: string | null;
  status: Project["status"];
  created_at: string;
  updated_at: string;
}

const toProject = (row: ProjectRow, shareId: string): Project => ({
  id: row.id,
  title: row.title,
  year: row.year,
  focus: row.focus,
  goals: row.goals,
  status: row.status,
  shareId,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

/** The user's own projects, newest first. */
export async function listProjects(owner: Owner): Promise<ProjectSummary[]> {
  const { data, error } = await createServerSupabaseClient()
    .from("projects")
    .select("id, title, year")
    .eq("user_id", owner.userId)
    .order("created_at", { ascending: false });
  if (error) {
    logDatabaseError("projects.list", error);
    throw error;
  }
  return data;
}

export async function createProject(owner: Owner, input: CreateProjectInput): Promise<Project> {
  const supabase = createServerSupabaseClient();

  const { data: row, error } = await supabase
    .from("projects")
    .insert({ ...input, user_id: owner.userId })
    .select(PROJECT_COLUMNS)
    .single();
  if (error) throw error;

  const { data: review, error: reviewError } = await supabase
    .from("shared_reviews")
    .insert({ project_id: row.id })
    .select("share_id")
    .single();
  if (reviewError) {
    await supabase.from("projects").delete().eq("id", row.id);
    throw reviewError;
  }

  return toProject(row, review.share_id);
}

/** Null if it can't be worked out. It only guides the user, so it must never stop a project loading. */
async function getCoverage(projectId: string): Promise<Coverage | null> {
  const { data, error } = await createServerSupabaseClient().rpc("project_coverage", { target_project: projectId });
  if (error) {
    logDatabaseError("project_coverage", error);
    return null;
  }
  const rows = data as Array<{ month: string | null; entries: number }>;
  return {
    entriesByMonth: Object.fromEntries(rows.flatMap(({ month, entries }) => (month ? [[month, entries]] : []))),
    undated: rows.find(({ month }) => month === null)?.entries ?? 0,
  };
}

export async function getProject(
  projectId: string,
): Promise<{ project: Project; dataSources: DataSource[]; coverage: Coverage | null }> {
  const supabase = createServerSupabaseClient();
  const [project, review, sources, coverage] = await Promise.all([
    supabase.from("projects").select(PROJECT_COLUMNS).eq("id", projectId).single(),
    supabase.from("shared_reviews").select("share_id").eq("project_id", projectId).single(),
    supabase
      .from("data_sources")
      .select("id, kind, format, file_name, record_count, created_at")
      .eq("project_id", projectId)
      .order("created_at"),
    getCoverage(projectId),
  ]);
  if (project.error) throw project.error;
  if (review.error) throw review.error;
  if (sources.error) throw sources.error;

  return {
    project: toProject(project.data, review.data.share_id),
    dataSources: sources.data.map((row) => ({
      id: row.id,
      projectId,
      kind: row.kind,
      format: row.format,
      fileName: row.file_name,
      recordCount: row.record_count,
      createdAt: row.created_at,
    })),
    coverage,
  };
}

/**
 * Permanently deletes a project. Every related table references it with ON DELETE CASCADE, so
 * sources, records, insights, evidence, consent, chat, plans and the shared review go with it.
 */
export async function deleteProject(projectId: string): Promise<void> {
  const { error } = await createServerSupabaseClient().from("projects").delete().eq("id", projectId);
  if (error) throw error;
}
