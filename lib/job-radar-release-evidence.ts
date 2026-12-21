// Pure matching/reconciliation candidate. No provider calls, history writes or release wiring.
import {createHash} from 'node:crypto';

const normalize=(url:URL)=>{
 for(const key of [...url.searchParams.keys()])if(/^(utm_|fbclid$|gclid$|mc_cid$|mc_eid$|_hs|ref$|source$|src$)/i.test(key))url.searchParams.delete(key);
 url.searchParams.sort();url.hash='';
 return url.href.replace(/\/$/,'');
};
export function radarVerifiedUrlKey(value:string):string|null {
 let url:URL;
 try{url=new URL(value);}catch{return null;}
 if(url.protocol!=='https:'||url.username||url.password||url.port)return null;
 if(url.hostname==='carvio-pi.vercel.app'){
  const wrapper=/^\/radar\/jobs\/([a-f0-9]{64})\/?$/.exec(url.pathname);
  if(wrapper)return `wrapper:${wrapper[1]}`; // locale and attribution token are not a job identity
 }
 const gh=/^\/([\w-]+)\/jobs\/(\d+)\/?$/.exec(url.pathname);
 if(gh&&['boards.greenhouse.io','job-boards.greenhouse.io'].includes(url.hostname))return `posting:greenhouse:${gh[1].toLowerCase()}:${gh[2]}`;
 const lever=/^\/([\w-]+)\/([a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12})(?:\/apply)?\/?$/i.exec(url.pathname);
 if(lever&&['jobs.lever.co','jobs.eu.lever.co'].includes(url.hostname))return `posting:lever:${lever[1].toLowerCase()}:${lever[2].toLowerCase()}`;
 // Keep meaningful query identifiers (notably gh_jid); never invent an employer-to-provider mapping.
 return `url:${normalize(url)}`;
}

export function radarPostingKeys(id:string,url:string):Set<string> {
 const keys=new Set<string>();
 const checked=radarVerifiedUrlKey(url);if(checked)keys.add(checked);
 if(/^(?:greenhouse|lever):[\w-]+:[\w-]+$/.test(id)){
  keys.add(`posting:${id.toLowerCase()}`);
  keys.add(`wrapper:${createHash('sha256').update(id).digest('hex')}`);
 }
 return keys;
}

export type RadarHistoricalEvidence={rawUrl:string;verifiedPostingId?:string};
// Per-account reconciliation supplies only independently grounded immutable IDs. No title matching.
export function radarPreviouslyExposed(candidate:{id:string;url:string},history:readonly RadarHistoricalEvidence[]):boolean {
 const keys=radarPostingKeys(candidate.id,candidate.url);
 return history.some(({rawUrl,verifiedPostingId})=>[...radarPostingKeys(verifiedPostingId||'',rawUrl)].some(key=>keys.has(key)));
}

// Identifying no duplicate among known identities is not proof that an unresolved alias is new.
// The caller must separately prove the account's evidence set is complete before relying on distinct.
export function radarHistoricalCoverage(candidate:{id:string;url:string},history:readonly RadarHistoricalEvidence[],complete:boolean):'duplicate'|'distinct'|'unresolved' {
 if(radarPreviouslyExposed(candidate,history))return 'duplicate';
 if(!complete)return 'unresolved';
 for(const item of history){
  const key=radarVerifiedUrlKey(item.rawUrl);
  if(!item.verifiedPostingId&&(!key||!key.startsWith('posting:')))return 'unresolved';
 }
 return 'distinct';
}

const dead=/\b(?:no longer accepting applications|no longer available|no longer open|position has been filled|job has expired|applications are closed|job not found|sign in to (?:apply|continue))\b/i;
// This recognizer consumes evidence extracted from the exact provider form route, not arbitrary
// HTML and not the status of a generic landing page. It makes no request and submits nothing.
export function radarApplicationIsVerified(expectedUrl:string,input:{url:string;status:number;mime:string;visibleNotice:string;applicationFields:readonly string[];enabledSubmit:boolean;publicForm:boolean}):boolean {
 const expected=radarVerifiedUrlKey(expectedUrl),actual=radarVerifiedUrlKey(input.url);
 if(!expected?.startsWith('posting:')||expected!==actual||input.status!==200||!/^text\/html(?:\s*;|$)/i.test(input.mime)||!input.publicForm||!input.enabledSubmit||dead.test(input.visibleNotice))return false;
 const fields=input.applicationFields.map(s=>s.toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,''));
 return fields.some(k=>['name','full_name','first_name','firstname'].includes(k))&&fields.some(k=>['email','email_address','emailaddress'].includes(k));
}

export type RadarCloseBasis='related_role'|'permitted_nearby_city';
type RankedEvidence<T extends {id:string;url:string}>={job:T;verifiedForm:boolean;hardPreferencesVerified:boolean;history:'distinct'|'duplicate'|'unresolved';ranking:number;match:'direct'|RadarCloseBasis};
// Offline candidate for the existing rank -> verify -> revalidate boundary. The next integration
// must obtain each evidence flag from the assigned source, not infer it from an HTTP 200 or title.
export function radarSelectVerifiedRelease<T extends {id:string;url:string}>(input:readonly RankedEvidence<T>[]) {
 const ranked=input.filter(x=>x.verifiedForm===true&&x.hardPreferencesVerified===true&&x.history==='distinct'&&Number.isFinite(x.ranking))
  .sort((a,b)=>Number(a.match!=='direct')-Number(b.match!=='direct')||a.ranking-b.ranking||a.job.id.localeCompare(b.job.id));
 const keys=new Set<string>();const jobs:T[]=[];const closeBasis:Record<string,RadarCloseBasis>={};
 for(const x of ranked){
  if(jobs.length>=5||(x.match!=='direct'&&jobs.length>=3))break;
  const candidate=radarPostingKeys(x.job.id,x.job.url);
  if(!candidate.size||[...candidate].some(key=>keys.has(key)))continue;
  for(const key of candidate)keys.add(key);
  jobs.push(x.job);if(x.match!=='direct')closeBasis[x.job.id]=x.match;
 }
 const outcome=jobs.length>=3?'verified':jobs.length?'insufficient_verified_matches':'no_verified_matches';
 // No pad/send-under-three default: one or two remain a separately reviewed product policy.
 return {outcome,verifiedCount:jobs.length,jobs:outcome==='verified'?jobs:[],closeBasis:outcome==='verified'?closeBasis:{}};
}
export function radarCloseMatchLabel(basis:RadarCloseBasis,language:'he'|'en'){
 if(basis==='related_role')return language==='he'?'התאמה קרובה: תפקיד דומה':'Close match: related role';
 if(basis==='permitted_nearby_city')return language==='he'?'התאמה קרובה: עיר סמוכה לפי ההעדפות':'Close match: nearby city within your preferences';
 return null;
}
