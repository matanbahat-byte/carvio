/** Daily aggregation contract. Feed non-test, covered counts only; null means unmeasured. */
export type SignupWindow = {
  visitors: number | null;
  started: number | null;
  completed: number | null;
  failed: number | null;
  emailAcceptedByProvider: number | null;
  emailConfirmed: number | null;
  authRequests: number | null;
  authErrors: number | null;
  verificationSecondsP50: number | null;
  oauthFailures: number | null;
  mailFailures: number | null;
  refreshFailures: number | null;
  mailUsed: number | null;
  mailLimit: number | null;
};
export type HealthThresholds = { minVisitors: number; minStartsForRate: number; expectedSignupConversion: number | null; belowBaselineFactor: number; quotaWarnFraction: number };
export type AuthAlert = 'no_signups_with_traffic' | 'signup_rate_drop' | 'signup_failures' | 'auth_email_failures' | 'google_oauth_failures' | 'oauth_refresh_failure' | 'mail_quota_near_limit';
const rate = (numerator: number | null, denominator: number | null) => numerator !== null && denominator !== null && denominator > 0 && numerator >= 0 && numerator <= denominator ? numerator / denominator : null;
const positive = (count: number | null) => count !== null && count > 0;
export function signupHealth(w: SignupWindow, limits: HealthThresholds) {
  const conversion = rate(w.completed, w.started);
  const errorRate = rate(w.authErrors, w.authRequests);
  const quota = rate(w.mailUsed, w.mailLimit);
  const alerts: AuthAlert[] = [];
  if (w.completed === 0 && w.visitors !== null && w.visitors >= limits.minVisitors) alerts.push('no_signups_with_traffic');
  if (conversion !== null && w.started !== null && w.started >= limits.minStartsForRate && limits.expectedSignupConversion !== null &&
      conversion < limits.expectedSignupConversion * limits.belowBaselineFactor) alerts.push('signup_rate_drop');
  if (positive(w.failed)) alerts.push('signup_failures');
  if (positive(w.mailFailures)) alerts.push('auth_email_failures');
  if (positive(w.oauthFailures)) alerts.push('google_oauth_failures');
  if (positive(w.refreshFailures)) alerts.push('oauth_refresh_failure');
  if ((quota !== null && quota >= limits.quotaWarnFraction) || (w.mailUsed !== null && w.mailLimit !== null && w.mailLimit > 0 && w.mailUsed >= w.mailLimit)) alerts.push('mail_quota_near_limit');
  return { alerts, metrics: {
    signupStarted: w.started, signupCompleted: w.completed, signupFailed: w.failed,
    confirmationEmailAcceptedByProvider: w.emailAcceptedByProvider, emailConfirmed: w.emailConfirmed,
    signupConversionRate: conversion, authErrorRate: errorRate, timeToVerificationP50Seconds: w.verificationSecondsP50,
  } };
}
