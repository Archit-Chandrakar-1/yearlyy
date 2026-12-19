"use client";
// Responsibility: one insight, with a control that opens its evidence.
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getConfidenceLabel, INSIGHT_TYPE_LABELS } from "@/lib/labels";
import type { SourcedInsight } from "@/lib/types";

interface InsightCardProps {
  insight: SourcedInsight;
  onShowEvidence: () => void;
}

export function InsightCard({ insight, onShowEvidence }: InsightCardProps) {
  const count = insight.evidence.length;
  return (
    <Card className="flex flex-col">
      <p className="text-sm font-semibold text-dark/75">{INSIGHT_TYPE_LABELS[insight.type]}</p>
      <h2 className="mt-3 text-2xl font-semibold tracking-tight">{insight.title}</h2>
      <div className="mb-6 mt-3">
        {insight.interpretation ? (
          <dl className="space-y-4">
            <div>
              <dt className="text-sm font-semibold">What your data shows</dt>
              <dd className="mt-1 text-dark/80">{insight.summary}</dd>
            </div>
            <div>
              <dt className="text-sm font-semibold">What it may mean (AI interpretation)</dt>
              <dd className="mt-1 text-dark/80">{insight.interpretation}</dd>
            </div>
          </dl>
        ) : (
          <p className="text-dark/80">{insight.summary}</p>
        )}
      </div>
      <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-3">
        <Button variant="secondary" onClick={onShowEvidence} className="!px-5 !py-2.5" aria-haspopup="dialog">
          See evidence<span className="sr-only"> for {insight.title}</span>
        </Button>
        <span className="text-sm text-dark/75">
          Based on {count} {count === 1 ? "entry" : "entries"}
          , {getConfidenceLabel(insight.confidence).toLowerCase()}
        </span>
      </div>
    </Card>
  );
}
