"use client";
// Responsibility: top site navigation. Hidden inside a project, which has its own sidebar.
import Link from "next/link";
import { useParams } from "next/navigation";
import { Logo } from "@/components/layout/logo";

export function Navbar() {
  const { projectId } = useParams();
  if (projectId) return null;

  return (
    <header className="border-b border-subtle">
      <nav aria-label="Main" className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8">
        <Link href="/" className="block">
          <Logo className="h-8 w-auto" />
        </Link>
        <Link href="/project/new">New review</Link>
      </nav>
    </header>
  );
}
