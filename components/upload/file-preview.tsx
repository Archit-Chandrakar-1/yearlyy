"use client";
// Responsibility: shows sample rows before saving, and lets the user leave columns out.
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { PendingUpload } from "@/hooks/use-upload";
import { formatDate } from "@/lib/labels";
import { cn } from "@/lib/utils";

interface FilePreviewProps {
  projectId: string;
  pending: PendingUpload;
  year: number;
  isSaving: boolean;
  onSave: (excludedColumns: string[]) => void;
  onCancel: () => void;
}

export function FilePreview({ projectId, pending, year, isSaving, onSave, onCancel }: FilePreviewProps) {
  const { columns, sampleRows, recordCount, skippedCount, dateRange, isCareerDataset } = pending.preview;
  const sensitive = columns.filter((column) => column.isSensitive).map((column) => column.name);
  const [excluded, setExcluded] = useState<string[]>(sensitive);

  const toggle = (name: string) =>
    setExcluded((current) =>
      current.includes(name) ? current.filter((column) => column !== name) : [...current, name],
    );
  const canSave = recordCount > 0 && excluded.length < columns.length;

  return (
    <Card className="space-y-6">
      <div>
        <h2 className="break-words text-2xl font-semibold tracking-tight">Check {pending.file.name}</h2>
        <p className="mt-2 text-dark/75">
          {recordCount} {recordCount === 1 ? "entry" : "entries"} to save
          {dateRange && `, from ${formatDate(dateRange.from)} to ${formatDate(dateRange.to)}`}.
          {skippedCount > 0 && ` Skipping ${skippedCount} outside ${year} or empty.`}
          {recordCount > 0 && !dateRange && " No dates were found, so monthly patterns won’t be visible."}
        </p>
      </div>

      {isCareerDataset && (
        <p className="rounded-2xl bg-primary/25 px-5 py-4">
          This looks like a career dataset.{" "}
          <Link href={`/project/${projectId}/career`} className="font-semibold underline underline-offset-2">
            Add it on Career Review
          </Link>{" "}
          to get your career review and ask questions about it.
        </p>
      )}

      <fieldset>
        <legend className="font-medium">Columns to keep</legend>
        <p className="mt-1 text-sm text-dark/75">
          Columns you untick are never saved or analysed.
          {sensitive.length > 0 && " We unticked the ones that look like personal details."}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {columns.map(({ name }) => (
            <label
              key={name}
              className="flex cursor-pointer items-center gap-2 break-all rounded-full border border-dark/25 px-4 py-2"
            >
              <input
                type="checkbox"
                checked={!excluded.includes(name)}
                onChange={() => toggle(name)}
                className="h-4 w-4 shrink-0 accent-dark"
              />
              {name}
            </label>
          ))}
        </div>
      </fieldset>

      <div
        role="region"
        aria-label="File preview"
        tabIndex={0}
        className="overflow-x-auto rounded-2xl border border-subtle"
      >
        <table className="w-full text-left text-sm">
          <caption className="sr-only">First {sampleRows.length} rows of the file</caption>
          <thead>
            <tr className="border-b border-subtle">
              {columns.map(({ name }) => (
                <th key={name} scope="col" className={cn("whitespace-nowrap px-4 py-3", excluded.includes(name) && "text-dark/60 line-through")}>
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sampleRows.map((row, index) => (
              <tr key={index} className="border-b border-subtle last:border-0">
                {columns.map(({ name }) => (
                  <td key={name} className="min-w-32 max-w-72 px-4 py-3 align-top">
                    {excluded.includes(name) ? <span className="text-dark/60">Left out</span> : row[name]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap gap-3">
        <Button onClick={() => onSave(excluded)} disabled={isSaving || !canSave}>
          {isSaving ? "Saving…" : "Save entries"}
        </Button>
        <Button variant="secondary" onClick={onCancel} disabled={isSaving}>
          Cancel
        </Button>
      </div>
    </Card>
  );
}
