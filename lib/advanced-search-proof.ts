import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { publicSearchDimensions } from './advanced-analytics-dimensions.ts';
import { searchResult, type SearchResult } from './advanced-search-metrics.ts';
import { PUBLIC_SEARCH_MAX_RECEIPT_AGE_MS } from './public-search-measurement.ts';

import { MAX_SEARCH_PROOF_LENGTH } from './search-analytics-transport.ts';
const token=/^[\w-]+\.[a-f0-9]{64}$/;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const signature=(secret:string,body:string)=>createHmac('sha256',secret).update('carvio:search-report-proof:v1:'+body).digest('hex');
const isSearchTime=(submittedAt:string,at:number)=>{
 const stamp=Date.parse(submittedAt);
 return Number.isFinite(stamp)&&new Date(stamp).toISOString()===submittedAt&&stamp<=at&&at-stamp<=PUBLIC_SEARCH_MAX_RECEIPT_AGE_MS;
};
type PublicSearchObservation={role:string;country:string;location:string;submittedAt:string;result:SearchResult};
const scrubResult=(result:SearchResult)=>result.state==='indexed'?searchResult({...result,shown:null,elapsedMs:result.elapsedMs??undefined}):searchResult({state:result.state,elapsedMs:result.elapsedMs??undefined});

/** Signs only bounded, server-observed values. No client credential or free text is in the proof. */
export function issuePublicSearchProof(secret:string,input:PublicSearchObservation,now=Date.now(),nonce=randomUUID()){
 if(secret.length<40||!isSearchTime(input.submittedAt,now)||!uuid.test(nonce)) return null;
 const {intent,searchCountry,region}=publicSearchDimensions({...input,selection:null});
 const safe={v:1,issuedAt:now,nonce,submittedAt:input.submittedAt,intent,searchCountry,region,result:scrubResult(input.result)};
 const body=Buffer.from(JSON.stringify(safe),'utf8').toString('base64url');
 const proof=body+'.'+signature(secret,body);
 return proof.length<=MAX_SEARCH_PROOF_LENGTH?proof:null;
}

/** Transport may forward only a server-minted, bounded, unexpired proof. */
export function consumePublicSearchProof(secret:string,proof:unknown,submittedAt:unknown,now=Date.now()){
 if(secret.length<40||typeof proof!=='string'||proof.length>MAX_SEARCH_PROOF_LENGTH||!token.test(proof)||typeof submittedAt!=='string'||!isSearchTime(submittedAt,now)) return null;
 const [body,sig]=proof.split('.');
 if(!timingSafeEqual(Buffer.from(sig,'hex'),Buffer.from(signature(secret,body),'hex'))) return null;
 try {
  const parsed=JSON.parse(Buffer.from(body,'base64url').toString('utf8'));
  if(!parsed||parsed.v!==1||parsed.submittedAt!==submittedAt||!Number.isSafeInteger(parsed.issuedAt)||parsed.issuedAt>now||!isSearchTime(submittedAt,parsed.issuedAt)||!uuid.test(parsed.nonce)) return null;
  const {nonce,intent,searchCountry,region,result}=parsed;
  return {nonce,intent,searchCountry,region,result} as {nonce:string;intent:ReturnType<typeof publicSearchDimensions>['intent'];searchCountry:string|null;region:string|null;result:SearchResult};
 } catch {return null;}
}
