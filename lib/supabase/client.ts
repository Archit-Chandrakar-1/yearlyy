// Responsibility: browser Supabase client, using the publishable key only.
// Unused until Supabase Auth is added. Row level security gives that key no table access,
// so the browser reads and writes project data through /api routes.
import { createClient } from "@supabase/supabase-js";

export function createBrowserSupabaseClient() {
  // These must be written out in full: Next.js inlines NEXT_PUBLIC_ variables at build time.
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !publishableKey) throw new Error("Supabase public environment variables are not set");
  return createClient(url, publishableKey);
}
