// Review-only short-lived Gmail transport. No host route or credential store loads this.
// A future dev-only owner callback must exchange the exact code once, with access_type=online.
import {gmailRawMessage,RadarSendUncertain,type RadarMessage} from './job-radar-gmail.ts';
import {RADAR_SENDER} from './job-radar-schedule.ts';
const SEND='https://www.googleapis.com/auth/gmail.send';
const EMAIL='https://www.googleapis.com/auth/userinfo.email';
const IDENT='https://openidconnect.googleapis.com/v1/userinfo';
const PROVIDER='https://gmail.googleapis.com/gmail/v1/users/me/messages/send';

type TokenRecord=Readonly<{token:string;issuedAtMs:number;expiresAtMs:number}>;
export function acceptQaOnlineGrant(value:unknown,nowMs:number,sendStartMs:number,sendStopMs:number):TokenRecord {
 if(!value||typeof value!=='object'||![nowMs,sendStartMs,sendStopMs].every(Number.isSafeInteger)||sendStartMs<nowMs||sendStartMs-nowMs>25*60_000||sendStopMs<=sendStartMs||sendStopMs-sendStartMs>180_000)throw Error('qa_online_grant_refused');
 const token=value as Record<string,unknown>;
 // Even an unexpected refresh-token field refuses the setup. Never save or forward it.
 if(Object.hasOwn(token,'refresh_token')||token.token_type!=='Bearer'||typeof token.access_token!=='string'||!token.access_token||token.access_token.length>8192||/\s/.test(token.access_token)||typeof token.expires_in!=='number'||!Number.isSafeInteger(token.expires_in)||token.expires_in<60||typeof token.scope!=='string')throw Error('qa_online_grant_refused');
 const scopes=new Set(token.scope.trim().split(/\s+/));
 if(!scopes.has(SEND)||!scopes.has('openid')||(!scopes.has('email')&&!scopes.has(EMAIL))||[...scopes].some(s=>![SEND,'openid','email',EMAIL].includes(s)))throw Error('qa_online_scope_refused');
 const expiry=nowMs+token.expires_in*1000;
 if(!Number.isSafeInteger(expiry)||expiry<sendStopMs+60_000)throw Error('qa_online_expiry_refused');
 return {token:token.access_token,issuedAtMs:nowMs,expiresAtMs:Math.min(expiry-60_000,sendStopMs)};
}

export function createQaOnlineTransport({grant,exactMailbox,proofOpen,now=Date.now,request=fetch}:{grant:TokenRecord;exactMailbox:string;proofOpen:()=>boolean;now?:()=>number;request?:typeof fetch}) {
 let identityVerified=false;
 let attemptSpent=false;
 const permitted=()=>proofOpen()&&now()>=grant.issuedAtMs&&now()<grant.expiresAtMs&&/^carvio\.team\+qa[a-z0-9._-]{0,35}@gmail\.com$/.test(exactMailbox);
 return {
  async verifySender():Promise<string>{
   identityVerified=false;
   if(!permitted())throw Error('qa_online_window_closed');
   const response=await request(IDENT,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000),headers:{Authorization:`Bearer ${grant.token}`}});
   if(!response.ok)throw Error('gmail_identity_unavailable');
   const profile=await response.json();
   if(profile.email!==RADAR_SENDER||profile.email_verified!==true)throw Error('wrong_sender');
   identityVerified=true;return profile.email;
  },
  async send(to:string,message:RadarMessage,dispatchId:string):Promise<string>{
   if(!identityVerified||attemptSpent||to!==exactMailbox||!permitted())throw Error('qa_online_send_refused');
   const raw=gmailRawMessage(to,message,dispatchId);
   attemptSpent=true; // a process-local second barrier; the shared durable slot must also have been acquired
   let response:Response;
   try {response=await request(PROVIDER,{method:'POST',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000),headers:{Authorization:`Bearer ${grant.token}`,'Content-Type':'application/json'},body:JSON.stringify({raw})});}
   catch {throw new RadarSendUncertain('network_or_timeout');}
   if(!response.ok)throw new RadarSendUncertain(`http_${response.status}`);
   const result=await response.json().catch(()=>null);
   if(!result||typeof result.id!=='string'||!result.id)throw new RadarSendUncertain('bad_response');
   return result.id;
  },
 };
}
