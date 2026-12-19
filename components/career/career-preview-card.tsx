// Responsibility: shows which rows of a career CSV are valid, and why any others will be left out.
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EVIDENCE_STATUSES, MIN_CAREER_ROWS } from "@/lib/constants";
import { EVIDENCE_STATUS_LABELS } from "@/lib/labels";
import type { CareerPreview } from "@/lib/types";

const MAX_ISSUES_SHOWN = 10;

interface CareerPreviewCardProps {
  fileName: string;
  preview: CareerPreview;
  isReplacing: boolean;
  isSaving: boolean;
  onSave: () => void;
  onCancel: () => void;
}

export function CareerPreviewCard({ fileName, preview, isReplacing, isSaving, onSave, onCancel }: CareerPreviewCardProps) {
  const { validCount, issues, ignoredColumns, statusCounts, sample } = preview;
  const canSave = validCount >= MIN_CAREER_ROWS;
  const hiddenIssues = issues.length - MAX_ISSUES_SHOWN;

  return (
    <Card className="space-y-6">
      <div>
        <h2 className="break-words text-2xl font-semibold tracking-tight">Check {fileName}</h2>
        <p className="mt-2 text-dark/75">
          {validCount} valid {validCount === 1 ? "row" : "rows"}
          {issues.length > 0 && `, ${issues.length} left out`}.
          {ignoredColumns.length > 0 && ` Columns not needed, and never saved: ${ignoredColumns.join(", ")}.`}
        </p>
      </div>

      {issues.length > 0 && (
        <div role="alert" className="rounded-2xl border border-dark/40 p-5">
          <h3 className="font-semibold">Rows that will be left out</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {issues.slice(0, MAX_ISSUES_SHOWN).map(({ row, message }) => (
              <li key={row} className="break-words">
                Row {row}: {message}
              </li>
            ))}
          </ul>
          {hiddenIssues > 0 && <p className="mt-2">And {hiddenIssues} more.</p>}
        </div>
      )}

      {validCount > 0 && (
        <>
          <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {EVIDENCE_STATUSES.map((status) => (
              <div key={status} className="rounded-2xl border border-subtle bg-background p-4">
                <dt className="text-sm">{EVIDENCE_STATUS_LABELS[status]}</dt>
                <dd className="mt-1 text-2xl font-semibold">{statusCounts[status]}</dd>
              </div>
            ))}
          </dl>
          <div
            role="region"
            aria-label="Dataset preview"
            tabIndex={0}
            className="overflow-x-auto rounded-2xl border border-subtle"
          >
            <table className="w-full text-left text-sm">
              <caption className="sr-only">First {sample.length} valid rows</caption>
              <thead>
                <tr className="border-b border-subtle">
                  {["ID", "Category", "Observation", "Evidence"].map((heading) => (
                    <th key={heading} scope="col" className="px-4 py-3">
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sample.map(({ sourceId, category, observation, status }) => (
                  <tr key={sourceId} className="border-b border-subtle last:border-0">
                    <td className="px-4 py-3 font-medium">{sourceId}</td>
                    <td className="px-4 py-3 capitalize">{category}</td>
                    <td className="min-w-64 px-4 py-3">{observation}</td>
                    <td className="min-w-40 px-4 py-3">{EVIDENCE_STATUS_LABELS[status]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {!canSave && <p className="font-medium">At least {MIN_CAREER_ROWS} valid rows are needed.</p>}
      {isReplacing && canSave && (
        <p className="font-medium">Saving replaces your current dataset and deletes the review made from it.</p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button onClick={onSave} disabled={isSaving || !canSave}>
          {isSaving ? "Saving…" : `Save ${validCount} rows`}
        </Button>
        <Button variant="secondary" onClick={onCancel} disabled={isSaving}>
          Cancel
        </Button>
      </div>
    </Card>
  );
}
