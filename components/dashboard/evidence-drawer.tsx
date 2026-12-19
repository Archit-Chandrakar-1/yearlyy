"use client";
// Responsibility: panel listing the source entries and quotes behind an insight.
import { Modal } from "@/components/ui/modal";
import { formatDate } from "@/lib/labels";
import type { SourcedInsight } from "@/lib/types";

export function EvidenceDrawer({ insight, onClose }: { insight: SourcedInsight; onClose: () => void }) {
  return (
    <Modal title={insight.title} onClose={onClose}>
      <p className="text-dark/75">These entries from your data support this insight.</p>
      <ul className="mt-6 space-y-4">
        {insight.evidence.map(({ recordId, quote, reason, record }, index) => (
          <li key={`${recordId}-${index}`} className="rounded-2xl border border-subtle bg-background p-5">
            <p className="break-words font-semibold">{record.title}</p>
            <blockquote className="mt-3 break-words border-l-4 border-primary pl-4">{quote}</blockquote>
            {reason && <p className="mt-3">{reason}</p>}
            <p className="mt-3 break-words text-sm text-dark/75">
              {record.occurredOn ? formatDate(record.occurredOn) : "No date"}, {record.fileName}, entry{" "}
              {record.sourceRow}
            </p>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
