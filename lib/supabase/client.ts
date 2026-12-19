// Responsibility: browser Supabase client, using the public anon key only.
// Unused until Supabase Auth is added. Row level security gives the anon key no table access,
// so the browser reads and writes project data through /api routes.
import { createClient } from "@supabase/supabase-js";

export function createBrowserSupabaseClient() {
  // These must be written out in full: Next.js inlines NEXT_PUBLIC_ variables at build time.
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) throw new Error("Supabase public environment variables are not set");
  return createClient(url, anonKey);
}
