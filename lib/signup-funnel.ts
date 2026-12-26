export type SignupSurface = 'home' | 'post_save';
export type SignupMethod = 'google' | 'email_link';
export type SignupCohort = 'unknown' | 'new' | 'existing';
export type SignupFailure = 'cancelled' | 'rate_limited' | 'invalid_email' | 'expired_link' | 'network' | 'storage' | 'auth_unavailable' | 'callback_failed' | 'unknown';

export type SignupTraceStep =
  | { event: 'signup_cta_viewed' | 'signup_cta_clicked'; surface: SignupSurface }
  | { event: 'signup_started' | 'authentication_method_selected'; surface: SignupSurface; method: SignupMethod }
  | { event: 'google_oauth_started'; surface: SignupSurface; method: 'google' }
  | { event: 'google_oauth_completed'; surface: SignupSurface; method: 'google'; cohort: 'unknown' }
  | { event: 'confirmation_email_requested'; surface: SignupSurface; method: 'email_link' }
  | { event: 'signup_failed'; surface: SignupSurface; method: SignupMethod; reason: SignupFailure }
  | { event: 'first_meaningful_action'; action: 'application_saved'; cohort: 'unknown' };

// Error values are read only to pick a bucket. Never retain messages, URLs, or the input object.
export function classifySignupFailure(error: unknown): SignupFailure {
  if (!error || typeof error !== 'object') return 'unknown';
  const { code, name, status } = error as { code?: string; name?: string; status?: number };
  if (status === 429 || ['over_email_send_rate_limit', 'over_request_rate_limit'].includes(code ?? '')) return 'rate_limited';
  if (code === 'email_address_invalid') return 'invalid_email';
  if (code === 'access_denied') return 'cancelled';
  if (code === 'otp_expired' || code === 'flow_state_expired') return 'expired_link';
  if (name === 'AuthRetryableFetchError' || name === 'TypeError' || status === 0) return 'network';
  if (typeof status === 'number' && status >= 500) return 'auth_unavailable';
  return 'unknown';
}

// Contract for a later trusted ingestion adapter, not a browser input parser. These
// facts must be produced by the respective servers; UI events cannot assert them.
export type SignupAuthority =
  | { source: 'mail_provider'; accepted: boolean; purpose: 'confirmation' | 'login' | 'other' }
  | { source: 'oauth_exchange'; method: 'google' | 'other'; exchanged: boolean; cohort: SignupCohort }
  | { source: 'auth_registration'; method: SignupMethod; transition: 'first_email_verification' | 'created_verified' | 'sign_in'; cohort: SignupCohort };

export function signupAuthorityEvents(fact: SignupAuthority, eligible: boolean) {
  if (!eligible) return [];
  switch (fact.source) {
    case 'mail_provider':
      return fact.accepted && fact.purpose === 'confirmation' ? ['confirmation_email_accepted_by_provider'] as const : [];
    case 'oauth_exchange':
      return fact.exchanged && fact.method === 'google' ? ['google_oauth_completed'] as const : [];
    case 'auth_registration':
      if (fact.cohort !== 'new') return [];
      if (fact.method === 'email_link' && fact.transition === 'first_email_verification') return ['email_verified', 'signup_completed'] as const;
      if (fact.method === 'google' && fact.transition === 'created_verified') return ['signup_completed'] as const;
      return [];
  }
}
