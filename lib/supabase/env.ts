// Responsibility: the public Supabase settings, shared by the browser, server and middleware clients.

/** Returns null when the app is not set up yet. Never add a secret key here: browsers load this file. */
export function getSupabaseEnv(): { url: string; publishableKey: string } | null {
  // These must be written out in full: Next.js inlines NEXT_PUBLIC_ variables at build time.
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  return url && publishableKey ? { url, publishableKey } : null;
}
