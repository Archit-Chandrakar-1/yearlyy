"use client";
// Responsibility: the dashboard's career action plan: its states, progress and actions by priority.
import { useRef, useState } from "react";
import { CareerActionCard } from "@/components/career-plan/career-action-card";
import { CareerConsent } from "@/components/career/career-consent";
import { CareerSources } from "@/components/career/career-sources";
import { ProjectGate } from "@/components/project/project-gate";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorNotice } from "@/components/ui/error-notice";
import { LoadingBlock } from "@/components/ui/loading-block";
import { Progress } from "@/components/ui/progress";
import { useCareerPlan, type CareerPlanChange } from "@/hooks/use-career-plan";
import { HORIZON_DAYS, PLAN_HORIZONS } from "@/lib/constants";
import { HORIZON_LABELS } from "@/lib/labels";
import type { CareerAction } from "@/lib/types";

const CHANGE_MESSAGES = { edit: "Action saved", complete: "Action updated", remove: "Action deleted" };

function CareerPlanContent({ projectId }: { projectId: string }) {
  const { state, reload, busy, error, limitation, generate, change } = useCareerPlan(projectId);
  const [isAccepted, setIsAccepted] = useState(false);
  const [shown, setShown] = useState<CareerAction | null>(null);
  const [message, setMessage] = useState("");
  const progressRef = useRef<HTMLHeadingElement>(null);

  if (state.status === "error") return <ErrorNotice message={state.error.message} onRetry={reload} />;
  if (state.status !== "success") return <LoadingBlock label="Loading your career action plan" />;
  const { plan, isGenerating, hasReview, hasConsent } = state.data;

  if (busy?.step === "generating" && !busy.actionId) {
    return (
      <Card role="status" className="space-y-5">
        <h3 className="text-2xl font-semibold tracking-tight">Making your action plan</h3>
        <Progress label="Action plan in progress" />
        <p className="text-dark/75">This can take up to a minute. Every action is checked before you see it.</p>
      </Card>
    );
  }
  if (isGenerating) {
    return (
      <Card role="status" className="space-y-4">
        <p>Your action plan is still being made.</p>
        <Button variant="secondary" onClick={reload}>
          Check again
        </Button>
      </Card>
    );
  }

  const actions = plan?.actions ?? [];
  if (!hasReview && actions.length === 0) {
    return (
      <EmptyState
        title="Your career review comes first"
        message="The plan is built from the confirmed insights in your review."
        action={{ href: `/project/${projectId}/career`, label: "Go to Career Review" }}
      />
    );
  }

  async function handleChange(actionId: string, body: CareerPlanChange): Promise<boolean> {
    setMessage("");
    const isSaved = await change(actionId, body);
    if (isSaved) setMessage(CHANGE_MESSAGES[body.operation]);
    // The deleted action held keyboard focus, so move it somewhere that still exists.
    if (isSaved && body.operation === "remove") progressRef.current?.focus({ preventScroll: true });
    return isSaved;
  }

  return (
    <div className="space-y-6">
      {error && <ErrorNotice message={error} />}
      {limitation && <Card role="alert">{limitation}</Card>}
      <p role="status" className="sr-only">
        {message}
      </p>

      {actions.length > 0 && (
        <Card>
          <h3 ref={progressRef} tabIndex={-1} className="text-xl font-semibold tracking-tight">
            Your progress
          </h3>
          <ul className="mt-5 grid gap-6 md:grid-cols-3">
            {PLAN_HORIZONS.map((horizon) => {
              const level = actions.filter(({ priority }) => priority === horizon);
              const done = level.filter(({ isComplete }) => isComplete).length;
              const name = `${HORIZON_DAYS[horizon][1]}-day plan`;
              return (
                <li key={horizon}>
                  <p className="font-medium">{name}</p>
                  <p className="mb-3 text-sm text-dark/75">
                    {level.length ? `${done} of ${level.length} complete` : "No actions yet"}
                  </p>
                  <Progress label={name} value={level.length ? Math.round((done / level.length) * 100) : 0} />
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      {PLAN_HORIZONS.map((horizon) => {
        const level = actions.filter(({ priority }) => priority === horizon);
        if (level.length === 0) return null;
        return (
          <Card key={horizon}>
            <h3 className="text-2xl font-semibold tracking-tight">{HORIZON_LABELS[horizon]}</h3>
            <p className="mt-1 text-dark/75">Next {HORIZON_DAYS[horizon][1]} days</p>
            <ul className="mt-5 space-y-4">
              {level.map((action) => (
                <li key={action.id}>
                  <CareerActionCard
                    action={action}
                    isBusy={busy !== null}
                    canRegenerate={hasReview && (hasConsent || isAccepted)}
                    isRegenerating={busy?.step === "generating" && busy.actionId === action.id}
                    onChange={(body) => handleChange(action.id, body)}
                    onRegenerate={() => generate(action.id)}
                    onShowSources={() => setShown(action)}
                  />
                </li>
              ))}
            </ul>
          </Card>
        );
      })}

      {hasReview && (
        <Card className="space-y-5">
          <p className="max-w-3xl text-dark/80">
            {actions.length > 0
              ? "Regenerating writes new actions from your latest review. Actions you’ve completed or changed stay as they are."
              : "Turn the confirmed insights in your career review into actions for the next 7, 30 and 90 days."}
          </p>
          {!hasConsent && <CareerConsent isAccepted={isAccepted} onChange={setIsAccepted} />}
          <Button
            variant={actions.length > 0 ? "secondary" : "primary"}
            disabled={busy !== null || (!hasConsent && !isAccepted)}
            onClick={() => generate()}
          >
            {actions.length > 0 ? "Regenerate my plan" : "Generate my action plan"}
          </Button>
          <p className="max-w-3xl text-sm text-dark/75">Written by AI, so check each action. yearlyy never acts on it for you.</p>
        </Card>
      )}
      {shown && <CareerSources title={shown.title} sources={shown.sources} onClose={() => setShown(null)} />}
    </div>
  );
}

export function CareerPlanSection() {
  return (
    <section id="career-plan" aria-labelledby="career-plan-title" className="scroll-mt-6 space-y-5">
      <div>
        <h2 id="career-plan-title" className="text-3xl font-semibold tracking-tight">
          Career action plan
        </h2>
        <p className="mt-2 max-w-2xl text-dark/75">Built only from confirmed insights in your career review.</p>
      </div>
      <ProjectGate>{({ project }) => <CareerPlanContent projectId={project.id} />}</ProjectGate>
    </section>
  );
}
