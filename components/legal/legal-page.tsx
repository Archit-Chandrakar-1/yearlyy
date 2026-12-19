// Responsibility: shared layout for the privacy notice and the terms.
import type { ReactNode } from "react";
import { PageContainer } from "@/components/layout/page-container";
import { formatDate } from "@/lib/labels";

interface LegalPageProps {
  title: string;
  version: string;
  children: ReactNode;
}

export function LegalPage({ title, version, children }: LegalPageProps) {
  return (
    <PageContainer className="max-w-3xl">
      <h1 className="text-title font-semibold">{title}</h1>
      <p className="mt-4 text-dark/75">
        Last updated {formatDate(version.slice(0, 10))} (version {version})
      </p>
      <div className="mt-10 space-y-8">{children}</div>
    </PageContainer>
  );
}

export function LegalSection({ id, title, children }: { id?: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-8 space-y-3">
      <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
      {children}
    </section>
  );
}
