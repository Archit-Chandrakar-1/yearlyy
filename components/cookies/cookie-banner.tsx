"use client";
// Responsibility: asks for a cookie choice once, and again when Cookie Settings is opened.
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  OPEN_COOKIE_SETTINGS,
  readCookieConsent,
  saveCookieConsent,
  type CookieChoice,
} from "@/lib/cookie-consent";

const NOTHING: CookieChoice = { analytics: false, optional: false };

const CATEGORIES = [
  { key: "analytics", label: "Analytics cookies", description: "Would measure how yearlyy is used. None are used today." },
  { key: "optional", label: "Other optional cookies", description: "Would add extras, such as remembered preferences. None are used today." },
] as const;

export function CookieBanner() {
  const [isOpen, setIsOpen] = useState(false);
  const [isCustomising, setIsCustomising] = useState(false);
  const [choice, setChoice] = useState(NOTHING);
  const headingRef = useRef<HTMLHeadingElement>(null);
  /** Set only when the visitor opened the settings, so focus can go back there afterwards. */
  const openerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!readCookieConsent()) setIsOpen(true);
    const reopen = () => {
      openerRef.current = document.activeElement as HTMLElement | null;
      setChoice(readCookieConsent() ?? NOTHING);
      setIsCustomising(true);
      setIsOpen(true);
      // The banner may already be open, so focus it here and not only when it appears.
      requestAnimationFrame(() => headingRef.current?.focus());
    };
    window.addEventListener(OPEN_COOKIE_SETTINGS, reopen);
    return () => window.removeEventListener(OPEN_COOKIE_SETTINGS, reopen);
  }, []);

  function save(next: CookieChoice) {
    saveCookieConsent(next);
    setIsOpen(false);
    setIsCustomising(false);
    openerRef.current?.focus();
    openerRef.current = null;
  }

  if (!isOpen) return null;
  return (
    <section
      aria-labelledby="cookie-title"
      className="fixed inset-x-3 bottom-3 z-20 mx-auto max-h-[85dvh] max-w-3xl overflow-y-auto rounded-card border border-dark/25 bg-light p-5 shadow-2xl sm:p-7"
    >
      <h2 id="cookie-title" ref={headingRef} tabIndex={-1} className="text-xl font-semibold tracking-tight">
        Cookies on yearlyy
      </h2>
      <p className="mt-2 text-dark/80">
        Today yearlyy uses only necessary cookies, for logging in, security and remembering this choice. It uses no analytics or
        advertising cookies. If we add optional ones, they stay off unless you allow them.{" "}
        <Link href="/cookies" className="font-medium text-dark underline underline-offset-4">
          Cookie Policy
        </Link>
      </p>

      {isCustomising && (
        <fieldset className="mt-5 space-y-4">
          <legend className="sr-only">Choose which cookies to allow</legend>
          <label className="flex items-start gap-3">
            <input type="checkbox" checked disabled className="mt-1 h-5 w-5 shrink-0 accent-dark" />
            <span>
              <span className="font-medium">Necessary cookies (always on)</span>
              <span className="block text-sm text-dark/75">Keep you logged in and secure, and remember this choice.</span>
            </span>
          </label>
          {CATEGORIES.map(({ key, label, description }) => (
            <label key={key} className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={choice[key]}
                onChange={(event) => setChoice({ ...choice, [key]: event.target.checked })}
                className="mt-1 h-5 w-5 shrink-0 accent-dark"
              />
              <span>
                <span className="font-medium">{label}</span>
                <span className="block text-sm text-dark/75">{description}</span>
              </span>
            </label>
          ))}
        </fieldset>
      )}

      {/* Accepting and rejecting look the same, so neither is the easier choice. */}
      <div className="mt-5 flex flex-wrap gap-3">
        <Button variant="secondary" className="!px-5 !py-2.5" onClick={() => save({ analytics: true, optional: true })}>
          Accept all
        </Button>
        <Button variant="secondary" className="!px-5 !py-2.5" onClick={() => save(NOTHING)}>
          Reject non-essential
        </Button>
        {isCustomising ? (
          <Button className="!px-5 !py-2.5" onClick={() => save(choice)}>
            Save my choice
          </Button>
        ) : (
          <Button variant="secondary" className="!px-5 !py-2.5" onClick={() => setIsCustomising(true)}>
            Customise
          </Button>
        )}
      </div>
    </section>
  );
}
