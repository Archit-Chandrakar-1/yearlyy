// Responsibility: project persistence. Callers must check ownership before deleteProject.
import "server-only";
import { createOwnerToken } from "@/lib/ownership";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import type { Project } from "@/lib/types";
import type { CreateProjectInput } from "@/lib/validators/project";

/** Creates a project and returns its owner token, which cannot be recovered later. */
export async function createProject(
  input: CreateProjectInput,
): Promise<{ project: Project; ownerToken: string }> {
  const supabase = createAdminSupabaseClient();
  const { token, tokenHash } = createOwnerToken();

  // Named columns, so owner_token_hash can never end up in a response.
  const { data: row, error } = await supabase
    .from("projects")
    .insert({ ...input, owner_token_hash: tokenHash })
    .select("id, title, year, focus, goals, status, created_at, updated_at")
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

  return {
    ownerToken: token,
    project: {
      id: row.id,
      title: row.title,
      year: row.year,
      focus: row.focus,
      goals: row.goals,
      status: row.status,
      shareId: review.share_id,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    },
  };
}

/**
 * Permanently deletes a project. Every related table references it with ON DELETE CASCADE, so
 * sources, records, insights, evidence, chat, plans and the shared review go with it.
 */
export async function deleteProject(projectId: string): Promise<void> {
  const { error } = await createAdminSupabaseClient().from("projects").delete().eq("id", projectId);
  if (error) throw error;
}
