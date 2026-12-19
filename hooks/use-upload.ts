"use client";
// Responsibility: previews a file, then saves it without the excluded columns.
import { useState } from "react";
import { apiRequest, toErrorDetails } from "@/lib/api-client";
import type { DataSource, DataSourceKind, UploadPreview } from "@/lib/types";
import { checkUploadFile } from "@/lib/validators/upload-file";

export interface PendingUpload {
  file: File;
  kind: DataSourceKind;
  preview: UploadPreview;
}

export function useUpload(projectId: string) {
  const [pending, setPending] = useState<PendingUpload | null>(null);
  const [busy, setBusy] = useState<"previewing" | "saving" | null>(null);
  const [error, setError] = useState<string | null>(null);

  function createForm(file: File, kind: DataSourceKind): FormData {
    const form = new FormData();
    form.set("projectId", projectId);
    form.set("kind", kind);
    form.set("file", file);
    return form;
  }

  async function run<Result>(step: "previewing" | "saving", task: () => Promise<Result>): Promise<Result | null> {
    setBusy(step);
    setError(null);
    try {
      return await task();
    } catch (failure) {
      setError(toErrorDetails(failure).message);
      return null;
    } finally {
      setBusy(null);
    }
  }

  async function preview(file: File, kind: DataSourceKind): Promise<void> {
    // Checked here too, because the host rejects oversized requests before our server sees them.
    const check = checkUploadFile(file);
    if (!check.ok) return setError(check.message);
    const result = await run("previewing", () =>
      apiRequest<UploadPreview>("/api/uploads/preview", { method: "POST", projectId, body: createForm(file, kind) }),
    );
    if (result) setPending({ file, kind, preview: result });
  }

  async function save(excludedColumns: string[]): Promise<DataSource | null> {
    if (!pending) return null;
    const form = createForm(pending.file, pending.kind);
    form.set("excludedColumns", JSON.stringify(excludedColumns));
    const result = await run("saving", () =>
      apiRequest<{ dataSource: DataSource }>("/api/uploads", { method: "POST", projectId, body: form }),
    );
    if (result) setPending(null);
    return result?.dataSource ?? null;
  }

  function cancel() {
    setPending(null);
    setError(null);
  }

  return { pending, busy, error, preview, save, cancel };
}
