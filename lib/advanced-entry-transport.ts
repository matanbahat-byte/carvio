import { classifyAcquisition, type AcquisitionTouch } from './acquisition-attribution.ts';
import { allowlistedCampaign, APPROVED_ANALYTICS_CAMPAIGNS } from './analytics-campaigns.ts';

const sources=new Set(['linkedin','whatsapp','facebook','instagram','google','email','referral','direct','unknown']);
const landings=new Set(['home','workspace','find','jobs','other']);
const confidences=new Set(['tagged','referrer','inferred','none']);
export type EntryTransport={source:AcquisitionTouch['source'];landing:AcquisitionTouch['landing'];confidence:AcquisitionTouch['confidence'];campaignKey:number|null};

/** Classify in-browser. The caller never puts referrer URL, raw query or UA into its event. */
export function entryTransport(input:{search:string;pathname:string;referrer:string;origin:string;userAgent:string;isAuthContinuation?:boolean}):EntryTransport {
 const touch=classifyAcquisition(input);
 const tags=input.isAuthContinuation?null:allowlistedCampaign(input.search);
 const index=tags?APPROVED_ANALYTICS_CAMPAIGNS.findIndex(v=>v[0]===tags.source&&v[1]===tags.medium&&v[2]===tags.campaign&&v[3]===(tags.content||'')):-1;
 return {source:input.isAuthContinuation?'unknown':touch.source,landing:touch.landing,confidence:input.isAuthContinuation?'none':touch.confidence,campaignKey:index<0?null:index+1};
}

export function validateEntryTransport(value:unknown):EntryTransport|null {
 if(!value||typeof value!=='object'||Array.isArray(value))return null;
 const {source,landing,confidence,campaignKey}=value as Record<string,unknown>;
 if(typeof source!=='string'||!sources.has(source)||typeof landing!=='string'||!landings.has(landing)||typeof confidence!=='string'||!confidences.has(confidence)||
  (campaignKey!==null&&(!Number.isSafeInteger(campaignKey)||typeof campaignKey!=='number'||campaignKey<1||campaignKey>APPROVED_ANALYTICS_CAMPAIGNS.length)))return null;
 const approved=campaignKey===null?null:APPROVED_ANALYTICS_CAMPAIGNS[campaignKey-1];
 if(approved&&(confidence!=='tagged'||source!==(approved[0]==='community'?'referral':approved[0])))return null;
 return {source:source as EntryTransport['source'],landing:landing as EntryTransport['landing'],confidence:confidence as EntryTransport['confidence'],campaignKey};
}
