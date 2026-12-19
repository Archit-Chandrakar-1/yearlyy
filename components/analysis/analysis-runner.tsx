"use client";
// Responsibility: asks for consent, runs the analysis and shows its progress and outcome.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConsentNotice } from "@/components/analysis/consent-notice";
import { ProjectGate } from "@/components/project/project-gate";
import type { ProjectData } from "@/components/project/project-provider";
import { Button, buttonStyles, secondaryButtonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CoverageCard } from "@/components/upload/coverage-card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorNotice } from "@/components/ui/error-notice";
import { Progress } from "@/components/ui/progress";
import { useProject } from "@/hooks/use-project";
import { apiRequest, toErrorDetails } from "@/lib/api-client";
import { CONSENT_VERSION } from "@/lib/constants";
import { summariseCoverage } from "@/lib/coverage";
import type { AnalysisResult } from "@/lib/types";
import { hasGeneralData } from "@/lib/utils";

function Runner({ project, dataSources, coverage }: ProjectData) {
  const router = useRouter();
  const { reload } = useProject();
  const [isAccepted, setIsAccepted] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [limitation, setLimitation] = useState<string | null>(null);
  const uploadHref = `/project/${project.id}/upload`;
  const insightsHref = `/project/${project.id}/insights`;

  async function run() {
    setIsRunning(true);
    setError(null);
    setLimitation(null);
    try {
      const result = await apiRequest<AnalysisResult>("/api/analysis", {
        method: "POST",
        body: { projectId: project.id, consentVersion: CONSENT_VERSION },
      });
      if (result.status === "complete") {
        router.push(insightsHref);
        void reload();
        return;
      }
      setLimitation(result.message);
    } catch (failure) {
      setError(toErrorDetails(failure).message);
    }
    setIsRunning(false);
  }

  if (isRunning) {
    return (
      <Card role="status" className="space-y-5">
        <h2 className="text-2xl font-semibold tracking-tight">Finding what your year was about</h2>
        <Progress label="Analysis in progress" />
        <p className="text-dark/75">
          This can take up to a minute. Every insight is checked against your entries before you see it.
        </p>
      </Card>
    );
  }
  if (!hasGeneralData(dataSources)) {
    return (
      <EmptyState
        title="There’s nothing to analyse yet"
        message="Add a calendar, journal, expense or project file first."
        action={{ href: uploadHref, label: "Upload data" }}
      />
    );
  }
  if (project.status === "complete") {
    return (
      <EmptyState
        title="Your insights are up to date"
        message="Nothing has changed since the last analysis. Add more data to run it again."
        action={{ href: insightsHref, label: "See insights" }}
      />
    );
  }

  const summary = coverage && summariseCoverage(coverage, project.year);
  // Asking for consent would be pointless: the server would refuse to analyse this little data.
  if (summary && !summary.isEnough) {
    return (
      <div className="space-y-6">
        <CoverageCard summary={summary} />
        <Link href={uploadHref} className={buttonStyles}>
          Upload more data
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {summary && <CoverageCard summary={summary} />}
      {error && <ErrorNotice message={error} />}
      {limitation && (
        <Card role="alert" className="space-y-4">
          <p>{limitation}</p>
          <Link href={uploadHref} className={secondaryButtonStyles}>
            Upload more data
          </Link>
        </Card>
      )}
      <Card className="space-y-8">
        <ConsentNotice isAccepted={isAccepted} onChange={setIsAccepted} />
        <Button onClick={run} disabled={!isAccepted}>
          {error ? "Try again" : "Analyse my year"}
        </Button>
      </Card>
    </div>
  );
}

export function AnalysisRunner() {
  return <ProjectGate>{(data) => <Runner {...data} />}</ProjectGate>;
}
