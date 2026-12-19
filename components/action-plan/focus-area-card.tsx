// Responsibility: one prioritised focus area with its goals and actions.
import { ObservedEvidence } from "@/components/action-plan/observed-evidence";
import { PlanActionItem } from "@/components/action-plan/plan-action-item";
import { Card } from "@/components/ui/card";
import type { ActionChange } from "@/hooks/use-action-plan";
import { LEVEL_LABELS } from "@/lib/labels";
import type { PlanFocusArea, SourcedEvidence } from "@/lib/types";

interface FocusAreaCardProps {
  area: PlanFocusArea;
  isBusy: boolean;
  onChangeAction: (actionId: string, change: ActionChange) => Promise<boolean>;
  onShowEvidence: (title: string, evidence: SourcedEvidence[]) => void;
}

export function FocusAreaCard({ area, isBusy, onChangeAction, onShowEvidence }: FocusAreaCardProps) {
  return (
    <Card className="space-y-8">
      <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_14rem]">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-dark/75">{LEVEL_LABELS[area.priority]} priority</p>
          <h2 className="mt-2 break-words text-3xl font-semibold tracking-tight">{area.title}</h2>
          <p className="mt-4 text-sm font-semibold">AI interpretation</p>
          <p className="mt-1 text-dark/80">{area.reason}</p>
        </div>
        <ObservedEvidence
          evidence={area.evidence}
          subject={area.title}
          onShow={() => onShowEvidence(area.title, area.evidence)}
        />
      </div>

      {area.goals.map((goal) => (
        <section key={goal.id} aria-labelledby={`goal-${goal.id}`} className="border-t border-subtle pt-8">
          <h3 id={`goal-${goal.id}`} className="break-words text-xl font-semibold tracking-tight">
            Goal: {goal.title}
          </h3>
          <dl className="mt-4 grid gap-4 sm:grid-cols-3">
            {[
              ["What you’re aiming for", goal.desiredOutcome],
              ["Timeframe", goal.timeframe],
              ["How you’ll know", goal.successMetric],
            ].map(([term, detail]) => (
              <div key={term}>
                <dt className="text-sm font-semibold">{term}</dt>
                <dd className="mt-1 break-words text-dark/80">{detail}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-sm font-semibold">AI interpretation</p>
          <p className="mt-1 text-dark/80">{goal.rationale}</p>
          <ul className="mt-6 space-y-4">
            {goal.actions.map((action) => (
              <PlanActionItem
                key={action.id}
                item={action}
                isBusy={isBusy}
                onChange={(change) => onChangeAction(action.id, change)}
                onShowEvidence={onShowEvidence}
              />
            ))}
          </ul>
        </section>
      ))}
    </Card>
  );
}
