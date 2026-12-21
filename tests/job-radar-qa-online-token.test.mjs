import assert from 'node:assert/strict';
import test from 'node:test';
import {acceptQaOnlineGrant,createQaOnlineTransport} from '../lib/job-radar-qa-online-token.ts';
const t=Date.parse('2026-12-22T06:45:00Z');
const starts=t+15*60_000,stop=starts+180_000;
const scope='https://www.googleapis.com/auth/userinfo.email openid https://www.googleapis.com/auth/gmail.send';
const token={scope,token_type:'Bearer',access_token:'fixture-only',expires_in:3599};
const to='carvio.team+qa1@gmail.com';
const message={subject:'QA fixture',html:'<p>Offline</p>',text:'Offline'};

test('accepts only short-lived sufficient-scope online fixture, rejects refresh fields, broad scopes, and insufficient runway',()=>{
 const a=acceptQaOnlineGrant(token,t,starts,stop);
 assert.deepEqual(a,{token:'fixture-only',issuedAtMs:t,expiresAtMs:stop});
 assert.equal(acceptQaOnlineGrant({...token,scope:scope.replace('https://www.googleapis.com/auth/userinfo.email','email')},t,starts,stop).expiresAtMs,stop);
 for(const v of [{...token,refresh_token:'never-store'},{...token,scope:`${scope} https://mail.google.com/`},{...token,scope:scope.replace('openid','')},{...token,expires_in:60},{...token,token_type:'other'}])assert.throws(()=>acceptQaOnlineGrant(v,t,starts,stop));
 assert.throws(()=>acceptQaOnlineGrant(token,t,starts+30*60_000,stop+30*60_000));
});

test('mocked online transport does not refresh; wrong mailbox, post-expiry, replay and unknown provider response refuse',async()=>{
 for(const unknown of [false,true]){
  let clock=starts;
  const calls=[];
  const transport=createQaOnlineTransport({grant:acceptQaOnlineGrant(token,t,starts,stop),exactMailbox:to,proofOpen:()=>clock>=starts&&clock<stop,now:()=>clock,request:async(url,opts)=>{
   calls.push(url);
   if(String(url).endsWith('/userinfo'))return Response.json({email:'carvio.team@gmail.com',email_verified:true});
   if(String(url).endsWith('/messages/send')){const mime=Buffer.from(JSON.parse(opts.body).raw,'base64url').toString(); assert.match(mime,/\r\nTo: carvio\.team\+qa1@gmail\.com\r\n/); return unknown?new Response('',{status:503}):Response.json({id:'mock-provider-receipt'});}
   assert.fail(`unexpected endpoint ${url}`);
  }});
  await assert.rejects(()=>transport.send(to,message,'fixture'));
  assert.equal(await transport.verifySender(),'carvio.team@gmail.com');
  await assert.rejects(()=>transport.send('carvio.team+qa2@gmail.com',message,'fixture'));
  if(unknown)await assert.rejects(()=>transport.send(to,message,'fixture'),/uncertain/);else assert.equal(await transport.send(to,message,'fixture'),'mock-provider-receipt');
  await assert.rejects(()=>transport.send(to,message,'fixture'));
  clock=stop;await assert.rejects(()=>transport.verifySender());
  assert.equal(calls.length,2);
 }
});
