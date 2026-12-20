/** Pure presentation contract. Receives aggregate cohort results, never raw events or browser/account IDs. */
export type CohortComparison = {
  /** Proved complete collection, including outcome maturity, for both counts. */
  covered: boolean;
  /** Count of eligible cohort units that entered the stage. */
  eligible: number | null;
  /** Count of the SAME units that reached the specified next stage. */
  progressed: number | null;
};

function validCount(value: number | null): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

export function phase1StageRate(cohort: CohortComparison) {
  const {covered,eligible,progressed} = cohort;
  if (!covered || !validCount(eligible) || !validCount(progressed) || progressed > eligible) return null;
  return {
    eligible,
    progressed,
    progressionRate: eligible === 0 ? null : progressed / eligible,
    dropOffRate: eligible === 0 ? null : (eligible - progressed) / eligible,
  };
}

/** Only compare equivalent mature cohorts; observed direct paths are not marketing attribution. */
export function phase1RateDelta(before: CohortComparison, after: CohortComparison, equivalentCohorts: boolean) {
  if (!equivalentCohorts) return null;
  const a = phase1StageRate(before)?.progressionRate;
  const b = phase1StageRate(after)?.progressionRate;
  return a == null || b == null ? null : {percentagePoints: 100 * (b - a), relativeChange: a === 0 ? null : (b - a) / a};
}
