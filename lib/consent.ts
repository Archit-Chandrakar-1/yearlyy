// Responsibility: records and looks up consent to send a project's data to the AI provider.
import "server-only";
import { ApiError } from "@/lib/api-response";
import { createServerSupabaseClient } from "@/lib/supabase/server";

type ConsentPurpose = "ai_analysis" | "ai_chat" | "ai_career";

/** True only for the exact notice version, so changed wording needs fresh consent. */
export async function hasConsent(projectId: string, purpose: ConsentPurpose, version: string): Promise<boolean> {
  const { data, error } = await createServerSupabaseClient()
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
  const { error } = await createServerSupabaseClient()
    .from("consent_records")
    .insert({ project_id: projectId, purpose, version });
  if (error) throw error;
}

/** Makes sure consent to the current notice is on record before any data leaves the server. */
export async function requireConsent(
  projectId: string,
  purpose: ConsentPurpose,
  version: string,
  isGivenNow: boolean,
): Promise<void> {
  if (await hasConsent(projectId, purpose, version)) return;
  if (!isGivenNow) throw new ApiError("VALIDATION_ERROR", "Agree to the notice first");
  await recordConsent(projectId, purpose, version);
}
