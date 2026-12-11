import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

// Guards the external live fallback: a repository_dispatch with event_type job-radar-live must
// reach the live job (and only the live job), because GitHub scheduled triggers were dropped or
// delayed for hours during the December 2026 Actions incidents (2026-12-09/10/11 window misses).
const text=readFileSync(new URL('../.github/workflows/job-radar-live.yml',import.meta.url),'utf8');

const jobIf=(name)=>{
 const m=text.match(new RegExp(`\\n  ${name}:\\n(?:    [^\\n]*\\n)*?    if: ([^\\n]+)\\n`));
 assert.ok(m,`job ${name} has an if condition`);
 return m[1].trim();
};
const evalIf=(expr,{vars={},inputs={},eventName,schedule})=>{
 const github={event_name:eventName,event:schedule?{schedule}:{}};
 return new Function('vars','inputs','github',`return (${expr});`)(vars,inputs,github);
};

test('the workflow listens for the job-radar-live repository_dispatch event',()=>{
 assert.match(text,/\n  repository_dispatch:\n    types: \[job-radar-live\]\n/);
});

test('a repository_dispatch run reaches only the live job when sending is enabled',()=>{
 const ctx={vars:{CARVIO_RADAR_LIVE_ENABLED:'true'},inputs:{},eventName:'repository_dispatch'};
 assert.equal(evalIf(jobIf('live'),ctx),true);
 assert.equal(evalIf(jobIf('dry-run'),ctx),false);
 assert.equal(evalIf(jobIf('watchdog'),ctx),false);
});

test('a repository_dispatch run never sends while CARVIO_RADAR_LIVE_ENABLED is unset',()=>{
 const ctx={vars:{},inputs:{},eventName:'repository_dispatch'};
 assert.equal(evalIf(jobIf('live'),ctx),false);
});

test('the existing schedule routing is unchanged',()=>{
 const vars={CARVIO_RADAR_LIVE_ENABLED:'true'};
 const sendTick={vars,inputs:{},eventName:'schedule',schedule:'2,32 6,7,8 * * *'};
 const watchdogTick={vars,inputs:{},eventName:'schedule',schedule:'40 8 * * *'};
 assert.equal(evalIf(jobIf('live'),sendTick),true);
 assert.equal(evalIf(jobIf('watchdog'),sendTick),false);
 assert.equal(evalIf(jobIf('live'),watchdogTick),false);
 assert.equal(evalIf(jobIf('watchdog'),watchdogTick),true);
});
