// Responsibility: the plan's actions grouped into the next 7, 30 and 90 days.
import { Card } from "@/components/ui/card";
import { HORIZON_DAYS, PLAN_HORIZONS } from "@/lib/constants";
import type { PlanAction } from "@/lib/types";

export function PlanTimeline({ actions }: { actions: PlanAction[] }) {
  // Plans made before actions had a horizon have nothing to group.
  if (!actions.some(({ horizon }) => horizon)) return null;
  return (
    <Card>
      <h2 className="text-2xl font-semibold tracking-tight">What to do first</h2>
      <p className="mt-2 text-dark/75">Counted from the day this plan was made. The evidence for each step is below.</p>
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {PLAN_HORIZONS.map((horizon) => {
          const steps = actions.filter((action) => action.horizon === horizon);
          return (
            <section key={horizon} className="rounded-2xl border border-subtle bg-background p-5">
              <h3 className="font-semibold">Within {HORIZON_DAYS[horizon][1]} days</h3>
              {steps.length ? (
                <ul className="mt-3 list-disc space-y-2 pl-5">
                  {steps.map(({ id, action }) => (
                    <li key={id} className="break-words">
                      {action}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-dark/75">No step here: your evidence doesn’t point to one.</p>
              )}
            </section>
          );
        })}
      </div>
    </Card>
  );
}
