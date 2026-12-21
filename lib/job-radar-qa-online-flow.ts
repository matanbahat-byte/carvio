// Dev-only online setup and send. No production runtime imports this file.
import {createCipheriv,createDecipheriv,createHash,randomBytes,timingSafeEqual} from 'node:crypto';
import {acceptQaOnlineGrant,createQaOnlineTransport} from './job-radar-qa-online-token.ts';
import {createRadarQaLiveHandler} from './job-radar-qa-live.ts';
import {RADAR_SENDER,radarScheduleSlot} from './job-radar-schedule.ts';
import type {RadarLiveTargetGuard} from './job-radar-dispatch.ts';

const origin='https://pzykndfxenwqnpvrbkby.supabase.co';
const root='/functions/v1/radar-qa-live-preview';
const cookie='__Host-radar-qa-oauth-binding';
const sendScope='https://www.googleapis.com/auth/gmail.send';
const hash=(s:string)=>createHash('sha256').update(s).digest();
const random=()=>randomBytes(32).toString('base64url');
const hashHex=(s:string)=>hash(s).toString('hex');
const headers={'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"};
const clear=`${cookie}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`;
const reply=(code:number,error?:string,clearCookie=false)=>new Response(error?JSON.stringify({error}):null,{status:code,headers:{...headers,'Content-Type':'application/json',...(clearCookie?{'Set-Cookie':clear}:{})}});

type Pending={runId:string;stateHash:string;browserHash:string;proof:string;expiresAt:number};
type Lease={runId:string;sealed:string;issuedAt:number;expiresAt:number};
export interface QaOnlineProofStore {
 // Every operation is atomic. One state per exact run; a consumed state cannot be recreated.
 putStateOnce(row:Pending):Promise<boolean>;
 takeState(runId:string,stateHash:string,browserHash:string,now:number):Promise<Pending|null>;
 // One lease per exact run. Take clears the ciphertext and leaves a nonsecret spent marker.
 putLeaseOnce(row:Lease):Promise<boolean>;
 takeLease(runId:string,now:number):Promise<Lease|null>;
}
type Config={runId:string;setupOpens:number;setupCloses:number;tick:number;proofStop:number;clientId:string;clientSecret:string;setupNonce:string;localKey:Buffer;env:(key:string)=>string|undefined};
type QaTransport=ReturnType<typeof createQaOnlineTransport>;
type Runner=(id:string,guard:RadarLiveTargetGuard,previewOrigin:string,transport:QaTransport,now:()=>Date)=>Promise<{status:string}>;

export function createQaOnlineFlow(config:Config,store:QaOnlineProofStore,dispatch:Runner,request:typeof fetch,clock:()=>number) {
 const {runId,setupOpens,setupCloses,tick,proofStop,clientId,clientSecret,setupNonce,localKey,env}=config;
 const asDate=()=>new Date(clock());
 const slot=radarScheduleSlot(new Date(tick),7);
 const targetEmail=env('RADAR_QA_LIVE_EMAIL')||'';
 const dev=(v:string|undefined)=>v===origin||v===origin+'/';
 const valid=dev(env('SUPABASE_URL'))&&dev(env('RADAR_SUPABASE_URL'))&&env('RADAR_EXPECTED_PROJECT_REF')==='pzykndfxenwqnpvrbkby'&&!env('RADAR_FORCE_SLOT_DATE')&&!!slot&&[setupOpens,setupCloses,tick,proofStop].every(Number.isSafeInteger)&&setupOpens<setupCloses&&setupCloses<=tick&&tick-setupOpens<=25*60_000&&tick%60_000===0&&proofStop>tick&&proofStop-tick<=180_000&&!!clientId&&!!clientSecret&&setupNonce.length>=32&&localKey.length===32&&/^[a-z0-9][a-z0-9-]{11,63}$/.test(runId)&&env('RADAR_QA_LIVE_RUN_ID')===runId&&Date.parse(env('RADAR_QA_LIVE_TICK_UTC')||'')===tick&&/^carvio\.team\+qa[a-z0-9._-]{0,35}@gmail\.com$/.test(targetEmail);
 if(!valid)throw Error('qa_online_config_refused');
 const setupOpen=(t:number)=>env('RADAR_QA_SETUP_ENABLED')==='one-owner-online-setup'&&Number.isSafeInteger(t)&&t>=setupOpens&&t<setupCloses;
 const sendOpen=()=>{const t=clock();return Number.isSafeInteger(t)&&t>=tick&&t<proofStop&&radarScheduleSlot(new Date(t),7)===slot;};
 const aad=(kind:string,expiry:number)=>Buffer.from(`${origin}|${RADAR_SENDER}|${targetEmail}|${clientId}|${runId}|${tick}|${proofStop}|${kind}|${expiry}`);
 const seal=(text:string,kind:string,expires:number)=>{const iv=randomBytes(12);const c=createCipheriv('aes-256-gcm',localKey,iv);c.setAAD(aad(kind,expires));return [iv,c.update(text,'utf8'),c.final(),c.getAuthTag()].map(b=>b.toString('base64url')).join('.');};
 const open=(sealed:string,kind:string,expires:number)=>{const p=sealed.split('.').map(v=>Buffer.from(v,'base64url'));if(p.length!==4||p[0].length!==12||p[3].length!==16)throw Error('qa_ciphertext_refused');const d=createDecipheriv('aes-256-gcm',localKey,p[0]);d.setAAD(aad(kind,expires));d.setAuthTag(p[3]);return Buffer.concat([d.update(p[1]),d.update(p[2]),d.final()]).toString('utf8');};

 function setupPage(req:Request){
  if(req.method!=='GET'||!setupOpen(clock()))return reply(404,'qa_setup_unavailable');
  const body=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>CARVIO Job Radar QA</title><main><h1>CARVIO Radar QA</h1><p>Dev only. Connect the CARVIO sender for one reviewed test. This page will not send mail.</p><form method="post" action="${root}/oauth/start"><label>Operator setup key <input type="password" name="owner_setup" maxlength="128" autocomplete="off" required></label><button type="submit">Continue to Google</button></form></main></html>`;
  return new Response(body,{headers:{...headers,'Content-Type':'text/html; charset=utf-8'}});
 }
 async function start(req:Request){
  if(req.method!=='POST'||req.headers.get('origin')!==origin)return reply(403,'qa_setup_origin_refused');
  const now=clock();if(!setupOpen(now))return reply(409,'qa_setup_closed');
  if(req.headers.get('content-type')?.split(';')[0]!=='application/x-www-form-urlencoded')return reply(415,'qa_setup_media_refused');
  const reader=req.body?.getReader();if(!reader)return reply(400,'qa_setup_invalid');
  const decoder=new TextDecoder();let input='',size=0;
  for(;;){const next=await reader.read();if(next.done)break;size+=next.value.length;if(size>1024){await reader.cancel();return reply(413,'qa_setup_size_refused');}input+=decoder.decode(next.value,{stream:true});}
  input+=decoder.decode();
  const fields=new URLSearchParams(input),values=fields.getAll('owner_setup');
  if([...fields.keys()].length!==1||values.length!==1||values[0].length>128||!timingSafeEqual(hash(values[0]),hash(setupNonce)))return reply(403,'qa_setup_denied');
  if(!setupOpen(clock()))return reply(409,'qa_setup_closed');
  const state=random(),browser=random(),verifier=random();const expiry=Math.min(now+600_000,setupCloses);
  const stateHash=hashHex(state),browserHash=hashHex(browser);
  if(!await store.putStateOnce({runId,stateHash,browserHash,proof:seal(verifier,`state:${stateHash}:${browserHash}`,expiry),expiresAt:expiry}))return reply(409,'qa_state_spent');
  const url=new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.search=new URLSearchParams({client_id:clientId,redirect_uri:origin+root+'/oauth/callback',response_type:'code',scope:`openid email ${sendScope}`,access_type:'online',prompt:'consent select_account',login_hint:RADAR_SENDER,include_granted_scopes:'false',state,code_challenge:hash(verifier).toString('base64url'),code_challenge_method:'S256'}).toString();
  return new Response(null,{status:303,headers:{...headers,location:url.href,'Set-Cookie':`${cookie}=${browser}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${Math.floor((expiry-now)/1000)}`}});
 }
 async function callback(req:Request,url:URL){
  const now=clock();if(req.method!=='GET'||!setupOpen(now))return reply(409,'qa_setup_closed',true);
  const states=url.searchParams.getAll('state');
  const bindings=(req.headers.get('cookie')||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(cookie+'=')).map(x=>x.slice(cookie.length+1));
  if(states.length!==1||bindings.length!==1||![states[0],bindings[0]].every(x=>/^[A-Za-z0-9_-]{43}$/.test(x)))return reply(403,'qa_binding_refused',true);
  const stateHash=hashHex(states[0]),browserHash=hashHex(bindings[0]);
  const pending=await store.takeState(runId,stateHash,browserHash,now);
  if(!pending||pending.runId!==runId||pending.stateHash!==stateHash||pending.browserHash!==browserHash||pending.expiresAt<=now||pending.expiresAt>setupCloses)return reply(409,'qa_state_spent',true);
  const codes=url.searchParams.getAll('code');
  if(url.searchParams.has('error')||codes.length!==1||!codes[0]||codes[0].length>4096||!setupOpen(clock()))return reply(400,'qa_oauth_refused',true);
  const verifier=open(pending.proof,`state:${stateHash}:${browserHash}`,pending.expiresAt);
  const response=await request('https://oauth2.googleapis.com/token',{method:'POST',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000),headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'authorization_code',redirect_uri:origin+root+'/oauth/callback',code:codes[0],client_id:clientId,client_secret:clientSecret,code_verifier:verifier})});
  if(!response.ok)return reply(400,'qa_oauth_refused',true);
  const raw=await response.json();const issued=clock();if(!setupOpen(issued))return reply(409,'qa_setup_closed',true);
  const grant=acceptQaOnlineGrant(raw,issued,tick,proofStop);
  const profileResponse=await request('https://openidconnect.googleapis.com/v1/userinfo',{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000),headers:{Authorization:`Bearer ${grant.token}`}});
  if(!profileResponse.ok)return reply(400,'qa_identity_refused',true);
  const profile=await profileResponse.json();
  if(profile.email!==RADAR_SENDER||profile.email_verified!==true||!setupOpen(clock()))return reply(403,'qa_identity_refused',true);
  if(!await store.putLeaseOnce({runId,sealed:seal(grant.token,'lease',grant.expiresAtMs),issuedAt:grant.issuedAtMs,expiresAt:grant.expiresAtMs}))return reply(409,'qa_lease_spent',true);
  return reply(204,undefined,true);
 }
 const send=createRadarQaLiveHandler(env,async (id,guard,now,preview)=>{
  if(!sendOpen())throw Error('qa_window_closed');
  const taken=await store.takeLease(runId,clock());
  if(!taken||taken.runId!==runId||taken.expiresAt!==proofStop||!setupOpen(taken.issuedAt)||!sendOpen())throw Error('qa_lease_unavailable');
  const token=open(taken.sealed,'lease',taken.expiresAt);
  const transport=createQaOnlineTransport({grant:{token,issuedAtMs:taken.issuedAt,expiresAtMs:taken.expiresAt},exactMailbox:targetEmail,proofOpen:sendOpen,now:clock,request});
  return dispatch(id,guard,preview,transport,now);
 },asDate);
 return async (req:Request)=>{
  try{
   const url=new URL(req.url);
   if(url.origin!==origin)return reply(403,'qa_project_refused');
   if(url.pathname===root+'/oauth/setup'&&!url.search)return setupPage(req);
   if(url.pathname===root+'/oauth/start'&&!url.search)return await start(req);
   if(url.pathname===root+'/oauth/callback')return await callback(req,url);
   if(url.pathname===root&&sendOpen())return await send(req);
   return reply(409,'qa_route_or_time_refused');
  }catch{return reply(400,'qa_flow_refused',true);}
 };
}
