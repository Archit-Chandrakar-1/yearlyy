import { afterEach, describe, expect, it, vi } from "vitest";
import { COOKIE_POLICY_VERSION } from "@/lib/constants";
import { parseCookieConsent, serializeCookieConsent } from "@/lib/cookie-consent";
import { getPrivacyContact } from "@/lib/privacy-contact";

const NOW = new Date("2026-12-19T10:00:00Z");
const save = (analytics: boolean, optional: boolean) => serializeCookieConsent({ analytics, optional }, NOW, true);
const encode = (value: object) => `yearlyy_cookie_consent=${encodeURIComponent(JSON.stringify(value))}`;

describe("cookie consent", () => {
  it("stores the choice with its time and policy version", () => {
    const cookie = save(true, false);
    expect(cookie).toMatch(/Path=\/; Max-Age=\d+; SameSite=Lax; Secure$/);
    expect(parseCookieConsent(`other=1; ${cookie.split("; ")[0]}; last=2`)).toEqual({
      version: COOKIE_POLICY_VERSION,
      analytics: true,
      optional: false,
      decidedAt: NOW.toISOString(),
    });
  });

  it.each([
    ["no cookie", ""],
    ["a damaged cookie", "yearlyy_cookie_consent=%7Bbroken"],
    ["an older policy", encode({ version: "old", analytics: true, optional: true, decidedAt: NOW.toISOString() })],
    ["no timestamp", encode({ version: COOKIE_POLICY_VERSION, analytics: true })],
  ])("treats %s as no choice", (_name, cookies) => {
    expect(parseCookieConsent(cookies)).toBeNull();
  });

  it("never reads anything but true as consent", () => {
    const cookie = encode({ version: COOKIE_POLICY_VERSION, analytics: "true", optional: 1, decidedAt: NOW.toISOString() });
    expect(parseCookieConsent(cookie)).toMatchObject({ analytics: false, optional: false });
  });
});

describe("privacy contact", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("is never invented", () => {
    for (const value of ["", "not an email", "a@b.com?bcc=x@y.com"]) {
      vi.stubEnv("PRIVACY_CONTACT_EMAIL", value);
      expect(getPrivacyContact()).toBeNull();
    }
    vi.stubEnv("PRIVACY_CONTACT_EMAIL", " privacy@example.com ");
    expect(getPrivacyContact()).toBe("privacy@example.com");
  });
});
