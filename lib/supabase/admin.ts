// Responsibility: service-role Supabase client. It BYPASSES row level security, so it must never
// be used for a user's private data: use createServerSupabaseClient (lib/supabase/server.ts).
// Unused until published reviews can be opened by people who are not logged in.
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
