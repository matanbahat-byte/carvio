import test from 'node:test';
import assert from 'node:assert/strict';
import {radarCronAuthorized,radarCronProbe} from '../lib/job-radar-cron.ts';
const secret='x'.repeat(32);
test('cron auth needs the exact bearer secret',()=>{
 assert.equal(radarCronAuthorized(`Bearer ${secret}`,secret),true);
 assert.equal(radarCronAuthorized(`Bearer ${secret}y`,secret),false);
 assert.equal(radarCronAuthorized(null,secret),false);
 assert.equal(radarCronAuthorized(secret,secret),false);
 assert.equal(radarCronAuthorized('Bearer short','short'),false);
 assert.equal(radarCronAuthorized(`Bearer ${secret}`,undefined),false);
});
test('probe reports the window and never sends',()=>{
 const at=s=>radarCronProbe(new Date(s),null).body;
 assert.equal(at('2026-12-07T06:59:00Z').outcome,'too_early');   // 08:59 Jerusalem (winter)
 assert.equal(at('2026-12-07T07:00:00Z').outcome,'would_run');   // 09:00
 assert.equal(at('2026-12-07T08:29:00Z').outcome,'would_run');   // 10:29
 assert.equal(at('2026-12-07T08:30:00Z').outcome,'window_closed');
 assert.equal(at('2026-07-07T06:00:00Z').outcome,'would_run');   // summer 09:00
 assert.equal(at('2026-12-07T07:00:00Z').sent,0);
 const live=radarCronProbe(new Date(),'live');assert.equal(live.status,501);assert.equal(live.body.sent,0);
});
