"use client";
// Responsibility: top site navigation. Hidden inside a project, which has its own sidebar.
import Link from "next/link";
import { useParams } from "next/navigation";
import { AccountMenu } from "@/components/auth/account-menu";
import { Logo } from "@/components/layout/logo";

/** `email` is undefined when nobody is logged in. */
export function Navbar({ email }: { email?: string }) {
  const { projectId } = useParams();
  if (projectId) return null;

  return (
    <header className="border-b border-subtle">
      <nav aria-label="Main" className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-5 py-5 sm:px-8">
        <Link href={email === undefined ? "/" : "/dashboard"} className="block shrink-0">
          <Logo className="h-8 w-auto" />
        </Link>
        {email === undefined ? (
          <div className="flex items-center gap-6">
            <Link href="/login">Log in</Link>
            <Link href="/signup">Sign up</Link>
          </div>
        ) : (
          <AccountMenu email={email} />
        )}
      </nav>
    </header>
  );
}
