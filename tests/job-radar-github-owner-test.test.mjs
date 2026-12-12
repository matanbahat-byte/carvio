import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runRadarGithubOwnerTest} from '../lib/job-radar-github-owner-test.ts';
const recipient='radar-owner@example.test';
const opensAt='2026-12-12T13:00:00Z',closesAt='2026-12-12T13:05:00Z';
const opts={expectedRun:'123',runId:'123',attempt:'1',recipient,approvedRecipient:recipient,opensAt,closesAt,now:()=>Date.parse(opensAt),credentials:{clientId:'fixture',clientSecret:'fixture',refreshToken:'fixture'}};
test('owner route refuses unapproved run, rerun, address, and window before touching Gmail',async()=>{
 for(const patch of [{expectedRun:''},{runId:'124'},{attempt:'2'},{recipient:'else@example.test'}, {recipient:'alice@example.test,bob@example.test',approvedRecipient:'alice@example.test,bob@example.test'},{now:()=>Date.parse(closesAt)},{closesAt:'2026-12-12T13:11:00Z'}]){
  assert.deepEqual(await runRadarGithubOwnerTest({...opts,...patch,request(){assert.fail('unexpected network');}}),{outcome:'blocked'});
 }
});
test('actual Gmail transport uses a single fixed owner To; timeout is unconfirmed and never retried',async()=>{
 for(const state of ['accepted','unknown','late','wrong']){
  let sends=0,now=Date.parse(opensAt);
  const result=await runRadarGithubOwnerTest({...opts,now:()=>now,async request(address,init){
   switch(new URL(address).hostname){
    case 'oauth2.googleapis.com':return Response.json({access_token:'fixture',expires_in:120});
    case 'openidconnect.googleapis.com':if(state==='late')now=Date.parse(closesAt);return Response.json({email:state==='wrong'?'else@example.test':'carvio.team@gmail.com',email_verified:true});
    case 'gmail.googleapis.com':{
     sends++;const headers=Buffer.from(JSON.parse(init.body).raw,'base64url').toString('utf8').split('\r\n\r\n')[0].split('\r\n');
     assert.deepEqual(headers.filter(h=>/^(to|cc|bcc):/i.test(h)),[`To: ${recipient}`]);
     if(state==='unknown')throw Error('timeout');
     return Response.json({id:'fixture-mail-receipt'});
    }
    default:assert.fail('unexpected destination');
   }
  }});
  assert.equal(result.outcome,{late:'blocked',wrong:'not_sent'}[state]??state);
  assert.equal(sends,['accepted','unknown'].includes(state)?1:0);
 }
});
test('GitHub owner workflow has no subscriber entry point, DB credential or dispatch input',async()=>{
 const workflow=await readFile(new URL('../.github/workflows/job-radar-owner-receipt.yml',import.meta.url),'utf8');
 assert.match(workflow,/workflow_dispatch:\npermissions:/);
 assert.match(workflow,/github\.run_attempt == '1'/);
 assert.match(workflow,/environment: radar-owner-proof/);
 assert.doesNotMatch(workflow,/\binputs\b|supabase|schedule:|live-prod|npm ci/i);
});
