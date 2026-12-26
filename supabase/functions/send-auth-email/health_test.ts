import { deepStrictEqual, strictEqual } from 'node:assert/strict';
import { signupHealth, type SignupWindow } from './health.ts';
const unavailable: SignupWindow = { visitors:null,started:null,completed:null,failed:null,emailAcceptedByProvider:null,emailConfirmed:null,
  authRequests:null,authErrors:null,verificationSecondsP50:null,oauthFailures:null,mailFailures:null,refreshFailures:null,mailUsed:null,mailLimit:null };
const thresholds = { minVisitors:30, minStartsForRate:10, expectedSignupConversion:0.35, belowBaselineFactor:0.5, quotaWarnFraction:0.8 };
Deno.test('unknown coverage stays unknown and does not cause false zero-signup alert', () => {
  const res=signupHealth({...unavailable,visitors:60},thresholds);
  deepStrictEqual(res.alerts,[]); strictEqual(res.metrics.signupCompleted,null);
  strictEqual(res.metrics.signupConversionRate,null);
  deepStrictEqual(signupHealth({...unavailable,visitors:29,completed:0},thresholds).alerts,[]);
});
Deno.test('measured windows trigger only grounded signup and provider alerts', () => {
  const res=signupHealth({...unavailable,visitors:60,started:20,completed:0,failed:3,emailAcceptedByProvider:15,
    emailConfirmed:0,authRequests:40,authErrors:4,oauthFailures:1,mailFailures:2,refreshFailures:1,mailUsed:9,mailLimit:10},thresholds);
  deepStrictEqual(res.alerts,['no_signups_with_traffic','signup_rate_drop','signup_failures','auth_email_failures','google_oauth_failures','oauth_refresh_failure','mail_quota_near_limit']);
  strictEqual(res.metrics.signupConversionRate,0); strictEqual(res.metrics.authErrorRate,0.1);
  strictEqual(res.metrics.confirmationEmailAcceptedByProvider,15); strictEqual(res.metrics.emailConfirmed,0);
});
