"use client";
// Responsibility: opens the cookie choices again.
import { OPEN_COOKIE_SETTINGS } from "@/lib/cookie-consent";

export function CookieSettingsButton({ className }: { className?: string }) {
  return (
    <button type="button" onClick={() => window.dispatchEvent(new Event(OPEN_COOKIE_SETTINGS))} className={className}>
      Cookie Settings
    </button>
  );
}
