// Batch loop for the live sender. Pure orchestration so caps, throttling and stop rules are unit tested.
export type RunnerOutcome = { status: string; code?: string };
export type RunnerOptions = {
  userIds: readonly string[];
  dispatch: (userId: string) => Promise<RunnerOutcome>;
  maxSends?: number;            // hard cap on accepted sends per run (default 25, never above 100)
  throttleMs?: number;          // pause after each send attempt (default 3000, never below 1000)
  maxConsecutiveFailures?: number;
  maxRunMs?: number;            // wall-clock budget per run (default 120000, never below 5000)
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
};
export const RUNNER_SEND_CAP_MAX = 100;
export const RUNNER_TIME_BUDGET_DEFAULT_MS = 120000;
const FATAL = new Set(['wrong_sender', 'gmail_oauth_missing', 'gmail_oauth_failed', 'gmail_identity_unavailable', 'unsubscribe_required', 'live_disabled']);
export async function runRadarBatch(options: RunnerOptions) {
  const maxSends = Math.min(Math.max(Math.floor(options.maxSends ?? 25), 1), RUNNER_SEND_CAP_MAX);
  const throttleMs = Math.max(options.throttleMs ?? 3000, 1000);
  const maxFailures = Math.max(options.maxConsecutiveFailures ?? 3, 1);
  // Wall-clock guardrail: stop accepting new users past the budget so a slow provider can never
  // blow the host's wall clock. Unprocessed users are unclaimed; the next tick resumes them.
  const maxRunMs = Math.max(options.maxRunMs ?? RUNNER_TIME_BUDGET_DEFAULT_MS, 5000);
  const now = options.now ?? (() => Date.now());
  const startedAt = now();
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>(r => setTimeout(r, ms)));
  const summary = { checked: 0, sent: 0, results: {} as Record<string, number>, codes: {} as Record<string, number>, stopped: '' };
  let failures = 0;
  for (const userId of options.userIds) {
    if (summary.sent >= maxSends) { summary.stopped = 'send_cap_reached'; break; }
    if (now() - startedAt >= maxRunMs) { summary.stopped = 'time_budget_reached'; break; }
    const outcome = await options.dispatch(userId);
    summary.checked++;
    summary.results[outcome.status] = (summary.results[outcome.status] || 0) + 1;
    if (outcome.code) summary.codes[outcome.code] = (summary.codes[outcome.code] || 0) + 1;
    if (outcome.status === 'sent') { summary.sent++; failures = 0; }
    // An unknown outcome means Gmail may have accepted a message for THAT user. The dispatch row
    // stays 'unknown' so the user is never resent (claim logic); the batch continues with the
    // remaining users instead of starving them. Unknowns still count toward the consecutive
    // failure cap, so a systemic Gmail outage stops the run after maxConsecutiveFailures.
    if (outcome.status === 'unknown' || outcome.status === 'failed' || outcome.status === 'blocked') {
      failures++;
      if ((outcome.code && FATAL.has(outcome.code)) || failures >= maxFailures) { summary.stopped = outcome.code && FATAL.has(outcome.code) ? 'fatal_' + outcome.code : 'consecutive_failures'; break; }
    } else if (outcome.status !== 'sent') failures = 0;
    if (outcome.status === 'sent' || outcome.status === 'failed' || outcome.status === 'unknown') await sleep(throttleMs);
  }
  return summary;
}
