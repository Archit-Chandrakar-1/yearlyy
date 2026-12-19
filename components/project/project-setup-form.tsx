"use client";
// Responsibility: collects the project details, creates the project and opens its upload page.
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { ErrorNotice } from "@/components/ui/error-notice";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { apiRequest, saveOwnerToken, toErrorDetails } from "@/lib/api-client";
import type { Project } from "@/lib/types";

const YEARS = [2026, 2025, 2024, 2023, 2022];
const LABEL = "mb-2 block font-medium";

export function ProjectSetupForm() {
  const router = useRouter();
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setIsSaving(true);
    setError(null);
    try {
      const { project, ownerToken } = await apiRequest<{ project: Project; ownerToken: string }>("/api/projects", {
        method: "POST",
        body: {
          title: form.get("title"),
          year: Number(form.get("year")),
          focus: form.get("focus"),
          goals: form.get("goals") || undefined,
        },
      });
      saveOwnerToken(project.id, ownerToken);
      // The button stays disabled while the next page loads.
      router.push(`/project/${project.id}/upload`);
    } catch (failure) {
      setError(toErrorDetails(failure).message);
      setIsSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-2xl space-y-6">
      <div>
        <label htmlFor="title" className={LABEL}>
          Name your review
        </label>
        <Input id="title" name="title" required maxLength={120} pattern=".*\S.*" title="Enter a name" placeholder="My 2026" />
      </div>
      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <label htmlFor="year" className={LABEL}>
            Year to review
          </label>
          <Select id="year" name="year">
            {YEARS.map((year) => (
              <option key={year}>{year}</option>
            ))}
          </Select>
        </div>
        <div>
          <label htmlFor="focus" className={LABEL}>
            Focus
          </label>
          <Select id="focus" name="focus" defaultValue="both">
            <option value="both">Personal and professional</option>
            <option value="personal">Personal</option>
            <option value="professional">Professional</option>
          </Select>
        </div>
      </div>
      <div>
        <label htmlFor="goals" className={LABEL}>
          Goals you had for the year <span className="font-normal text-dark/70">(optional)</span>
        </label>
        <textarea
          id="goals"
          name="goals"
          rows={4}
          maxLength={2000}
          className="w-full rounded-2xl border border-dark/50 bg-light px-4 py-3"
        />
      </div>
      <p className="text-dark/75">
        There’s no account yet. Your project opens only in this browser, and clearing its data loses access.
      </p>
      {error && <ErrorNotice message={error} />}
      <Button type="submit" disabled={isSaving}>
        {isSaving ? "Creating…" : "Create and add data"}
      </Button>
    </form>
  );
}
