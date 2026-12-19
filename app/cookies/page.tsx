// Responsibility: cookie policy. Update COOKIE_POLICY_VERSION in lib/constants.ts when it changes.
import type { Metadata } from "next";
import { CookieSettingsButton } from "@/components/cookies/cookie-settings-button";
import { LegalPage, LegalSection } from "@/components/legal/legal-page";
import { secondaryButtonStyles } from "@/components/ui/button";
import { COOKIE_POLICY_VERSION } from "@/lib/constants";

export const metadata: Metadata = { title: "Cookie Policy" };

const COOKIES = [
  { name: "sb-…-auth-token", setBy: "yearlyy, for Supabase", purpose: "Keeps you logged in. May be split into several parts.", lasts: "Until you log out, or up to 400 days" },
  { name: "sb-…-auth-token-code-verifier", setBy: "yearlyy, for Supabase", purpose: "Protects the link that confirms a new account.", lasts: "Until the link is used, or up to 400 days" },
  { name: "yearlyy_cookie_consent", setBy: "yearlyy", purpose: "Remembers your cookie choice and when you made it.", lasts: "180 days" },
  { name: "__cf_bm", setBy: "Supabase’s network (Cloudflare)", purpose: "Security: tells people from bots. Your browser may not store it.", lasts: "30 minutes" },
];

export default function CookiesPage() {
  return (
    <LegalPage title="Cookie Policy" version={COOKIE_POLICY_VERSION}>
      <LegalSection title="Only necessary cookies">
        <p>
          <strong>yearlyy currently uses only necessary authentication and security cookies</strong>, and one that remembers
          your cookie choice. It uses no analytics or advertising cookies. Necessary cookies are always on, because you
          cannot log in safely without them.
        </p>
      </LegalSection>
      <LegalSection title="The cookies we use">
        <ul className="space-y-4">
          {COOKIES.map(({ name, setBy, purpose, lasts }) => (
            <li key={name} className="rounded-2xl border border-subtle bg-light p-5">
              <h3 className="break-all font-mono font-semibold">{name}</h3>
              <p className="mt-2">{purpose}</p>
              <p className="mt-2 text-sm text-dark/75">
                Set by {setBy}. Lasts: {lasts}.
              </p>
            </li>
          ))}
        </ul>
      </LegalSection>
      <LegalSection title="Optional cookies">
        <p>
          If we add analytics or other optional cookies, they stay off until you allow them, and we ask for your choice
          again. You can change your mind at any time, here or from the bottom of most pages.
        </p>
        <CookieSettingsButton className={secondaryButtonStyles} />
      </LegalSection>
    </LegalPage>
  );
}
