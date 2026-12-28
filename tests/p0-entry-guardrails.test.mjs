import test from 'node:test';
import assert from 'node:assert/strict';
import { authCallbackUrl, authContinuation, authFlowMarker, readAuthFlowMarker, isEmbeddedAuthBrowser, publicAuthStartUrl } from '../lib/supabase/auth-continuation.ts';
import { readAlertReview } from '../lib/job-alerts.ts';
import { readCvJobEntry } from '../lib/cv-job-entry.ts';
import { summarizeJobInventory } from '../lib/daily-alert-inventory.ts';

test('embedded auth detection preserves system browser Google and recognizes known webviews', () => {
  for (const ua of ['Mobile LinkedInApp', 'Mobile LinkedIn/1', 'WhatsApp', 'FBAN/FBIOS', 'FBAV/450', 'Instagram', 'Mozilla (Android; wv)']) assert.ok(isEmbeddedAuthBrowser(ua), ua);
  for (const ua of ['Mozilla iPhone Version/18 Safari/605.1', 'Mozilla Android Chrome/133 Mobile Safari/537.36', 'Mozilla Firefox/146']) assert.equal(isEmbeddedAuthBrowser(ua), false, ua);
});
test('fixed alert-review continuation never reflects an arbitrary redirect or private payload', () => {
  const origin = 'https://carvio.test';
  assert.equal(authCallbackUrl(origin), origin+'/auth/callback');
  assert.equal(authFlowMarker('he', 'alert-review'), 'alert-review.he');
  assert.deepEqual(readAuthFlowMarker('foo=bar; carvio_auth_flow=alert-review.en'), {flow:'alert-review',lang:'en',returnPath:null});
  assert.deepEqual(readAuthFlowMarker('carvio_auth_flow=https://outside.test'), {flow:null,lang:null,returnPath:null});
  assert.equal(authContinuation('alert-review', 'en', 'connected'), '/radar/preferences?action=review&lang=en&auth=connected');
  assert.equal(authContinuation('//example.test', 'en', 'connected'), '/?workspace=1&cloud=connected');
  assert.equal(authContinuation('alert-review', 'en&session=private', 'failed'), '/radar/preferences?action=review&lang=he&auth=failed');
  assert.equal(publicAuthStartUrl(origin+'/find?q=qa&city=Haifa&code=ignored&workspace=1'), origin+'/find?q=qa&city=Haifa');
  assert.equal(publicAuthStartUrl(origin+'/auth/callback?code=ignored'), origin+'/');
});
test('alert preferences are ephemeral and never contain an authorization or identity', () => {
  const criteria = {role:'Developer',country:'Israel',city:'Haifa',workModel:'Hybrid',email:'should-not-copy',agreed:true};
  const valid = { criteria, frequency: 1, expiresAt: 180000 };
  const read = (v, now=100000) => readAlertReview(JSON.stringify(v), now);
  assert.deepEqual(read(valid), {criteria:{role:'Developer',country:'Israel',city:'Haifa',workModel:'Hybrid',seniority:'',employmentType:''},frequency:1});
  assert.equal(read(valid,180000), null); assert.equal(read({...valid,frequency:8}),null);
  assert.equal(read({...valid,criteria:{country:'Israel'}}),null);
});
test('CV disclosure carries only bounded public fields and expires', () => {
  const valid = { role:'Developer',company:'Fictional Inc',url:'https://jobs.test/position/1',expiresAt:120000,email:'ignore' };
  const read = (v,now=100000) => readCvJobEntry(JSON.stringify(v),now);
  assert.deepEqual(read(valid), {role:valid.role,company:valid.company,url:valid.url,expiresAt:valid.expiresAt});
  for (const url of ['javascript:alert(1)','http://jobs.test','https://user:pass@jobs.test']) assert.equal(read({...valid,url}),null);
  assert.equal(read(valid,120000),null);
});
test('landing inventory omits unavailable sources, deduplicates IDs and normalizes employers', () => {
 const base={ title:'Role',company:'Fictional',provider:'greenhouse',location:'Haifa',url:'https://jobs.test/position',postedAt:null };
 const a={ ...base,id:'greenhouse:alpha:1' },b={...base,id:'greenhouse:alpha:2',company:' fictional '},c={...base,id:'greenhouse:beta:1',company:'Legacy'};
 const result=summarizeJobInventory({generatedAt:'2026-12-22T10:00:00Z',unavailableBoards:['greenhouse:beta'],jobs:[a,a,b,c]});
 assert.equal(result.jobs,2);assert.equal(result.companies,1);assert.equal(result.new24h,null);assert.equal(result.unavailableBoards,1);
});
