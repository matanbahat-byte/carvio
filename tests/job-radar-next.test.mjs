import test from 'node:test';
import assert from 'node:assert/strict';
import {radarNextRun,radarNextRunLabel} from '../lib/job-radar-next.ts';
test('next report is 09:00 Jerusalem on a due day',()=>{
 const mon=new Date('2026-12-07T17:00:00Z'); // Monday evening, Jerusalem winter
 assert.equal(radarNextRun(mon,7).toISOString(),'2026-12-08T07:00:00.000Z');
 assert.equal(radarNextRun(mon,1).toISOString(),'2026-12-13T07:00:00.000Z'); // Sunday
 assert.equal(radarNextRun(mon,2).toISOString(),'2026-12-10T07:00:00.000Z'); // Thursday
 assert.equal(radarNextRun(new Date('2026-12-07T06:00:00Z'),7).toISOString(),'2026-12-07T07:00:00.000Z'); // before 09:00 same day
 assert.equal(radarNextRun(new Date('2026-07-07T10:00:00Z'),7).toISOString(),'2026-07-08T06:00:00.000Z'); // summer
 assert.equal(radarNextRun(mon,5),null);
});
test('label names the day',()=>{
 const mon=new Date('2026-12-07T17:00:00Z');
 assert.equal(radarNextRunLabel(radarNextRun(mon,7),mon,false),'tomorrow at 09:00');
 assert.equal(radarNextRunLabel(radarNextRun(mon,7),mon,true),'מחר ב־09:00');
 assert.match(radarNextRunLabel(radarNextRun(mon,2),mon,false),/Thursday at 09:00/);
});
