"use client";
// Responsibility: creates a review filled with made-up entries, using the normal project and upload APIs.
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ErrorNotice } from "@/components/ui/error-notice";
import { apiRequest, toErrorDetails } from "@/lib/api-client";
import type { DataSourceKind, Project } from "@/lib/types";

/** Copies of the files in demo/, kept in public/sample-data/. */
const FILES: Array<{ name: string; kind: DataSourceKind; excludedColumns: string[] }> = [
  { name: "calendar.csv", kind: "calendar", excludedColumns: ["Attendees"] },
  { name: "expenses.csv", kind: "expenses", excludedColumns: [] },
  { name: "journal.txt", kind: "journal", excludedColumns: [] },
  { name: "projects.json", kind: "project_log", excludedColumns: [] },
];
const SAMPLE_YEAR = 2026;

async function uploadSample(projectId: string, { name, kind, excludedColumns }: (typeof FILES)[number]): Promise<void> {
  const response = await fetch(`/sample-data/${name}`);
  if (!response.ok) throw new Error("Sample file missing");
  const form = new FormData();
  form.set("projectId", projectId);
  form.set("kind", kind);
  form.set("file", new File([await response.blob()], name));
  form.set("excludedColumns", JSON.stringify(excludedColumns));
  await apiRequest("/api/uploads", { method: "POST", body: form });
}

export function SampleStarter() {
  const router = useRouter();
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setIsBusy(true);
    setError(null);
    let projectId: string | null = null;
    try {
      const { project } = await apiRequest<{ project: Project }>("/api/projects", {
        method: "POST",
        body: { title: `Sample ${SAMPLE_YEAR}`, year: SAMPLE_YEAR, focus: "both" },
      });
      projectId = project.id;
      await Promise.all(FILES.map((file) => uploadSample(project.id, file)));
      router.push(`/project/${project.id}/analysing`);
    } catch (failure) {
      // Leave no half-filled sample behind.
      if (projectId) await fetch(`/api/projects/${projectId}`, { method: "DELETE" }).catch(() => undefined);
      setError(toErrorDetails(failure).message);
      setIsBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {error && <ErrorNotice message={error} />}
      <Button onClick={start} disabled={isBusy}>
        {isBusy ? "Adding sample data…" : "Create a sample review"}
      </Button>
    </div>
  );
}
