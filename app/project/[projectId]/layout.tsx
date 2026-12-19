// Responsibility: shared shell for a private project's pages: sidebar, header and a content
// area that scrolls on its own. It renders no project data: pages load that through the API.
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ProjectContent } from "@/components/layout/project-content";
import { ProjectHeader } from "@/components/layout/project-header";
import { ProjectSidebar } from "@/components/layout/project-sidebar";
import { ProjectProvider } from "@/components/project/project-provider";
import { requirePageOwner } from "@/lib/ownership";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function ProjectLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  const owner = await requirePageOwner();
  return (
    <div className="flex h-dvh overflow-clip">
      <a
        href="#project-content"
        className="sr-only z-10 rounded-full bg-dark px-5 py-3 text-light focus:not-sr-only focus:!absolute focus:left-4 focus:top-4 focus:!px-5 focus:!py-3"
      >
        Skip to content
      </a>
      <ProjectProvider projectId={projectId}>
        <ProjectSidebar projectId={projectId} email={owner.email} />
        <div className="flex min-w-0 flex-1 flex-col">
          <ProjectHeader projectId={projectId} email={owner.email} />
          <ProjectContent>{children}</ProjectContent>
        </div>
      </ProjectProvider>
    </div>
  );
}
