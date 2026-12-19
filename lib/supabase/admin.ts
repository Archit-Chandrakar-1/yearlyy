// Responsibility: service-role Supabase client for route handlers. It BYPASSES row level
// security, so call assertProjectOwner (lib/ownership.ts) before using it on private data.
import "server-only";
import { createClient } from "@supabase/supabase-js";
import { missingSetting } from "@/lib/api-response";

export function createAdminSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) {
    throw missingSetting(
      url ? "SUPABASE_SERVICE_ROLE_KEY" : "NEXT_PUBLIC_SUPABASE_URL",
      "The database is not set up on this server yet",
    );
  }
  return createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
