// Responsibility: rejects evidence the model made up. A reference is valid only when its
// recordId belongs to the project and its quote appears in that record.
import "server-only";
import { notImplemented } from "@/lib/api-response";
import type { EvidenceReference, NormalizedRecord } from "@/lib/types";

/** Returns only valid references. Callers should drop any insight left without evidence. */
export function validateEvidence(
  _evidence: EvidenceReference[],
  _records: NormalizedRecord[],
): EvidenceReference[] {
  throw notImplemented("Evidence validation");
}
