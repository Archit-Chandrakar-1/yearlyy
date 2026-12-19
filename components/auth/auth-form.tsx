"use client";
// Responsibility: email and password form, shared by the login and signup pages.
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { AgeCheckbox } from "@/components/auth/age-checkbox";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ErrorNotice } from "@/components/ui/error-notice";
import { Input } from "@/components/ui/input";
import { AGE_REQUIRED_MESSAGE, getAuthErrorMessage } from "@/lib/auth-errors";
import { signUpAdult } from "@/lib/sign-up";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";

const MIN_PASSWORD_LENGTH = 8;
const LABEL = "mb-2 block font-medium";
const LINK = "font-medium text-dark underline underline-offset-4";

const TEXT = {
  login: { submit: "Log in", busy: "Logging in…" },
  signup: { submit: "Create account", busy: "Creating your account…" },
};

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [isAdult, setIsAdult] = useState(false);
  const isSignup = mode === "signup";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSignup && !isAdult) return setError(AGE_REQUIRED_MESSAGE);
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email")).trim();
    const password = String(form.get("password"));
    setIsBusy(true);
    setError(null);
    try {
      const { auth } = createBrowserSupabaseClient();
      const { data, error: failure } = isSignup
        ? await signUpAdult(auth, { email, password, isAdult, origin: window.location.origin })
        : await auth.signInWithPassword({ email, password });
      if (failure) throw failure;
      if (data.session) {
        // A full page load, so nothing fetched before logging in is reused. The form stays busy.
        window.location.replace("/dashboard");
        return;
      }
      // There is no session until the email is confirmed.
      setSentTo(email);
    } catch (failure) {
      setError(getAuthErrorMessage(failure));
    }
    setIsBusy(false);
  }

  if (sentTo) {
    return (
      <Card role="status">
        <h2 className="text-2xl font-semibold tracking-tight">Check your email</h2>
        <p className="mt-2 break-words text-dark/75">
          Open the link sent to <strong className="font-semibold text-dark">{sentTo}</strong> to finish creating your
          account. If you already have one, no email is sent: <Link href="/login" className={LINK}>log in</Link> instead.
        </p>
      </Card>
    );
  }

  return (
    // POST, so a submit before the page is ready can never put the password in the URL.
    <form method="post" onSubmit={handleSubmit} aria-busy={isBusy} className="space-y-6">
      <div>
        <label htmlFor="email" className={LABEL}>
          Email
        </label>
        <Input id="email" name="email" type="email" autoComplete="email" required />
      </div>
      <div>
        <label htmlFor="password" className={LABEL}>
          Password
        </label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete={isSignup ? "new-password" : "current-password"}
          required
          minLength={isSignup ? MIN_PASSWORD_LENGTH : undefined}
          aria-describedby={isSignup ? "password-hint" : undefined}
        />
        {isSignup && (
          <p id="password-hint" className="mt-2 text-sm text-dark/70">
            At least {MIN_PASSWORD_LENGTH} characters
          </p>
        )}
      </div>
      {isSignup && <AgeCheckbox isChecked={isAdult} onChange={setIsAdult} />}
      {error && <ErrorNotice message={error} />}
      <Button type="submit" disabled={isBusy} className="w-full">
        {isBusy ? TEXT[mode].busy : TEXT[mode].submit}
      </Button>
      <p className="text-dark/75">
        {isSignup ? "Already have an account? " : "New to yearlyy? "}
        <Link href={isSignup ? "/login" : "/signup"} className={LINK}>
          {isSignup ? "Log in" : "Create an account"}
        </Link>
      </p>
    </form>
  );
}
