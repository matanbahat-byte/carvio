/** Product milestones on the existing Preview collector, never a second event stream. */
export const phase2StageAudience = {
  contextual_tool_impression: 'both',
  contextual_tool_opened: 'both',
  tool_started: 'both',
  tool_completed: 'both',
  autofill_used: 'both',
  job_radar_offer_viewed: 'both',
  job_radar_offer_dismissed: 'both',
  job_radar_opt_in_success: 'account',
  job_radar_opt_in_failed: 'account',
  whatsapp_channel_clicked: 'both',
  returning_user_home_viewed: 'both',
  new_jobs_since_last_visit_viewed: 'both',
  recommended_action_clicked: 'both',
  recommended_action_completed: 'both',
  continue_previous_activity: 'both',
  application_status_updated: 'both',
  follow_up_created: 'both',
} as const;
export type Phase2ObservedStage = keyof typeof phase2StageAudience;
export const PHASE2_PREFIX = 'phase2_';
export function phase2ObservedStage(value: unknown): Phase2ObservedStage | null {
  if (typeof value !== 'string' || !value.startsWith(PHASE2_PREFIX)) return null;
  const stage = value.slice(PHASE2_PREFIX.length);
  return Object.hasOwn(phase2StageAudience, stage) ? stage as Phase2ObservedStage : null;
}
export function phase2GuestStage(value: unknown): boolean {
  const stage = phase2ObservedStage(value);
  return stage !== null && phase2StageAudience[stage] === 'both';
}
