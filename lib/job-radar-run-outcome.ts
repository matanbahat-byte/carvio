// Names why a morning run did or did not send, so a quiet day can be told apart from a broken one. Pure, no recipient data.
export type RadarRunOutcome = 'sent' | 'partial_awaiting_next_tick' | 'send_failed' | 'missed_window' | 'no_eligible_recipients' | 'nothing_due_today' | 'no_matches' | 'already_sent_today' | 'other_skip';
export function classifyRadarRun(input: { eligible: number; dueToday: number; windowState: 'before' | 'in' | 'after'; laterTickRemains?: boolean; summary: { sent: number; results: Record<string, number>; codes: Record<string, number>; stopped: string } }): RadarRunOutcome {
  const { eligible, dueToday, windowState, laterTickRemains = false, summary } = input;
  const r = summary.results, c = summary.codes;
  const hardFailures = (r.failed || 0) + (r.blocked || 0) + (r.unknown || 0);
  // A wall-clock budget stop is not a delivery failure while a later tick of the same morning can still run:
  // the unclaimed users are picked up there and the watchdog verifies the finished cohort. Any real send
  // failure, or a budget stop on the last tick, stays red.
  if (summary.stopped === 'time_budget_reached' && laterTickRemains && hardFailures === 0) return 'partial_awaiting_next_tick';
  if (summary.stopped || hardFailures > 0) return 'send_failed';
  if (summary.sent > 0) return 'sent';
  if (eligible === 0) return 'no_eligible_recipients';
  if (dueToday === 0) return 'nothing_due_today';
  if (windowState !== 'in') return 'missed_window';
  if (c.no_new_jobs || c.no_active_relevant_jobs) return 'no_matches';
  if (c.duplicate_or_revoked) return 'already_sent_today';
  return 'other_skip';
}
