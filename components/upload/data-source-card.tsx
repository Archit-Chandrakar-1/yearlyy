// Responsibility: summary of one uploaded source: name, kind and record count.
import { SOURCE_KIND_LABELS } from "@/lib/labels";
import type { DataSource } from "@/lib/types";

export function DataSourceCard({ source }: { source: DataSource }) {
  return (
    <li className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 rounded-2xl border border-subtle bg-light px-5 py-4">
      <span className="break-all font-medium">{source.fileName}</span>
      <span className="text-dark/75">
        {SOURCE_KIND_LABELS[source.kind]}, {source.recordCount} {source.recordCount === 1 ? "entry" : "entries"}
      </span>
    </li>
  );
}
