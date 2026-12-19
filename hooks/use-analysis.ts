"use client";
// Responsibility: starts an analysis and loads its insights.
import type { AsyncState, Insight } from "@/lib/types";

// Placeholder: will call POST /api/analysis and GET /api/analysis/[projectId].
export function useAnalysis(_projectId: string): AsyncState<Insight[]> {
  return { status: "idle" };
}
