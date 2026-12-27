import { test } from 'node:test';
import assert from 'node:assert/strict';
import { authErrorMessage, emailAuthMessage } from '../lib/supabase/auth-feedback.ts';

test('localized link delivery feedback does not reveal account existence', () => {
  for (const locale of ['he','en']) {
    for (const code of ['user_not_found','email_not_confirmed','user_banned','signup_disabled']) assert.equal(authErrorMessage({ code, message: 'provider private detail' }, locale, 'email'), emailAuthMessage('sent', locale));
    const cases = { email_address_invalid:'invalid', over_email_send_rate_limit:'hourly', over_request_rate_limit:'resend', otp_expired:'link', bad_code_verifier:'link', unexpected_failure:'send' };
    for (const [code, feedback] of Object.entries(cases)) assert.equal(authErrorMessage({code}, locale, 'email'), emailAuthMessage(feedback, locale));
    assert.equal(authErrorMessage({name:'AuthRetryableFetchError'}, locale, 'email'), emailAuthMessage('network', locale));
  }
});
