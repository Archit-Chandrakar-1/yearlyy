// Responsibility: records and looks up consent to send a project's data to the AI provider.
import "server-only";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

type ConsentPurpose = "ai_analysis" | "ai_chat";

/** True only for the exact notice version, so changed wording needs fresh consent. */
export async function hasConsent(projectId: string, purpose: ConsentPurpose, version: string): Promise<boolean> {
  const { data, error } = await createAdminSupabaseClient()
    .from("consent_records")
    .select("id")
    .eq("project_id", projectId)
    .eq("purpose", purpose)
    .eq("version", version)
    .limit(1);
  if (error) throw error;
  return data.length > 0;
}

export async function recordConsent(projectId: string, purpose: ConsentPurpose, version: string): Promise<void> {
  const { error } = await createAdminSupabaseClient()
    .from("consent_records")
    .insert({ project_id: projectId, purpose, version });
  if (error) throw error;
}
