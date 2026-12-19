"use client";
// Responsibility: before a plan exists, shows the strongest findings and the button to make one.
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorNotice } from "@/components/ui/error-notice";
import { LoadingBlock } from "@/components/ui/loading-block";
import { useAnalysis } from "@/hooks/use-analysis";
import { INSIGHT_TYPE_LABELS } from "@/lib/labels";

const MAX_FINDINGS = 4;

export function PlanStarter({ projectId, isBusy, onGenerate }: { projectId: string; isBusy: boolean; onGenerate: () => void }) {
  const { state, reload } = useAnalysis(projectId);

  if (state.status === "error") return <ErrorNotice message={state.error.message} onRetry={reload} />;
  if (state.status !== "success") return <LoadingBlock label="Loading your findings" />;
  const { status, insights } = state.data;
  if (status !== "complete" || insights.length === 0) {
    return (
      <EmptyState
        title={insights.length > 0 ? "Your data has changed" : "Your analysis comes first"}
        message="A plan is built from your insights. Run the analysis on your current data, then come back."
        action={{ href: `/project/${projectId}/analysing`, label: "Go to analysis" }}
      />
    );
  }

  const findings = insights
    .filter(({ type }) => type !== "year_summary" && type !== "recommendation")
    .sort((a, b) => b.evidence.length - a.evidence.length || b.confidence - a.confidence)
    .slice(0, MAX_FINDINGS);
  return (
    <Card className="space-y-6">
      <h2 className="text-2xl font-semibold tracking-tight">Your strongest findings</h2>
      <ul className="grid gap-4 md:grid-cols-2">
        {findings.map(({ id, type, title, summary, evidence }) => (
          <li key={id} className="rounded-2xl border border-subtle bg-background p-5">
            <p className="text-sm font-semibold text-dark/75">{INSIGHT_TYPE_LABELS[type]}</p>
            <h3 className="mt-1 text-lg font-semibold">{title}</h3>
            <p className="mt-2 text-dark/80">{summary}</p>
            <p className="mt-3 text-sm text-dark/75">
              Based on {evidence.length} {evidence.length === 1 ? "entry" : "entries"}
            </p>
          </li>
        ))}
      </ul>
      <p className="max-w-2xl text-sm text-dark/75">
        Your plan will have steps for the next 7, 30 and 90 days. Making it sends these and your other insights, with the entries behind them, to Google Gemini under
        the agreement you gave for your analysis.{" "}
        <Link href={`/project/${projectId}/insights`} className="underline underline-offset-2">
          See all insights
        </Link>
      </p>
      <Button onClick={onGenerate} disabled={isBusy}>
        Generate my action plan
      </Button>
    </Card>
  );
}
