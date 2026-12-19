"use client";
// Responsibility: loads, generates, edits and deletes a project's action plan, one request at a time.
import { useCallback, useEffect, useState } from "react";
import { apiRequest, toErrorDetails } from "@/lib/api-client";
import type { ActionPlan, ActionPlanState, AsyncState, Level } from "@/lib/types";

const PATH = "/api/action-plan";

export type ActionChange =
  | { operation: "edit"; action: string; schedule: string; effort: Level }
  | { operation: "accept"; isAccepted: boolean }
  | { operation: "remove" };

type CreateReply = { status: "complete"; plan: ActionPlan } | { status: "insufficient"; message: string };

export function useActionPlan(projectId: string) {
  const [state, setState] = useState<AsyncState<ActionPlanState>>({ status: "loading" });
  const [busy, setBusy] = useState<"generating" | "saving" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [limitation, setLimitation] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const data = await apiRequest<ActionPlanState>(`${PATH}?projectId=${projectId}`, { projectId });
      setState({ status: "success", data });
    } catch (failure) {
      setState({ status: "error", error: toErrorDetails(failure) });
    }
  }, [projectId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  /** Returns whether the task succeeded. */
  async function run(step: "generating" | "saving", task: () => Promise<void>): Promise<boolean> {
    if (busy) return false;
    setBusy(step);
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

  const generate = (replaceExisting: boolean) =>
    run("generating", async () => {
      const reply = await apiRequest<CreateReply>(PATH, {
        method: "POST",
        projectId,
        body: { projectId, replaceExisting },
      });
      if (reply.status === "insufficient") setLimitation(reply.message);
      else setState({ status: "success", data: { plan: reply.plan, isGenerating: false } });
    });

  const changeAction = (actionId: string, change: ActionChange) =>
    run("saving", async () => {
      const data = await apiRequest<ActionPlanState>(PATH, {
        method: "PATCH",
        projectId,
        body: { projectId, actionId, ...change },
      });
      setState({ status: "success", data });
    });

  const deletePlan = () =>
    run("saving", async () => {
      await apiRequest(PATH, { method: "DELETE", projectId, body: { projectId } });
      setState({ status: "success", data: { plan: null, isGenerating: false } });
    });

  return { state, reload, busy, error, limitation, generate, changeAction, deletePlan };
}
