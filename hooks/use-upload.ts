"use client";
// Responsibility: previews and uploads a file, exposing the state of the request.
import type { AsyncState, DataSource } from "@/lib/types";

// Placeholder: will call POST /api/uploads/preview, then POST /api/uploads.
export function useUpload(_projectId: string): AsyncState<DataSource> {
  return { status: "idle" };
}
