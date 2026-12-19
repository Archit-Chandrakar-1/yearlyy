// Responsibility: rejects evidence the model made up. A reference must name a record that was sent.
import "server-only";
import type { AiContext } from "@/lib/ai/context-builder";
import type { EvidenceReference } from "@/lib/types";

const MAX_EXCERPT = 240;

/**
 * Keeps only IDs that were supplied to the model, and copies an excerpt from each record. Taking
 * the excerpt from the record means a quote shown to the user can never be invented.
 */
export function resolveEvidenceIds(evidenceIds: string[], context: AiContext): EvidenceReference[] {
  return [...new Set(evidenceIds)].flatMap((ref) => {
    const item = context.items.find((candidate) => candidate.ref === ref);
    const recordId = context.idByRef.get(ref);
    if (!item || !recordId) return [];
    const excerpt = String(item.fields.description ?? item.fields.evidence ?? item.fields.title ?? "");
    return [{ recordId, quote: excerpt.slice(0, MAX_EXCERPT), reason: "" }];
  });
}
