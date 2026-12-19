"use client";
// Responsibility: the insights page's loading, empty, error and success states.
import Link from "next/link";
import { useState } from "react";
import { EvidenceDrawer } from "@/components/dashboard/evidence-drawer";
import { InsightCard } from "@/components/dashboard/insight-card";
import { ProjectGate } from "@/components/project/project-gate";
import type { ProjectData } from "@/components/project/project-provider";
import { Button, buttonStyles, secondaryButtonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorNotice } from "@/components/ui/error-notice";
import { LoadingBlock } from "@/components/ui/loading-block";
import { useAnalysis } from "@/hooks/use-analysis";
import { INSIGHT_TYPES } from "@/lib/constants";
import { INSIGHT_GROUP_LABELS } from "@/lib/labels";
import type { InsightType, SourcedInsight } from "@/lib/types";
import { cn, hasGeneralData } from "@/lib/utils";

/** What every review looks for. If one is empty, the page says so instead of leaving it out. */
const EXPECTED_TYPES: InsightType[] = ["achievement", "pattern", "challenge", "blind_spot"];

function Insights({ project, dataSources }: ProjectData) {
  const { state, reload } = useAnalysis(project.id);
  const [selected, setSelected] = useState<SourcedInsight | null>(null);

  if (state.status === "error") return <ErrorNotice message={state.error.message} onRetry={reload} />;
  if (state.status !== "success") return <LoadingBlock label="Loading your insights" />;

  const { status } = state.data;
  const { insights } = state.data;
  const unsupported = EXPECTED_TYPES.filter((type) => !insights.some((insight) => insight.type === type));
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
    <div className="space-y-10">
      {status !== "complete" && (
        <Card>
          Your data has changed since these insights were made.{" "}
          <Link href={analyseHref} className="font-semibold underline underline-offset-2">
            Run the analysis again
          </Link>
        </Card>
      )}
      {INSIGHT_TYPES.map((type) => {
        const group = insights.filter((insight) => insight.type === type);
        if (!group.length) return null;
        return (
          <section key={type} aria-labelledby={`group-${type}`} className="space-y-4">
            <h2 id={`group-${type}`} className="text-2xl font-semibold tracking-tight">
              {INSIGHT_GROUP_LABELS[type]}
            </h2>
            <ul className={cn("grid gap-6", group.length > 1 && "xl:grid-cols-2")}>
              {group.map((insight) => (
                <li key={insight.id} className="grid">
                  <InsightCard insight={insight} onShowEvidence={() => setSelected(insight)} />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {unsupported.length > 0 && (
        <Card>
          <h2 className="text-2xl font-semibold tracking-tight">Not enough evidence</h2>
          <p className="mt-2 max-w-2xl text-dark/80">
            Your entries didn’t clearly support anything under{" "}
            {unsupported.map((type) => INSIGHT_GROUP_LABELS[type].toLowerCase()).join(", ")}. That doesn’t mean there
            was nothing: more entries, or more detail, may show it.
          </p>
        </Card>
      )}
      {status === "complete" && (
        <Card className="space-y-5">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Turn this into next steps</h2>
            <p className="mt-2 max-w-2xl text-dark/80">
              Make a plan for the next 7, 30 and 90 days from these insights, or ask about anything you want to
              understand better.
            </p>
          </div>
          <div className="flex flex-wrap gap-4">
            <Link href={`/project/${project.id}/action-plan`} className={buttonStyles}>
              Go to action plan
            </Link>
            <Link href={`/project/${project.id}/chat`} className={secondaryButtonStyles}>
              Ask about your year
            </Link>
          </div>
        </Card>
      )}
      {selected && <EvidenceDrawer title={selected.title} evidence={selected.evidence} onClose={() => setSelected(null)} />}
    </div>
  );
}

export function InsightsView() {
  return <ProjectGate>{(data) => <Insights {...data} />}</ProjectGate>;
}
