"use client";
// Responsibility: the upload page's flow: choose a file, check the preview, save, continue.
import Link from "next/link";
import { useState } from "react";
import { ProjectGate } from "@/components/project/project-gate";
import type { ProjectData } from "@/components/project/project-provider";
import { buttonStyles } from "@/components/ui/button";
import { ErrorNotice } from "@/components/ui/error-notice";
import { CoverageCard } from "@/components/upload/coverage-card";
import { DataSourceCard } from "@/components/upload/data-source-card";
import { FilePreview } from "@/components/upload/file-preview";
import { UploadDropzone } from "@/components/upload/upload-dropzone";
import { useProject } from "@/hooks/use-project";
import { useUpload } from "@/hooks/use-upload";
import { MIN_ANALYSIS_MONTHS, MIN_ANALYSIS_RECORDS } from "@/lib/constants";
import { summariseCoverage } from "@/lib/coverage";
import { hasGeneralData } from "@/lib/utils";

function Workspace({ project, dataSources, coverage }: ProjectData) {
  const { reload } = useProject();
  const { pending, busy, error, preview, save, cancel } = useUpload(project.id);
  const [savedMessage, setSavedMessage] = useState("");

  const summary = coverage && hasGeneralData(dataSources) ? summariseCoverage(coverage, project.year) : null;

  async function handleSave(excludedColumns: string[]) {
    const source = await save(excludedColumns);
    if (!source) return;
    setSavedMessage(`Saved ${source.recordCount} entries from ${source.fileName}.`);
    await reload();
  }

  return (
    <div className="space-y-6">
      {/* Always present, so screen readers notice when its text changes. */}
      <p role="status" className={savedMessage ? "rounded-2xl bg-primary/25 px-5 py-4 font-medium" : "sr-only"}>
        {busy === "previewing" ? "Reading your file" : savedMessage}
      </p>
      {error && <ErrorNotice message={error} />}

      {pending ? (
        <FilePreview
          projectId={project.id}
          pending={pending}
          year={project.year}
          isSaving={busy === "saving"}
          onSave={handleSave}
          onCancel={cancel}
        />
      ) : (
        <UploadDropzone
          isBusy={busy !== null}
          onSelect={(file, kind) => {
            setSavedMessage("");
            void preview(file, kind);
          }}
        />
      )}

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold tracking-tight">Your data so far</h2>
        {dataSources.length === 0 ? (
          <p className="text-dark/75">
            Nothing yet. A review needs at least {MIN_ANALYSIS_RECORDS} entries from {MIN_ANALYSIS_MONTHS} different months, and more kinds of data
            give better insights.
          </p>
        ) : (
          <>
            <ul className="space-y-3">
              {dataSources.map((source) => (
                <DataSourceCard key={source.id} source={source} />
              ))}
            </ul>
            {summary && <CoverageCard summary={summary} />}
            {!pending && summary?.isEnough !== false && (
              <Link href={`/project/${project.id}/analysing`} className={buttonStyles}>
                Continue to analysis
              </Link>
            )}
          </>
        )}
      </section>
    </div>
  );
}

export function UploadWorkspace() {
  return <ProjectGate>{(data) => <Workspace {...data} />}</ProjectGate>;
}
