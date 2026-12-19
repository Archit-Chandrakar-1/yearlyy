"use client";
// Responsibility: one career action, with controls to complete, reschedule, edit, regenerate or
// delete it.
import { Check } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Select } from "@/components/ui/select";
import type { CareerPlanChange } from "@/hooks/use-career-plan";
import { MAX_ACTION_LENGTH, PLAN_HORIZONS } from "@/lib/constants";
import { HORIZON_LABELS } from "@/lib/labels";
import type { CareerAction, PlanHorizon } from "@/lib/types";
import { cn } from "@/lib/utils";

const SMALL_BUTTON = "!px-5 !py-2.5";
const LABEL = "mb-2 block text-sm font-medium";

interface CareerActionCardProps {
  action: CareerAction;
  isBusy: boolean;
  /** False until there is a review to draw on and consent to send it. */
  canRegenerate: boolean;
  isRegenerating: boolean;
  onChange: (change: CareerPlanChange) => Promise<boolean>;
  onRegenerate: () => void;
  onShowSources: () => void;
}

export function CareerActionCard({
  action,
  isBusy,
  canRegenerate,
  isRegenerating,
  onChange,
  onRegenerate,
  onShowSources,
}: CareerActionCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const id = useId();
  const isKept = action.isComplete || action.isEdited;

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const isSaved = await onChange({
      operation: "edit",
      title: String(form.get("title")),
      expectedOutcome: String(form.get("expectedOutcome")),
      completionCriteria: String(form.get("completionCriteria")),
    });
    if (isSaved) setIsEditing(false);
  }

  if (isRegenerating) {
    return (
      <div role="status" className="space-y-4 rounded-2xl border border-subtle bg-background p-5">
        <p>Finding a different action…</p>
        <Progress label="New action in progress" />
      </div>
    );
  }
  if (isEditing) {
    return (
      <form onSubmit={handleSave} className="space-y-4 rounded-2xl border border-subtle bg-background p-5">
        <div>
          <label htmlFor={`${id}-title`} className={LABEL}>
            Action
          </label>
          <Input id={`${id}-title`} name="title" defaultValue={action.title} required autoFocus minLength={3} maxLength={120} />
        </div>
        {(
          [
            ["expectedOutcome", "Expected outcome", action.expectedOutcome],
            ["completionCriteria", "Done when", action.completionCriteria],
          ] as const
        ).map(([name, label, value]) => (
          <div key={name}>
            <label htmlFor={`${id}-${name}`} className={LABEL}>
              {label}
            </label>
            <textarea
              id={`${id}-${name}`}
              name={name}
              defaultValue={value}
              required
              minLength={3}
              maxLength={MAX_ACTION_LENGTH}
              rows={2}
              className="w-full rounded-2xl border border-dark/50 bg-light px-4 py-3"
            />
          </div>
        ))}
        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={isBusy} className={SMALL_BUTTON}>
            Save changes
          </Button>
          <Button variant="secondary" onClick={() => setIsEditing(false)} className={SMALL_BUTTON}>
            Cancel
          </Button>
        </div>
      </form>
    );
  }

  return (
    <article aria-labelledby={`${id}-heading`} className="rounded-2xl border border-subtle bg-background p-5">
      <h4
        id={`${id}-heading`}
        className={cn("break-words text-lg font-semibold", action.isComplete && "text-dark/70 line-through")}
      >
        {action.title}
      </h4>
      {isKept && (
        <p className="mt-1 text-sm font-medium">
          {action.isComplete ? "Complete" : "Changed by you"}. It stays when you regenerate the plan.
        </p>
      )}
      <dl className="mt-4 grid gap-4 sm:grid-cols-2">
        {[
          ["Why it matters", action.whyItMatters],
          ["Related insight", action.relatedInsight],
          ["Expected outcome", action.expectedOutcome],
          ["Done when", action.completionCriteria],
        ].map(([term, detail]) => (
          <div key={term}>
            <dt className="text-sm font-semibold">{term}</dt>
            <dd className="mt-1 break-words text-dark/80">{detail}</dd>
          </div>
        ))}
      </dl>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={onShowSources}
        className="mt-4 rounded text-left text-sm font-medium underline underline-offset-2"
      >
        <span className="sr-only">Show sources for {action.title}: </span>
        Sources: {action.sources.map(({ sourceId }) => sourceId).join(", ")}
      </button>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-priority`} className={LABEL}>
            Priority
          </label>
          <Select
            id={`${id}-priority`}
            value={action.priority}
            disabled={isBusy}
            onChange={({ target }) => onChange({ operation: "edit", priority: target.value as PlanHorizon })}
          >
            {PLAN_HORIZONS.map((horizon) => (
              <option key={horizon} value={horizon}>
                {HORIZON_LABELS[horizon]}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <label htmlFor={`${id}-date`} className={LABEL}>
            Target date
          </label>
          <Input
            // Remounting shows the saved date again if a change is refused.
            key={action.targetDate}
            id={`${id}-date`}
            type="date"
            defaultValue={action.targetDate}
            disabled={isBusy}
            required
            // Saved on leaving the field, so a date being typed is not sent half-finished.
            onBlur={({ target }) => {
              if (target.value && target.value !== action.targetDate) {
                void onChange({ operation: "edit", targetDate: target.value });
              }
            }}
          />
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-start gap-3">
        <Button
          variant={action.isComplete ? "primary" : "secondary"}
          disabled={isBusy}
          onClick={() => onChange({ operation: "complete", isComplete: !action.isComplete })}
          className={`${SMALL_BUTTON} gap-2`}
        >
          {action.isComplete && <Check aria-hidden className="h-4 w-4" />}
          {action.isComplete ? "Completed" : "Mark complete"}
          <span className="sr-only">
            {" "}
            {action.title}
            {action.isComplete && ". Press to undo"}
          </span>
        </Button>
        <Button variant="secondary" disabled={isBusy} onClick={() => setIsEditing(true)} className={SMALL_BUTTON}>
          Edit<span className="sr-only"> {action.title}</span>
        </Button>
        {!isKept && (
          <Button variant="secondary" disabled={isBusy || !canRegenerate} onClick={onRegenerate} className={SMALL_BUTTON}>
            Regenerate<span className="sr-only"> {action.title}</span>
          </Button>
        )}
        <ConfirmButton
          label="Delete"
          subject={action.title}
          question="Delete this action? This can’t be undone."
          confirmLabel="Delete"
          disabled={isBusy}
          className={SMALL_BUTTON}
          onConfirm={() => onChange({ operation: "remove" })}
        />
      </div>
    </article>
  );
}
