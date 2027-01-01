// How long an open application has been quiet. Kept out of the workspace model so it is a pure
// function the tests can call directly, with no React or storage in the way.

/** Days since the last thing that happened: the later of the applied date and the last activity. */
export function silenceDays(application: { appliedDate?: string; lastActivityAt?: string }, now = Date.now()) {
  const stamps = [application.appliedDate, application.lastActivityAt]
    .filter((value): value is string => typeof value === 'string' && value.length > 0)
    .map(value => Date.parse(value))
    .filter(stamp => Number.isFinite(stamp));
  if (!stamps.length) return null;
  return Math.max(0, Math.floor((now - Math.max(...stamps)) / 86_400_000));
}

/** A quiet application becomes a reminder after a week: long enough not to nag, short enough to act. */
export const SILENCE_REMINDER_DAYS = 7;
