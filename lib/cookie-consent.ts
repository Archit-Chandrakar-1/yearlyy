// Responsibility: the visitor's cookie choice: its format, and reading and saving it in the browser.
// Nothing optional may run unless the matching value here is true.
import { COOKIE_POLICY_VERSION } from "@/lib/constants";

const COOKIE_NAME = "yearlyy_cookie_consent";
const MAX_AGE_SECONDS = 180 * 24 * 60 * 60;

export interface CookieChoice {
  analytics: boolean;
  optional: boolean;
}

export interface CookieConsent extends CookieChoice {
  version: string;
  /** When the choice was made, as an ISO timestamp. */
  decidedAt: string;
}

/** Reads a choice from a cookie header. Anything missing, damaged or out of date counts as no choice. */
export function parseCookieConsent(cookies: string): CookieConsent | null {
  const value = cookies.split("; ").find((cookie) => cookie.startsWith(`${COOKIE_NAME}=`))?.slice(COOKIE_NAME.length + 1);
  if (!value) return null;
  try {
    const { version, analytics, optional, decidedAt } = JSON.parse(decodeURIComponent(value)) as Partial<CookieConsent>;
    if (version !== COOKIE_POLICY_VERSION || typeof decidedAt !== "string") return null;
    return { version, analytics: analytics === true, optional: optional === true, decidedAt };
  } catch {
    return null;
  }
}

export function serializeCookieConsent({ analytics, optional }: CookieChoice, now: Date, isSecure: boolean): string {
  const consent: CookieConsent = { version: COOKIE_POLICY_VERSION, analytics, optional, decidedAt: now.toISOString() };
  const value = encodeURIComponent(JSON.stringify(consent));
  return `${COOKIE_NAME}=${value}; Path=/; Max-Age=${MAX_AGE_SECONDS}; SameSite=Lax${isSecure ? "; Secure" : ""}`;
}

export const readCookieConsent = () => parseCookieConsent(document.cookie);

export function saveCookieConsent(choice: CookieChoice): void {
  document.cookie = serializeCookieConsent(choice, new Date(), window.location.protocol === "https:");
}

/** Sent by the footer's Cookie Settings button to open the banner again. */
export const OPEN_COOKIE_SETTINGS = "yearlyy:open-cookie-settings";
