import { readSignupResult, SIGNUP_INTENT_COOKIE, SIGNUP_RESULT_COOKIE, signupRehearsalEnabled, type SignupCallbackOutcome } from './signup-funnel-callback.ts';
import { isInternalAnalyticsUser } from './product-analytics.ts';
import { browserAllowsAdvancedSearch } from './search-analytics-transport.ts';
import { classifySignupFailure, type SignupFailure, type SignupMethod, type SignupSurface, type SignupTraceStep } from './signup-funnel.ts';

export const SIGNUP_REHEARSAL_KEY = 'carvio.signup-funnel-rehearsal.v1';
const TTL = 30 * 60 * 1000;
const LIMIT = 40;

type Attempt = { id: string; surface: SignupSurface; method: SignupMethod; phase: 'selected' | 'requested' | 'waiting' | 'exchanged' | 'failed' };
type Handle = Pick<Attempt, 'id'> & { startedAt: number };
type Trace = { startedAt: number; rows: SignupTraceStep[]; attempt?: Attempt; suppressed?: boolean };
type TraceStorage = Pick<Storage, 'getItem' | 'setItem'>;

export function createSignupTrace(storage: TraceStorage, now = Date.now, makeId = () => crypto.randomUUID(), excluded = isInternalAnalyticsUser) {
  function change(update: (trace: Trace) => void) {
    try {
      const raw = storage.getItem(SIGNUP_REHEARSAL_KEY);
      const old = raw && raw.length < 12000 ? JSON.parse(raw) as Trace : null;
      const at = now();
      const trace: Trace = old && Array.isArray(old.rows) && old.startedAt <= at && at - old.startedAt < TTL
        ? old : { startedAt: at, rows: [] };
      update(trace);
      storage.setItem(SIGNUP_REHEARSAL_KEY, JSON.stringify(trace));
    } catch { /* Analytics must never block auth, navigation, or product actions. */ }
  }
  function append(trace: Trace, step: SignupTraceStep) {
    if (!trace.suppressed && trace.rows.length < LIMIT) trace.rows.push(step);
  }
  function cta(trace: Trace, surface: SignupSurface, event: 'signup_cta_viewed' | 'signup_cta_clicked') {
    if (!trace.rows.some(row => row.event === event && row.surface === surface)) append(trace, { event, surface });
  }
  function suppress(trace: Trace) {
    trace.rows = [];
    delete trace.attempt;
    trace.suppressed = true;
  }
  function match(trace: Trace, handle: Handle): Attempt | undefined {
    return trace.startedAt === handle.startedAt && trace.attempt?.id === handle.id ? trace.attempt : undefined;
  }
  return {
    cta(surface: SignupSurface, event: 'signup_cta_viewed' | 'signup_cta_clicked') {
      change(trace => cta(trace, surface, event));
    },
    begin(surface: SignupSurface, method: SignupMethod, email?: string) {
      let handle: Handle | undefined;
      change(trace => {
        if (excluded(email)) suppress(trace);
        if (trace.suppressed || trace.attempt?.phase === 'selected' || trace.attempt?.phase === 'requested') return;
        const id = makeId();
        trace.attempt = { id, surface, method, phase: 'selected' };
        handle = { id, startedAt: trace.startedAt };
        cta(trace, surface, 'signup_cta_clicked');
        append(trace, { event: 'signup_started', surface, method });
        append(trace, { event: 'authentication_method_selected', surface, method });
      });
      return handle;
    },
    request(handle: Handle) {
      change(trace => {
        const attempt = match(trace, handle);
        if (attempt?.phase !== 'selected') return;
        const { method, surface } = attempt;
        if (method === 'google') append(trace, { event: 'google_oauth_started', surface, method });
        else append(trace, { event: 'confirmation_email_requested', surface, method });
        attempt.phase = 'requested';
      });
    },
    wait(handle: Handle) {
      change(trace => {
        const attempt = match(trace, handle);
        if (attempt?.phase === 'requested') attempt.phase = 'waiting';
      });
    },
    fail(reason: SignupFailure, handle: Handle) {
      change(trace => {
        const attempt = match(trace, handle);
        if (!attempt || !['selected', 'requested'].includes(attempt.phase)) return;
        append(trace, { event: 'signup_failed', surface: attempt.surface, method: attempt.method, reason });
        attempt.phase = 'failed';
      });
    },
    callback(id: string, outcome: SignupCallbackOutcome) {
      let matched = false;
      change(trace => {
        const attempt = trace.attempt;
        if (!attempt || attempt.id !== id || attempt.phase !== 'waiting') return;
        matched = true;
        if (outcome === 'excluded') { suppress(trace); return; }
        const { method, surface } = attempt;
        if (outcome === 'unclassified_exchange') return;
        if ((outcome === 'oauth_completed' && method === 'google') || (outcome === 'email_exchange' && method === 'email_link')) {
          if (method === 'google') append(trace, { event: 'google_oauth_completed', method, surface, cohort: 'unknown' });
          attempt.phase = 'exchanged';
        } else if (outcome !== 'oauth_completed' && outcome !== 'email_exchange') {
          append(trace, { event: 'signup_failed', surface, method, reason: outcome });
          attempt.phase = 'failed';
        }
      });
      return matched;
    },
    screenAccount(email: string) {
      if (excluded(email)) change(suppress);
    },
    firstAction() {
      change(trace => {
        if (trace.attempt?.phase === 'exchanged' && !trace.rows.some(row => row.event === 'first_meaningful_action')) {
          append(trace, { event: 'first_meaningful_action', action: 'application_saved', cohort: 'unknown' });
        }
      });
    },
  };
}

