"use client";
// Responsibility: the Action Plan page's states: making a plan, reading it and changing it.
import Link from "next/link";
import { useRef, useState } from "react";
import { FocusAreaCard } from "@/components/action-plan/focus-area-card";
import { PlanTimeline } from "@/components/action-plan/plan-timeline";
import { PlanStarter } from "@/components/action-plan/plan-starter";
import { EvidenceDrawer } from "@/components/dashboard/evidence-drawer";
import { ProjectGate } from "@/components/project/project-gate";
import { Button, secondaryButtonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { ErrorNotice } from "@/components/ui/error-notice";
import { LoadingBlock } from "@/components/ui/loading-block";
import { Progress } from "@/components/ui/progress";
import { useActionPlan, type ActionChange } from "@/hooks/use-action-plan";
import type { ActionPlan, SourcedEvidence } from "@/lib/types";

const CHANGE_MESSAGES = { edit: "Action saved", accept: "Saved", remove: "Action removed" };

interface PlanProps {
  plan: ActionPlan;
  isBusy: boolean;
  onGenerate: () => void;
  onDelete: () => void;
  onChangeAction: (actionId: string, change: ActionChange) => Promise<boolean>;
}

function Plan({ plan, isBusy, onGenerate, onDelete, onChangeAction }: PlanProps) {
  const [shown, setShown] = useState<{ title: string; evidence: SourcedEvidence[] } | null>(null);
  const [message, setMessage] = useState("");
  const headingRef = useRef<HTMLHeadingElement>(null);
  const actions = plan.focusAreas.flatMap((area) => area.goals.flatMap((goal) => goal.actions));
  const acceptedCount = actions.filter((action) => action.isAccepted).length;

  async function handleChange(actionId: string, change: ActionChange): Promise<boolean> {
    setMessage("");
    const isSaved = await onChangeAction(actionId, change);
    if (isSaved) setMessage(CHANGE_MESSAGES[change.operation]);
    // The removed action held keyboard focus, so move it somewhere that still exists.
    if (isSaved && change.operation === "remove") headingRef.current?.focus({ preventScroll: true });
    return isSaved;
  }

  return (
    <div className="space-y-6">
      <Card className="space-y-4">
        <h2 ref={headingRef} tabIndex={-1} className="break-words text-3xl font-semibold tracking-tight">
          {plan.title}
        </h2>
        {plan.direction && <p className="max-w-3xl text-lg">{plan.direction}</p>}
        <p className="font-medium">
          {plan.status === "accepted"
            ? "You’ve accepted every action."
            : `${acceptedCount} of ${actions.length} actions accepted`}
        </p>
        <p className="max-w-3xl text-sm text-dark/75">
          This plan was written by AI for {plan.year} and can be wrong. Edit it, or remove anything that doesn’t
          fit. It’s private to this project, and yearlyy never acts on it for you. It isn’t medical or financial
          advice.
        </p>
        <div className="flex flex-wrap items-start gap-3">
          <ConfirmButton
            label="Make a new plan"
            question="Replace this plan? Your edits and accepted actions will be lost."
            confirmLabel="Replace plan"
            disabled={isBusy}
            className="!px-5 !py-2.5"
            onConfirm={onGenerate}
          />
          <ConfirmButton
            label="Delete plan"
            question="Delete this plan? This can’t be undone."
            confirmLabel="Delete plan"
            disabled={isBusy}
            className="!px-5 !py-2.5"
            onConfirm={onDelete}
          />
        </div>
      </Card>
      <p role="status" className="sr-only">
        {message}
      </p>

      <PlanTimeline actions={actions} />
      {plan.focusAreas.length === 0 && <Card>You’ve removed every action. Make a new plan to start again.</Card>}
      {plan.focusAreas.map((area) => (
        <FocusAreaCard
          key={area.id}
          area={area}
          isBusy={isBusy}
          onChangeAction={handleChange}
          onShowEvidence={(title, evidence) => setShown({ title, evidence })}
        />
      ))}
      {plan.limitations && (
        <Card>
          <h2 className="font-semibold">What this plan can’t account for</h2>
          <p className="mt-2 text-dark/80">{plan.limitations}</p>
        </Card>
      )}
      {shown && <EvidenceDrawer title={shown.title} evidence={shown.evidence} onClose={() => setShown(null)} />}
    </div>
  );
}

function PlanPage({ projectId }: { projectId: string }) {
  const { state, reload, busy, error, limitation, generate, changeAction, deletePlan } = useActionPlan(projectId);

  if (state.status === "error") return <ErrorNotice message={state.error.message} onRetry={reload} />;
  if (state.status !== "success") return <LoadingBlock label="Loading your plan" />;
  if (busy === "generating") {
    return (
      <Card role="status" className="space-y-5">
        <h2 className="text-2xl font-semibold tracking-tight">Making your plan</h2>
        <Progress label="Plan in progress" />
        <p className="text-dark/75">
          This can take up to a minute. Every recommendation is checked against your entries before you see it.
        </p>
      </Card>
    );
  }
  const { plan, isGenerating } = state.data;
  if (isGenerating) {
    return (
      <Card role="status" className="space-y-4">
        <p>Your plan is still being made.</p>
        <Button variant="secondary" onClick={reload}>
          Check again
        </Button>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {error && <ErrorNotice message={error} />}
      {limitation && (
        <Card role="alert" className="space-y-4">
          <p>{limitation}</p>
          <Link href={`/project/${projectId}/upload`} className={secondaryButtonStyles}>
            Upload more data
          </Link>
        </Card>
      )}
      {plan ? (
        <Plan
          plan={plan}
          isBusy={busy !== null}
          onGenerate={() => generate(true)}
          onDelete={deletePlan}
          onChangeAction={changeAction}
        />
      ) : (
        <PlanStarter projectId={projectId} isBusy={busy !== null} onGenerate={() => generate(false)} />
      )}
    </div>
  );
}

export function ActionPlanView() {
  return <ProjectGate>{({ project }) => <PlanPage projectId={project.id} />}</ProjectGate>;
}
