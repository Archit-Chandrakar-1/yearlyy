"use client";
// Responsibility: one recommended action, with its evidence and the edit, accept and remove controls.
import { Check } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { ObservedEvidence } from "@/components/action-plan/observed-evidence";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import type { ActionChange } from "@/hooks/use-action-plan";
import { HORIZON_DAYS, LEVELS, MAX_ACTION_LENGTH, MAX_SCHEDULE_LENGTH } from "@/lib/constants";
import { LEVEL_LABELS } from "@/lib/labels";
import type { Level, PlanAction, SourcedEvidence } from "@/lib/types";

const SMALL_BUTTON = "!px-5 !py-2.5";
const LABEL = "mb-2 block text-sm font-medium";

interface PlanActionItemProps {
  item: PlanAction;
  isBusy: boolean;
  onChange: (change: ActionChange) => Promise<boolean>;
  onShowEvidence: (title: string, evidence: SourcedEvidence[]) => void;
}

export function PlanActionItem({ item, isBusy, onChange, onShowEvidence }: PlanActionItemProps) {
  const [isEditing, setIsEditing] = useState(false);
  const id = useId();

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const isSaved = await onChange({
      operation: "edit",
      action: String(form.get("action")),
      schedule: String(form.get("schedule")),
      effort: form.get("effort") as Level,
    });
    if (isSaved) setIsEditing(false);
  }

  if (isEditing) {
    return (
      <li className="rounded-2xl border border-subtle bg-background p-5">
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label htmlFor={`${id}-action`} className={LABEL}>
              Action
            </label>
            <textarea
              id={`${id}-action`}
              name="action"
              defaultValue={item.action}
              required
              autoFocus
              minLength={3}
              maxLength={MAX_ACTION_LENGTH}
              rows={3}
              className="w-full rounded-2xl border border-dark/50 bg-light px-4 py-3"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor={`${id}-schedule`} className={LABEL}>
                How often, or by when
              </label>
              <Input
                id={`${id}-schedule`}
                name="schedule"
                defaultValue={item.schedule}
                required
                maxLength={MAX_SCHEDULE_LENGTH}
              />
            </div>
            <div>
              <label htmlFor={`${id}-effort`} className={LABEL}>
                Effort
              </label>
              <Select id={`${id}-effort`} name="effort" defaultValue={item.effort}>
                {LEVELS.map((level) => (
                  <option key={level} value={level}>
                    {LEVEL_LABELS[level]}
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button type="submit" disabled={isBusy} className={SMALL_BUTTON}>
              Save changes
            </Button>
            <Button variant="secondary" onClick={() => setIsEditing(false)} className={SMALL_BUTTON}>
              Cancel
            </Button>
          </div>
        </form>
      </li>
    );
  }

  return (
    <li className="rounded-2xl border border-subtle bg-background p-5">
      <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_14rem]">
        <div className="min-w-0">
          <p className="text-sm font-semibold">Recommended action{item.horizon && `, within ${HORIZON_DAYS[item.horizon][1]} days`}
            {item.isEdited && ", edited by you"}</p>
          <p className="mt-1 break-words text-lg font-medium">{item.action}</p>
          <p className="mt-2 break-words text-sm text-dark/80">
            {item.schedule}. {LEVEL_LABELS[item.effort]} effort.
          </p>
          {!item.isEdited && <p className="mt-2 text-sm text-dark/80">May help: {item.expectedImpact}</p>}
        </div>
        <ObservedEvidence
          evidence={item.evidence}
          subject={item.action}
          onShow={() => onShowEvidence(item.action, item.evidence)}
        />
      </div>
      <div className="mt-5 flex flex-wrap items-start gap-3">
        <Button
          variant={item.isAccepted ? "primary" : "secondary"}
          disabled={isBusy}
          onClick={() => onChange({ operation: "accept", isAccepted: !item.isAccepted })}
          className={`${SMALL_BUTTON} gap-2`}
        >
          {item.isAccepted && <Check aria-hidden className="h-4 w-4" />}
          {item.isAccepted ? "Accepted" : "Accept"}
          <span className="sr-only">
            {" "}
            {item.action}
            {item.isAccepted && ". Press to undo"}
          </span>
        </Button>
        <Button variant="secondary" disabled={isBusy} onClick={() => setIsEditing(true)} className={SMALL_BUTTON}>
          Edit<span className="sr-only"> {item.action}</span>
        </Button>
        <ConfirmButton
          label="Remove"
          subject={item.action}
          question="Remove this action? This can’t be undone."
          confirmLabel="Remove"
          disabled={isBusy}
          className={SMALL_BUTTON}
          onConfirm={() => onChange({ operation: "remove" })}
        />
      </div>
    </li>
  );
}
