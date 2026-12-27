import { isInternalAnalyticsUser } from './product-analytics.ts';
import { classifySignupFailure, type SignupMethod } from './signup-funnel.ts';

export const SIGNUP_INTENT_COOKIE = 'carvio_signup_rehearsal_intent';
export const SIGNUP_RESULT_COOKIE = 'carvio_signup_rehearsal_result';
const attemptToken = '[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}';
const intentShape = new RegExp(`^(${attemptToken})\\.(google|email_link)$`);
const resultShape = new RegExp(`^(${attemptToken})\\.(oauth_completed|email_exchange|unclassified_exchange|excluded|callback_failed|cancelled|expired_link|auth_unavailable|rate_limited|network)$`);
export type SignupCallbackOutcome = 'oauth_completed' | 'email_exchange' | 'unclassified_exchange' | 'excluded' | 'callback_failed' | 'cancelled' | 'expired_link' | 'auth_unavailable' | 'rate_limited' | 'network';

export function signupRehearsalEnabled(hostname: string) {
  return process.env.NODE_ENV === 'development' && ['localhost', '127.0.0.1', '[::1]'].includes(hostname) &&
    process.env.NEXT_PUBLIC_CARVIO_ADVANCED_SEARCH_ANALYTICS_ENABLED === 'true' && process.env.NEXT_PUBLIC_COUNTRY_ACTIVITY_ENABLED === 'true';
}

function readCookie(cookie: string | null, name: string) {
  return cookie?.split(';').map(value => value.trim()).find(value => value.startsWith(`${name}=`))?.slice(name.length + 1) ?? '';
}
export function readSignupIntent(cookie: string | null) {
  const match = intentShape.exec(readCookie(cookie, SIGNUP_INTENT_COOKIE));
  return match ? { id: match[1], method: match[2] as SignupMethod } : null;
}
export function readSignupResult(cookie: string | null) {
  const match = resultShape.exec(readCookie(cookie, SIGNUP_RESULT_COOKIE));
  return match ? { id: match[1], outcome: match[2] as SignupCallbackOutcome } : null;
}
export function signupCallbackSuccess(method: SignupMethod, user: { email?: string; is_anonymous?: boolean; identities?: { provider: string }[] }): SignupCallbackOutcome {
  if (!user.email || user.is_anonymous || isInternalAnalyticsUser(user.email)) return 'excluded';
  // A completed exchange is not a new account or a first verification.
  if (method === 'google') return user.identities?.some(identity => identity.provider === 'google') ? 'oauth_completed' : 'unclassified_exchange';
  return 'email_exchange';
}
export function signupCallbackFailure(error: unknown): SignupCallbackOutcome {
  const reason = classifySignupFailure(error);
  return reason === 'cancelled' || reason === 'expired_link' || reason === 'rate_limited' || reason === 'network' || reason === 'auth_unavailable' ? reason : 'callback_failed';
}
