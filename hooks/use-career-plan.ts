"use client";
// Responsibility: loads, generates and changes the career action plan, one request at a time.
import { useCallback, useEffect, useState } from "react";
import { apiRequest, toErrorDetails } from "@/lib/api-client";
import { CAREER_CONSENT_VERSION } from "@/lib/constants";
import type { AsyncState, CareerPlan, CareerPlanResult, CareerPlanState, PlanHorizon } from "@/lib/types";

const PATH = "/api/career/plan";

export type CareerPlanChange =
  | {
      operation: "edit";
      title?: string;
      expectedOutcome?: string;
      completionCriteria?: string;
      priority?: PlanHorizon;
      targetDate?: string;
    }
  | { operation: "complete"; isComplete: boolean }
  | { operation: "remove" };

/** What is in progress: the whole plan, or one action by its ID. */
type Busy = { step: "generating"; actionId?: string } | { step: "saving"; actionId: string } | null;

export function useCareerPlan(projectId: string) {
  const [state, setState] = useState<AsyncState<CareerPlanState>>({ status: "loading" });
  const [busy, setBusy] = useState<Busy>(null);
  const [error, setError] = useState<string | null>(null);
  const [limitation, setLimitation] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const data = await apiRequest<CareerPlanState>(`${PATH}?projectId=${projectId}`);
      setState({ status: "success", data });
    } catch (failure) {
      setState({ status: "error", error: toErrorDetails(failure) });
    }
  }, [projectId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const setPlan = (plan: CareerPlan) =>
    setState((current) =>
      current.status === "success"
        ? { status: "success", data: { ...current.data, plan, isGenerating: false, hasConsent: true } }
        : current,
    );

  /** Returns whether the task succeeded. */
  async function run(next: NonNullable<Busy>, task: () => Promise<void>): Promise<boolean> {
    if (busy) return false;
    setBusy(next);
    setError(null);
    setLimitation(null);
    try {
      await task();
      return true;
    } catch (failure) {
      setError(toErrorDetails(failure).message);
      return false;
    } finally {
      setBusy(null);
    }
  }

  const generate = (actionId?: string) =>
    run({ step: "generating", actionId }, async () => {
      const result = await apiRequest<CareerPlanResult>(PATH, {
        method: "POST",
        // The page only allows this once the notice has been accepted.
        body: { projectId, actionId, consentVersion: CAREER_CONSENT_VERSION },
      });
      if (result.status === "insufficient") setLimitation(result.message);
      else setPlan(result.plan);
    });

  const change = (actionId: string, body: CareerPlanChange) =>
    run({ step: "saving", actionId }, async () => {
      const { plan } = await apiRequest<{ plan: CareerPlan }>(PATH, {
        method: "PATCH",
        body: { projectId, actionId, ...body },
      });
      setPlan(plan);
    });

  return { state, reload, busy, error, limitation, generate, change };
}
