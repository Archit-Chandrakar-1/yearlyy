"use client";
// Responsibility: asks a logged-in user to confirm their age, and logs out anyone under 18.
import { useState, type FormEvent } from "react";
import { AgeCheckbox } from "@/components/auth/age-checkbox";
import { Button } from "@/components/ui/button";
import { ErrorNotice } from "@/components/ui/error-notice";
import { apiRequest, toErrorDetails } from "@/lib/api-client";
import { PRIVACY_NOTICE_VERSION, TERMS_VERSION } from "@/lib/constants";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";

export function AgeGate() {
  const [isAdult, setIsAdult] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm(event: FormEvent) {
    event.preventDefault();
    if (!isAdult) return;
    setIsBusy(true);
    setError(null);
    try {
      await apiRequest("/api/age-confirmation", {
        method: "POST",
        body: { ageConfirmed: true, privacyNoticeVersion: PRIVACY_NOTICE_VERSION, termsVersion: TERMS_VERSION },
      });
      window.location.replace("/dashboard");
    } catch (failure) {
      setError(toErrorDetails(failure).message);
      setIsBusy(false);
    }
  }

  async function decline() {
    setIsBusy(true);
    // Nothing is stored about this answer. If logging out fails, the account still has no access.
    await createBrowserSupabaseClient().auth.signOut({ scope: "local" }).catch(() => undefined);
    window.location.replace("/login?age=under-18");
  }

  return (
    <form method="post" onSubmit={confirm} aria-busy={isBusy} className="space-y-6">
      <AgeCheckbox isChecked={isAdult} onChange={setIsAdult} />
      {error && <ErrorNotice message={error} />}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={isBusy || !isAdult}>
          {isBusy ? "Saving…" : "Continue"}
        </Button>
        <Button variant="secondary" onClick={decline} disabled={isBusy}>
          I am under 18
        </Button>
      </div>
    </form>
  );
}
