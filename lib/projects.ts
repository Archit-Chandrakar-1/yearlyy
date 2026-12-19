// Responsibility: project persistence. Callers must check ownership before loading or deleting.
import "server-only";
import { createOwnerToken } from "@/lib/ownership";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import type { DataSource, Project } from "@/lib/types";
import type { CreateProjectInput } from "@/lib/validators/project";

// Named columns, so owner_token_hash can never end up in a response.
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

/** Creates a project and returns its owner token, which cannot be recovered later. */
export async function createProject(
  input: CreateProjectInput,
): Promise<{ project: Project; ownerToken: string }> {
  const supabase = createAdminSupabaseClient();
  const { token, tokenHash } = createOwnerToken();

  const { data: row, error } = await supabase
    .from("projects")
    .insert({ ...input, owner_token_hash: tokenHash })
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

  return { ownerToken: token, project: toProject(row, review.share_id) };
}

export async function getProject(projectId: string): Promise<{ project: Project; dataSources: DataSource[] }> {
  const supabase = createAdminSupabaseClient();
  const [project, review, sources] = await Promise.all([
    supabase.from("projects").select(PROJECT_COLUMNS).eq("id", projectId).single(),
    supabase.from("shared_reviews").select("share_id").eq("project_id", projectId).single(),
    supabase
      .from("data_sources")
      .select("id, kind, format, file_name, record_count, created_at")
      .eq("project_id", projectId)
      .order("created_at"),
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
  };
}

/**
 * Permanently deletes a project. Every related table references it with ON DELETE CASCADE, so
 * sources, records, insights, evidence, consent, chat, plans and the shared review go with it.
 */
export async function deleteProject(projectId: string): Promise<void> {
  const { error } = await createAdminSupabaseClient().from("projects").delete().eq("id", projectId);
  if (error) throw error;
}