function browserTrace() {
  // Local rehearsal only. Even deployed builds with both flags enabled do not write.
  if (typeof window === 'undefined' || !signupRehearsalEnabled(window.location.hostname)) return;
  if (!browserAllowsAdvancedSearch(navigator) || new URLSearchParams(location.search).get('demo') === '1') return;
  try { return createSignupTrace(window.sessionStorage); } catch { return; }
}

export function watchSignupCta(element: HTMLElement | null, surface: SignupSurface) {
  if (!element || !browserTrace() || typeof IntersectionObserver === 'undefined') return;
  const observer = new IntersectionObserver(entries => {
    if (document.visibilityState === 'visible' && entries.some(entry => entry.isIntersecting && entry.intersectionRatio >= 0.5)) {
      browserTrace()?.cta(surface, 'signup_cta_viewed');
      observer.disconnect();
    }
  }, { threshold: 0.5 });
  observer.observe(element);
  return () => observer.disconnect();
}

export function watchHomeSignupCta(element: HTMLElement | null) { return watchSignupCta(element, "home"); }

export function beginSignup(surface: SignupSurface | undefined, method: SignupMethod, email?: string) {
  return surface ? browserTrace()?.begin(surface, method, email) : undefined;
}
export function signupRequest(handle: Handle | undefined, method: SignupMethod) {
  if (!handle) return;
  const trace = browserTrace();
  if (!trace) return;
  trace.request(handle);
  try { document.cookie = `${SIGNUP_INTENT_COOKIE}=${handle.id}.${method}; Path=/auth/callback; SameSite=Lax; Max-Age=1800${location.protocol === 'https:' ? '; Secure' : ''}`; } catch {}
}
export function consumeSignupCallback() {
  const trace = browserTrace();
  if (!trace) return;
  try {
    const result = readSignupResult(document.cookie);
    if (!result) return;
    if (!trace.callback(result.id, result.outcome)) return;
    document.cookie = `${SIGNUP_RESULT_COOKIE}=; Path=/; SameSite=Strict; Max-Age=0${location.protocol === 'https:' ? '; Secure' : ''}`;
  } catch { /* A missing rehearsal hint must never affect sign-in. */ }
}
export function signupWaiting(handle: Handle | undefined) { if (handle) browserTrace()?.wait(handle); }
export function signupFailure(handle: Handle | undefined, error: unknown) { if (handle) browserTrace()?.fail(classifySignupFailure(error), handle); }
export function signupStorageFailure(handle: Handle | undefined) { if (handle) browserTrace()?.fail('storage', handle); }
export function trackSignupCta(surface: SignupSurface) { browserTrace()?.cta(surface, 'signup_cta_clicked'); }
export function screenSignupAccount(email: string | undefined) { if (email) browserTrace()?.screenAccount(email); }
export function trackFirstSignupAction(email?: string) {
  const trace = browserTrace();
  if (!trace || !email) return;
  trace.screenAccount(email);
  trace.firstAction();
}
