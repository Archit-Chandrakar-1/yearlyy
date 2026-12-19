"use client";
// Responsibility: top bar of the project area: page title, review year and main action.
import { Sparkles } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { MobileNavigation } from "@/components/layout/mobile-navigation";
import { getProjectPageTitle } from "@/components/layout/project-navigation";
import { Button } from "@/components/ui/button";
import { useProject } from "@/hooks/use-project";

export function ProjectHeader({ projectId }: { projectId: string }) {
  const title = getProjectPageTitle(usePathname());
  const router = useRouter();
  const { state } = useProject();
  const data = state.status === "success" ? state.data : null;
  const hasUploadedData = Boolean(data?.dataSources.length);

  return (
    <header className="flex h-20 shrink-0 items-center gap-2 border-b border-subtle px-3 sm:gap-4 sm:px-8">
      <MobileNavigation projectId={projectId} />
      <p className="min-w-0 flex-1 truncate text-lg font-semibold tracking-tight sm:text-2xl">{title}</p>

      {/* The year is chosen at setup, because it decides which entries are stored. */}
      {data && (
        <p className="flex h-11 shrink-0 items-center rounded-full border border-subtle bg-light px-4 font-medium">
          <span className="sr-only">Review year: </span>
          {data.project.year}
        </p>
      )}

      {!hasUploadedData && (
        <span id="generate-review-hint" className="hidden text-sm text-dark/70 xl:block">
          Upload data first
        </span>
      )}
      <Button
        disabled={!hasUploadedData}
        aria-describedby={hasUploadedData ? undefined : "generate-review-hint"}
        title={hasUploadedData ? undefined : "Upload data first"}
        onClick={() => router.push(`/project/${projectId}/analysing`)}
        className="h-11 shrink-0 gap-2 !px-3 !py-0 sm:!px-5"
      >
        <Sparkles aria-hidden className="h-5 w-5" />
        <span className="sr-only sm:not-sr-only">Generate Review</span>
      </Button>
    </header>
  );
}
