"use client";
// Responsibility: checks and saves a career dataset, and loads or makes its review.
import { useCallback, useEffect, useState } from "react";
import { apiRequest, toErrorDetails } from "@/lib/api-client";
import { CAREER_CONSENT_VERSION } from "@/lib/constants";
import type { AsyncState, CareerPreview, CareerResult, CareerState } from "@/lib/types";
import { checkUploadFile } from "@/lib/validators/upload-file";

const PATH = "/api/career";

export function useCareer(projectId: string) {
  const [state, setState] = useState<AsyncState<CareerState>>({ status: "loading" });
  const [pending, setPending] = useState<{ file: File; preview: CareerPreview } | null>(null);
  const [busy, setBusy] = useState<"checking" | "saving" | "analysing" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [limitation, setLimitation] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const data = await apiRequest<CareerState>(`${PATH}?projectId=${projectId}`);
      setState({ status: "success", data });
    } catch (failure) {
      setState({ status: "error", error: toErrorDetails(failure) });
    }
  }, [projectId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  async function run(step: "checking" | "saving" | "analysing", task: () => Promise<void>): Promise<void> {
    if (busy) return;
    setBusy(step);
    setError(null);
    setLimitation(null);
    try {
      await task();
    } catch (failure) {
      setError(toErrorDetails(failure).message);
    } finally {
      setBusy(null);
    }
  }

  function createForm(file: File): FormData {
    const form = new FormData();
    form.set("projectId", projectId);
    form.set("file", file);
    return form;
  }

  async function check(file: File): Promise<void> {
    // Checked here too, because the host rejects oversized requests before our server sees them.
    const result = checkUploadFile(file);
    if (!result.ok) return setError(result.message);
    await run("checking", async () => {
      const preview = await apiRequest<CareerPreview>(`${PATH}/dataset/preview`, {
        method: "POST",
        body: createForm(file),
      });
      setPending({ file, preview });
    });
  }

  const save = () =>
    run("saving", async () => {
      if (!pending) return;
      const data = await apiRequest<CareerState>(`${PATH}/dataset`, {
        method: "POST",
        body: createForm(pending.file),
      });
      setPending(null);
      setState({ status: "success", data });
    });

  const analyse = (regenerate: boolean) =>
    run("analysing", async () => {
      const result = await apiRequest<CareerResult>(PATH, {
        method: "POST",
        // The page only allows this once the notice has been accepted.
        body: { projectId, regenerate, consentVersion: CAREER_CONSENT_VERSION },
      });
      if (result.status === "insufficient") return setLimitation(result.message);
      setState((current) =>
        current.status === "success"
          ? {
              status: "success",
              data: { ...current.data, review: result.review, hasConsent: true, hasFailed: false, isRunning: false },
            }
          : current,
      );
    });

  function cancel() {
    setPending(null);
    setError(null);
  }

  return { state, reload, pending, busy, error, limitation, check, save, cancel, analyse };
}
