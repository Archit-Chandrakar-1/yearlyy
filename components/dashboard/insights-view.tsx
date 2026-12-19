"use client";
// Responsibility: the insights page's loading, empty, error and success states.
import Link from "next/link";
import { useState } from "react";
import { EvidenceDrawer } from "@/components/dashboard/evidence-drawer";
import { InsightCard } from "@/components/dashboard/insight-card";
import { ProjectGate } from "@/components/project/project-gate";
import type { ProjectData } from "@/components/project/project-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorNotice } from "@/components/ui/error-notice";
import { LoadingBlock } from "@/components/ui/loading-block";
import { useAnalysis } from "@/hooks/use-analysis";
import { INSIGHT_TYPES } from "@/lib/constants";
import type { SourcedInsight } from "@/lib/types";
import { hasGeneralData } from "@/lib/utils";

function Insights({ project, dataSources }: ProjectData) {
  const { state, reload } = useAnalysis(project.id);
  const [selected, setSelected] = useState<SourcedInsight | null>(null);

  if (state.status === "error") return <ErrorNotice message={state.error.message} onRetry={reload} />;
  if (state.status !== "success") return <LoadingBlock label="Loading your insights" />;

  const { status } = state.data;
  const insights = [...state.data.insights].sort(
    (a, b) => INSIGHT_TYPES.indexOf(a.type) - INSIGHT_TYPES.indexOf(b.type),
  );
  const analyseHref = `/project/${project.id}/analysing`;
  if (status === "analysing") {
    return (
      <Card role="status" className="space-y-4">
        <p>Your analysis is still running.</p>
        <Button variant="secondary" onClick={reload}>
          Check again
        </Button>
      </Card>
    );
  }
  if (insights.length === 0) {
    return !hasGeneralData(dataSources) ? (
      <EmptyState
        title="No insights yet"
        message="Upload some of your year first, then yearlyy can look for patterns."
        action={{ href: `/project/${project.id}/upload`, label: "Upload data" }}
      />
    ) : (
      <EmptyState
        title="Your data is ready"
        message={
          status === "failed"
            ? "The last analysis didn’t finish. Your data is safe, so you can run it again."
            : "Run the analysis to see your insights."
        }
        action={{ href: analyseHref, label: "Go to analysis" }}
      />
    );
  }

  return (
    <div className="space-y-6">
      {status !== "complete" && (
        <Card>
          Your data has changed since these insights were made.{" "}
          <Link href={analyseHref} className="font-semibold underline underline-offset-2">
            Run the analysis again
          </Link>
        </Card>
      )}
      <ul className="grid gap-6 xl:grid-cols-2">
        {insights.map((insight) => (
          <li key={insight.id} className={insight.type === "year_summary" ? "grid xl:col-span-2" : "grid"}>
            <InsightCard insight={insight} onShowEvidence={() => setSelected(insight)} />
          </li>
        ))}
      </ul>
      {selected && <EvidenceDrawer title={selected.title} evidence={selected.evidence} onClose={() => setSelected(null)} />}
    </div>
  );
}

export function InsightsView() {
  return <ProjectGate>{(data) => <Insights {...data} />}</ProjectGate>;
}
