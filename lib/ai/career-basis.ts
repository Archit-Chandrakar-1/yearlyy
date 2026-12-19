// Responsibility: decides how well supported a career statement is from the status of its sources,
// so the model cannot call something confirmed or certain when the records do not.
import "server-only";
import { LEVELS } from "@/lib/constants";
import type { CareerBasis, CareerSource, EvidenceStatus, Level } from "@/lib/types";

const BASIS_BY_STATUS: Record<EvidenceStatus, CareerBasis> = {
  confirmed: "confirmed",
  inferred_from_pattern: "interpretation",
  recommended_from_evidence: "interpretation",
  not_sufficiently_evidenced: "insufficient",
};
const BASES: CareerBasis[] = ["confirmed", "interpretation", "insufficient"];
const HIGHEST_CONFIDENCE: Record<CareerBasis, Level> = {
  confirmed: "high",
  interpretation: "medium",
  insufficient: "low",
};

/** The strongest status among the sources a conclusion cites. */
export const getBasis = (sources: Pick<CareerSource, "status">[]): CareerBasis =>
  BASES.find((basis) => sources.some(({ status }) => BASIS_BY_STATUS[status] === basis)) ?? "insufficient";

/** The model may be less sure than its sources allow, but never more. */
export function limitConfidence(claimed: Level, basis: CareerBasis): Level {
  return LEVELS[Math.max(LEVELS.indexOf(claimed), LEVELS.indexOf(HIGHEST_CONFIDENCE[basis]))];
}
