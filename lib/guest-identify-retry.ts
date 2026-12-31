/**
 * The identify call that links a guest visit to the account someone just created fires once, from
 * a component effect, and the route refuses to link without the visitor cookie. A call that lands
 * a moment too early â before the auth callback has finished, or before the cookie is readable on
 * that first signed-in load â is lost for good: the signup keeps no channel, and nobody finds out.
 *
 * This keeps a small attempt budget on the device so the next signed-in page loads try again, and
 * stops the moment the server gives a definite answer. Nothing here is personal data: a count, a
 * timestamp and a done flag, on the visitor's own device.
 */
export const GUEST_IDENTIFY_KEY = 'carvio.guest-identify.v1';
export const GUEST_IDENTIFY_MAX_ATTEMPTS = 3;
export const GUEST_IDENTIFY_WINDOW_MS = 24 * 60 * 60 * 1000;

export type GuestIdentifyBudget = { attempts: number; at: number; done: boolean };
export type GuestIdentifyOutcome = 'linked' | 'retry' | 'final';

const EMPTY: GuestIdentifyBudget = { attempts: 0, at: 0, done: false };

export function readGuestIdentifyBudget(storage: { getItem(key: string): string | null } | null, now = Date.now()): GuestIdentifyBudget {
  if (!storage) return { ...EMPTY };
  let raw: string | null = null;
  try { raw = storage.getItem(GUEST_IDENTIFY_KEY); } catch { return { ...EMPTY }; }
  if (!raw || raw.length > 200) return { ...EMPTY };
  let parsed: unknown = null;
  try { parsed = JSON.parse(raw); } catch { return { ...EMPTY }; }
  const value = parsed && typeof parsed === 'object' ? parsed as Record<string, unknown> : null;
  const attempts = typeof value?.attempts === 'number' && Number.isFinite(value.attempts) && value.attempts >= 0 ? Math.min(10, Math.floor(value.attempts)) : 0;
  // A timestamp in the future means the clock moved: the record is not evidence of anything.
  if (typeof value?.at === 'number' && Number.isFinite(value.at) && value.at > now) return { ...EMPTY };
  const at = typeof value?.at === 'number' && Number.isFinite(value.at) && value.at > 0 ? value.at : 0;
  const done = value?.done === true;
  // A budget older than the window is a different visit: start clean instead of inheriting it.
  if (!done && at && now - at > GUEST_IDENTIFY_WINDOW_MS) return { ...EMPTY };
  return { attempts, at, done };
}

/** True while the link has not been confirmed and the device still has attempts left. */
export function shouldRetryGuestIdentify(budget: GuestIdentifyBudget, now = Date.now()): boolean {
  if (budget.done) return false;
  if (budget.attempts >= GUEST_IDENTIFY_MAX_ATTEMPTS) return false;
  if (!budget.at) return true;
  return now - budget.at <= GUEST_IDENTIFY_WINDOW_MS;
}

/** The outcome the route's answer means for the budget. */
export function recordGuestIdentifyAttempt(budget: GuestIdentifyBudget, outcome: GuestIdentifyOutcome, now = Date.now()): GuestIdentifyBudget {
  if (outcome === 'linked') return { attempts: budget.attempts, at: now, done: true };
  // "final" means the server will never link this visitor: the feature is off, the caller is
  // limited, or the visitor row belongs to someone else. Retrying would only add requests.
  if (outcome === 'final') return { attempts: GUEST_IDENTIFY_MAX_ATTEMPTS, at: now, done: false };
  return { attempts: Math.min(GUEST_IDENTIFY_MAX_ATTEMPTS, budget.attempts + 1), at: now, done: false };
}

/** A short backoff: the first retry waits for the auth callback to settle, the next waits longer. */
export function guestIdentifyDelayMs(attempts: number): number {
  if (attempts <= 0) return 0;
  return attempts === 1 ? 4_000 : 20_000;
}

/** The route's JSON answer, reduced to what the budget needs to know. */
export function guestIdentifyOutcome(response: { ok: boolean; status: number; body: unknown }): GuestIdentifyOutcome {
  if (!response.ok) return response.status === 429 ? 'final' : 'retry';
  const body = response.body && typeof response.body === 'object' ? response.body as Record<string, unknown> : null;
  if (body?.linked === true) return 'linked';
  if (body?.skipped === 'no-guest-cookie') return 'retry';
  if (body?.collector) return 'final';
  return 'retry';
}
