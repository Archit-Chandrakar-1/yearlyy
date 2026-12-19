// Responsibility: rejects evidence the model made up. A reference must name a record that was sent,
// and any quote the model supplies must appear in that record.
import "server-only";
import type { AiContext } from "@/lib/ai/context-builder";
import type { EvidenceReference } from "@/lib/types";

// Shorter quotes, such as "a", match almost anything. They must equal a whole field instead.
const MIN_PARTIAL_QUOTE = 4;

const normalise = (value: unknown) => String(value).toLowerCase().replace(/\s+/g, " ").trim();

/** Returns only valid references, with prompt references replaced by database record IDs. */
export function validateEvidence(evidence: EvidenceReference[], context: AiContext): EvidenceReference[] {
  return evidence.flatMap((reference) => {
    const item = context.items.find(({ ref }) => ref === reference.recordId);
    const recordId = context.idByRef.get(reference.recordId);
    const quote = normalise(reference.quote);
    const isQuoted =
      quote !== "" &&
      item &&
      Object.values(item.fields)
        .map(normalise)
        .some((value) => value === quote || (quote.length >= MIN_PARTIAL_QUOTE && value.includes(quote)));
    return isQuoted && recordId ? [{ ...reference, recordId }] : [];
  });
}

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
    const excerpt = String(item.fields.description ?? item.fields.title ?? "");
    return [{ recordId, quote: excerpt.slice(0, MAX_EXCERPT), reason: "" }];
  });
}
