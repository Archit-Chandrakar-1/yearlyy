// Responsibility: server Supabase client that acts as the logged-in user. It reads the session
// from cookies, so row level security limits every query to rows owned by auth.uid().
import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { missingSetting } from "@/lib/api-response";
import { getSupabaseEnv } from "@/lib/supabase/env";

export function createServerSupabaseClient() {
  const env = getSupabaseEnv();
  if (!env) {
    throw missingSetting("NEXT_PUBLIC_SUPABASE_URL or _PUBLISHABLE_KEY", "The database is not set up on this server yet");
  }
  return createServerClient(env.url, env.publishableKey, {
    cookies: {
      getAll: async () => (await cookies()).getAll(),
      setAll: async (changes) => {
        const store = await cookies();
        try {
          for (const { name, value, options } of changes) store.set(name, value, options);
        } catch {
          // Server Components cannot set cookies. The middleware has already refreshed the session.
        }
      },
    },
  });
}
