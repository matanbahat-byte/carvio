import { type JoaControl, type JoaPreviewStore } from '../../lib/joa-preview-control.ts';
import { scrubRemovedIngestJobs, type JoaIngestState, type JoaIngestStore } from '../../lib/joa-free-sync.ts';

const SLOT='joa-free-israel-preview-v1';
const rest='/rest/v1/joa_free_preview_state';
const keyName='JOA_ISOLATED_STORE_KEY';
export type JoaSharedState={slot:typeof SLOT;version:number;intake:JoaIngestState;removal:JoaControl};
export interface JoaSharedStore {
  load():Promise<JoaSharedState|null>;
  cas(version:number,next:JoaSharedState):Promise<boolean>;
}
export function splitJoaStore(shared:JoaSharedStore):{intake:JoaIngestStore;removal:JoaPreviewStore;load:JoaSharedStore['load']} {
  const intact=(r:JoaSharedState|null):r is JoaSharedState=>!!r&&r.slot===SLOT&&Number.isSafeInteger(r.version)&&r.version>=0&&Number.isSafeInteger(r.intake?.revision)&&Number.isSafeInteger(r.removal?.revision)&&Array.isArray(r.intake.jobs);
  const load=async()=>{const r=await shared.load();return intact(r)?r:null;};
  return {
    load,
    intake:{read:async()=> (await load())?.intake??null,replace:async(expected,next)=>{
      if(next.revision!==expected+1)return false;
      for(let i=0;i<8;i++){
        const old=await load();if(!old||old.intake.revision!==expected)return false;
        const {staged,removed}=scrubRemovedIngestJobs(next.jobs,old.removal);
        const intake={...next,jobs:staged};
        if(removed&&intake.reports.length){const last=intake.reports.at(-1)!;intake.reports=[...intake.reports.slice(0,-1),{...last,candidatesAdded:Math.max(0,last.candidatesAdded-removed)}];}
        if(await shared.cas(old.version,{...old,version:old.version+1,intake}))return true;
      }
      return false;
    }},
    removal:{read:async()=> (await load())?.removal??null,replace:async(expected,next)=>{
      if(next.revision!==expected+1)return false;
      for(let i=0;i<8;i++){
        const old=await load();if(!old||old.removal.revision!==expected)return false;
        const {staged,removed}=scrubRemovedIngestJobs(old.intake.jobs,next);
        const intake=removed?{...old.intake,revision:old.intake.revision+1,jobs:staged}:old.intake;
        if(await shared.cas(old.version,{...old,version:old.version+1,intake,removal:next}))return true;
      }
      return false;
    }},
  };
}

/** Opt-in adapter only. No app import, schedule, program entry, credential retrieval or production fallback. */
export function openJoaPreviewStore(env:Record<string,string|undefined>,fetcher:typeof fetch) {
  if(env.VERCEL_ENV!=='preview'||env.JOA_FREE_PREVIEW_ENABLED!=='1')return null;
  const ref=env.JOA_ISOLATED_PROJECT_REF,url=env.JOA_ISOLATED_STORE_URL,key=env[keyName];
  if(!ref||!/^[a-z]{20}$/.test(ref)||url!==`https://${ref}.supabase.co`||!key||key.length<30)return null;
  for(const name of ['NEXT_PUBLIC_SUPABASE_URL','SUPABASE_URL','RADAR_SUPABASE_URL','JOA_PREVIEW_STORE_URL']) {
    const other=env[name];if(!other)continue;
    try{if(new URL(other).origin===url)return null;}catch{return null;}
  }
  const request={cache:'no-store',redirect:'error'} as const;
  const headers={apikey:key,Authorization:`Bearer ${key}`,Accept:'application/json'};
  const root=`${url}${rest}?slot=eq.${SLOT}`;
  return splitJoaStore({
    load:async()=>{const r=await fetcher(`${root}&select=slot,version,intake,removal`,{...request,headers,signal:AbortSignal.timeout(3500)});if(!r.ok)throw Error('Private Preview store unavailable');const a=await r.json();return Array.isArray(a)&&a.length===1?a[0]:null;},
    cas:async(version,next)=>{
      if(next.version!==version+1||next.slot!==SLOT)return false;
      const r=await fetcher(`${root}&version=eq.${version}`,{...request,method:'PATCH',headers:{...headers,'Content-Type':'application/json',Prefer:'return=representation'},signal:AbortSignal.timeout(3500),body:JSON.stringify({version:next.version,intake:next.intake,removal:next.removal})});
      if(!r.ok)throw Error('Private Preview checkpoint unavailable');
      const a=await r.json();return Array.isArray(a)&&a.length===1&&a[0]?.version===next.version;
    },
  });
}
