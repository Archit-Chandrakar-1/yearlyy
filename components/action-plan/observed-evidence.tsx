// Responsibility: names the entries behind a recommendation, with a button for the full details.
import { formatDate } from "@/lib/labels";
import type { SourcedEvidence } from "@/lib/types";

interface ObservedEvidenceProps {
  evidence: SourcedEvidence[];
  /** What the evidence supports, for screen readers. */
  subject: string;
  onShow: () => void;
}

export function ObservedEvidence({ evidence, subject, onShow }: ObservedEvidenceProps) {
  if (evidence.length === 0) {
    return <p className="text-sm text-dark/75">The entries behind this are no longer in your project.</p>;
  }
  return (
    <div className="text-sm">
      <p className="font-semibold">Observed evidence</p>
      <ul className="mt-1 space-y-1 text-dark/80">
        {evidence.map(({ recordId, record }) => (
          <li key={recordId} className="break-words">
            <span className="line-clamp-2">{record.title}</span>
            {record.occurredOn && <span className="text-dark/70">{formatDate(record.occurredOn)}</span>}
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={onShow}
        aria-haspopup="dialog"
        className="mt-2 rounded font-medium underline underline-offset-2"
      >
        See details<span className="sr-only"> for {subject}</span>
      </button>
    </div>
  );
}
