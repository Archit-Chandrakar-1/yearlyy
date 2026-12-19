// Responsibility: rejects evidence the model made up. A reference is valid only when it names a
// record that was sent and its quote appears in one of that record's fields.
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
