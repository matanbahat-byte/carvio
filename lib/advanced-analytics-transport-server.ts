import { consumePublicSearchProof } from './advanced-search-proof.ts';
import { analyticsLanguage,deviceClass } from './advanced-search-metrics.ts';
import { validateEntryTransport } from './advanced-entry-transport.ts';
import { respectsAnalyticsPrivacy } from './advanced-analytics-dimensions.ts';
import { validateWorkspaceSearch } from './workspace-search-transport.ts';
import { searchTransportProof } from './search-analytics-transport.ts';

export function searchProofForCollector(secret:string,headers:Headers,eventId:string,opaque:unknown,now=Date.now()){
 if(!respectsAnalyticsPrivacy(headers,true))return null;
 const raw=searchTransportProof(opaque);
 if(!raw||raw.eventId!==eventId.toLowerCase())return null;
 const sealed=consumePublicSearchProof(secret,raw.proof,raw.submittedAt,now);
 if(!sealed)return null;
 const {nonce,intent,searchCountry,region,result}=sealed;
 return {nonce,role:intent.role,family:intent.family,seniority:intent.seniority,language:intent.language,
   searchCountry,region,selection:searchCountry?raw.selection:null,state:result.state,total:result.total,
   shown:null,direct:result.direct,companies:result.companies,elapsedMs:result.elapsedMs};
}

export function advancedPublicSearchEnabled(){
 return process.env.CARVIO_ADVANCED_SEARCH_ANALYTICS_ENABLED==='true'&&
  process.env.NEXT_PUBLIC_CARVIO_ADVANCED_SEARCH_ANALYTICS_ENABLED==='true'&&process.env.NEXT_PUBLIC_COUNTRY_ACTIVITY_ENABLED==='true';
}

export function entryForCollector(headers:Headers,input:unknown){
 if(!respectsAnalyticsPrivacy(headers,true))return null;
 const entry=validateEntryTransport(input);
 return entry?{...entry,language:analyticsLanguage(headers.get('accept-language')),
  device:deviceClass(headers.get('user-agent')||'',headers.get('sec-ch-ua-mobile'))}:null;
}

export function workspaceForCollector(headers:Headers,eventId:string,opaque:unknown,now=Date.now()){
 if(!respectsAnalyticsPrivacy(headers,true))return null;
 const allowed=validateWorkspaceSearch(opaque);
 if(!allowed||allowed.eventId!==eventId.toLowerCase())return null;
 const age=now-Date.parse(allowed.submittedAt);
 if(age<0||age>600000)return null;
 const {eventId:nonce,submittedAt,...fields}=allowed;
 if(!submittedAt)return null;
 return {...fields,nonce,state:'external_unknown' as const,total:null,shown:null,companies:null,direct:null,elapsedMs:null};
}

// Keep server-only instrumentation outside React rendering; do not time the OFF path.
export function runPublicIndexLookup<T>(lookup:()=>T,measure:boolean,clock=()=>performance.now()){
 if(!measure)return {result:lookup(),elapsedMs:null};
 const start=clock();
 const result=lookup();
 return {result,elapsedMs:Math.max(0,clock()-start)};
}
