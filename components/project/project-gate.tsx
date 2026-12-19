"use client";
// Responsibility: shows loading and error states until the project is available.
import type { ReactNode } from "react";
import type { ProjectData } from "@/components/project/project-provider";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorNotice } from "@/components/ui/error-notice";
import { LoadingBlock } from "@/components/ui/loading-block";
import { useProject } from "@/hooks/use-project";

export function ProjectGate({ children }: { children: (data: ProjectData) => ReactNode }) {
  const { state, reload } = useProject();

  if (state.status === "success") return children(state.data);
  if (state.status !== "error") return <LoadingBlock label="Loading your project" />;
  // The same answer is given for a missing project and one that belongs to someone else.
  if (state.error.code === "UNAUTHORIZED" || state.error.code === "NOT_FOUND") {
    return (
      <EmptyState
        title="This project can’t be opened here"
        message="Projects open only in the browser that created them. It may also have been deleted."
        action={{ href: "/project/new", label: "Start a new review" }}
      />
    );
  }
  return <ErrorNotice message={state.error.message} onRetry={reload} />;
}
