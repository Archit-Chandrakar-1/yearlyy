// Responsibility: browser Supabase client, using the publishable key only. Used for signing up,
// logging in and logging out. It keeps the session in cookies, so the server can read it.
// Project data is read and written through /api routes.
import { createBrowserClient } from "@supabase/ssr";
import { getSupabaseEnv } from "@/lib/supabase/env";

export function createBrowserSupabaseClient() {
  const env = getSupabaseEnv();
  if (!env) throw new Error("Supabase public environment variables are not set");
  return createBrowserClient(env.url, env.publishableKey);
}
