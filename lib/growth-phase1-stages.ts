/** One vocabulary for the existing bridge. Do not append any properties to these observed stages. */
export const phase1ObservedStages = [
  'landing_view', 'search_started', 'phase1_search_submitted', 'show_more_clicked', 'save_clicked',
  'auth_prompt_viewed', 'auth_started', 'auth_cancelled', 'auth_failed', 'return_to_results',
] as const;
const names: ReadonlySet<string> = new Set(phase1ObservedStages);
export function isPhase1ObservedStage(value: unknown): value is typeof phase1ObservedStages[number] {
  return typeof value === 'string' && names.has(value);
}
