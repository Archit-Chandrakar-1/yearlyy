"use client";
// Responsibility: loads a project's analysis status and stored insights.
import { useCallback, useEffect, useState } from "react";
import { apiRequest, toErrorDetails } from "@/lib/api-client";
import type { AnalysisState, AsyncState } from "@/lib/types";

export function useAnalysis(projectId: string) {
  const [state, setState] = useState<AsyncState<AnalysisState>>({ status: "loading" });

  const reload = useCallback(async () => {
    try {
      const data = await apiRequest<AnalysisState>(`/api/analysis/${projectId}`, { projectId });
      setState({ status: "success", data });
    } catch (error) {
      setState({ status: "error", error: toErrorDetails(error) });
    }
  }, [projectId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { state, reload };
}
