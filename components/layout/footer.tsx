"use client";
// Responsibility: site footer. Hidden inside a project, which fills the whole screen.
import Link from "next/link";
import { useParams } from "next/navigation";
import { CookieSettingsButton } from "@/components/cookies/cookie-settings-button";
import { Logo } from "@/components/layout/logo";

const LINK = "inline-block py-1.5 text-left underline-offset-4 hover:underline";

const GROUPS = [
  {
    title: "Explore",
    links: [
      { href: "/#product", label: "Product" },
      { href: "/#how-it-works", label: "How it works" },
    ],
  },
  {
    title: "Legal",
    links: [
      { href: "/privacy", label: "Privacy Notice" },
      { href: "/terms", label: "Terms of Use" },
      { href: "/cookies", label: "Cookie Policy" },
    ],
  },
  {
    title: "Your data",
    links: [
      { href: "/privacy#delete-my-data", label: "Delete My Data" },
      { href: "/privacy#contact", label: "Contact/Grievance Support" },
    ],
  },
];

export function Footer() {
  if (useParams().projectId) return null;

  return (
    <footer className="border-t border-subtle bg-light">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-12 sm:grid-cols-2 sm:px-8 lg:grid-cols-4">
        <div>
          <Logo className="h-8 w-auto" />
          <p className="mt-4 text-dark/75">Your year, backed by evidence. For people aged 18 or older.</p>
        </div>
        {GROUPS.map(({ title, links }) => (
          <nav key={title} aria-label={title}>
            <h2 className="font-semibold">{title}</h2>
            <ul className="mt-2">
              {links.map(({ href, label }) => (
                <li key={label}>
                  <Link href={href} className={LINK}>
                    {label}
                  </Link>
                </li>
              ))}
              {title === "Legal" && (
                <li>
                  <CookieSettingsButton className={LINK} />
                </li>
              )}
            </ul>
          </nav>
        ))}
      </div>
    </footer>
  );
}
