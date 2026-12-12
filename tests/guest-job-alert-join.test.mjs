import test from 'node:test';
import assert from 'node:assert/strict';
import {validateGuestEvent} from '../lib/guest-analytics.ts';
const id='aaaaaaaa-0000-4000-8000-000000000001';

test('job_alert_join_clicked with method search_results survives; everything else is stripped or rejected', () => {
  assert.deepEqual(validateGuestEvent({id,eventName:'job_alert_join_clicked',method:'search_results'}),{id,eventName:'job_alert_join_clicked',method:'search_results'});
  // No email, search text, screen or free-form property crosses the boundary.
  assert.deepEqual(validateGuestEvent({id,eventName:'job_alert_join_clicked',method:'search_results',email:'a@b.co',q:'secret role',screen:'find_results',intent:'guest',note:'x'}),{id,eventName:'job_alert_join_clicked',method:'search_results'});
  assert.deepEqual(validateGuestEvent({id,eventName:'job_alert_join_clicked'}),{id,eventName:'job_alert_join_clicked'}); // method optional
  assert.equal(validateGuestEvent({id,eventName:'job_alert_join_clicked',method:'find_results'}),null); // unknown method
  assert.equal(validateGuestEvent({id,eventName:'job_alert_join_clicked',method:'search_results@x.co'}),null);
  assert.equal(validateGuestEvent({id,eventName:'job_alert_consent_saved'}),null); // account-side name stays out of the guest path
  assert.equal(validateGuestEvent({id,eventName:'landing_cta_clicked',method:'search_results'}),null); // pair restriction: other events cannot use it
});
