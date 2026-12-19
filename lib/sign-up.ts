// Responsibility: creates an account, only for someone who confirmed they are 18 or older. The
// database repeats this check (supabase/migrations/005_age_confirmation.sql).
import type { SupabaseClient } from "@supabase/supabase-js";
import { PRIVACY_NOTICE_VERSION, TERMS_VERSION } from "@/lib/constants";

interface SignUpInput {
  email: string;
  password: string;
  isAdult: boolean;
  origin: string;
}

export async function signUpAdult(
  auth: Pick<SupabaseClient["auth"], "signUp">,
  { email, password, isAdult, origin }: SignUpInput,
) {
  if (!isAdult) throw new Error("Age not confirmed");
  return auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${origin}/auth/callback`,
      // The database copies these into age_confirmations and adds the time.
      data: { age_confirmed: true, privacy_notice_version: PRIVACY_NOTICE_VERSION, terms_version: TERMS_VERSION },
    },
  });
}
