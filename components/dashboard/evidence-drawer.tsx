"use client";
// Responsibility: panel listing the source entries and quotes behind an insight or answer.
import { Modal } from "@/components/ui/modal";
import { EVIDENCE_STATUS_LABELS, formatDate } from "@/lib/labels";
import type { SourcedEvidence } from "@/lib/types";

interface EvidenceDrawerProps {
  title: string;
  evidence: SourcedEvidence[];
  onClose: () => void;
}

export function EvidenceDrawer({ title, evidence, onClose }: EvidenceDrawerProps) {
  return (
    <Modal title={title} onClose={onClose}>
      <p className="text-dark/75">This is based on these entries from your data.</p>
      <ul className="mt-6 space-y-4">
        {evidence.map(({ recordId, quote, reason, record }, index) => (
          <li key={`${recordId}-${index}`} className="rounded-2xl border border-subtle bg-background p-5">
            <p className="break-words font-semibold">{record.title}</p>
            <blockquote className="mt-3 break-words border-l-4 border-primary pl-4">{quote}</blockquote>
            {reason && <p className="mt-3">{reason}</p>}
            <p className="mt-3 break-words text-sm text-dark/75">
              {record.sourceId
                ? `Record ${record.sourceId}${record.status ? `, ${EVIDENCE_STATUS_LABELS[record.status].toLowerCase()}` : ""}`
                : `${record.occurredOn ? formatDate(record.occurredOn) : "No date"}, ${record.fileName}, entry ${record.sourceRow}`}
            </p>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
