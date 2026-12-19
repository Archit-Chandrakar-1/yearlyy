"use client";
// Responsibility: independently scrolling content area of the project shell.
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { PageContainer } from "@/components/layout/page-container";

export function ProjectContent({ children }: { children: ReactNode }) {
  return (
    <main
      // Next.js only resets window scrolling, so a new element per page starts it at the top.
      key={usePathname()}
      id="project-content"
      tabIndex={-1}
      // Positioned, so visually hidden text inside scrolls with the page and cannot stretch the shell.
      className="relative min-h-0 flex-1 overflow-y-auto focus-visible:outline-none"
    >
      <PageContainer>{children}</PageContainer>
    </main>
  );
}
