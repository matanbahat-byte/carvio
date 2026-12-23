// Names why a morning run did or did not send, so a quiet day can be told apart from a broken one. Pure, no recipient data.
export type RadarRunOutcome = 'sent' | 'send_failed' | 'missed_window' | 'no_eligible_recipients' | 'nothing_due_today' | 'no_matches' | 'already_sent_today' | 'other_skip';
export function classifyRadarRun(input: { eligible: number; dueToday: number; windowState: 'before' | 'in' | 'after'; summary: { sent: number; results: Record<string, number>; codes: Record<string, number>; stopped: string } }): RadarRunOutcome {
  const { eligible, dueToday, windowState, summary } = input;
  const r = summary.results, c = summary.codes;
  if (summary.stopped || (r.failed || 0) + (r.blocked || 0) + (r.unknown || 0) > 0) return 'send_failed';
  if (summary.sent > 0) return 'sent';
  if (eligible === 0) return 'no_eligible_recipients';
  if (dueToday === 0) return 'nothing_due_today';
  if (windowState !== 'in') return 'missed_window';
  if (c.no_new_jobs || c.no_active_relevant_jobs || c.only_close_matches) return 'no_matches';
  if (c.duplicate_or_revoked) return 'already_sent_today';
  return 'other_skip';
}
