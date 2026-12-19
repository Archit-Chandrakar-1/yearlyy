"use client";
// Responsibility: panel listing the career records behind a conclusion or action.
import { Modal } from "@/components/ui/modal";
import { EVIDENCE_STATUS_LABELS } from "@/lib/labels";
import type { CareerSource } from "@/lib/types";

export function CareerSources({ title, sources, onClose }: { title: string; sources: CareerSource[]; onClose: () => void }) {
  return (
    <Modal title={title} onClose={onClose}>
      <p className="text-dark/75">Records from your dataset that support this.</p>
      <ul className="mt-6 space-y-4">
        {sources.map(({ sourceId, observation, evidence, status }) => (
          <li key={sourceId} className="rounded-2xl border border-subtle bg-background p-5">
            <p className="text-sm font-semibold">
              {sourceId}, {EVIDENCE_STATUS_LABELS[status].toLowerCase()}
            </p>
            <p className="mt-2 break-words font-semibold">{observation}</p>
            <blockquote className="mt-3 break-words border-l-4 border-primary pl-4">{evidence}</blockquote>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
