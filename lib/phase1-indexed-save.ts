import { jobLinkIdentity } from './job-search.ts';

export const INDEXED_SAVE_TTL_MS = 30 * 60_000;
export const INDEXED_SAVE_STORAGE_KEY = 'carvio.phase1-indexed-save.v1';
export const INDEXED_SAVE_RECEIPT = 'carvio_phase1_indexed_receipt';
export const isIndexedSaveFlow = (v: unknown): v is string => typeof v==='string' && /^[a-f0-9]{32}$/.test(v);
export const isIndexedSaveJobId = (v: unknown): v is string => typeof v==='string' && /^[a-z][a-z0-9_-]{1,23}:[a-zA-Z0-9_.:-]{1,180}$/.test(v);
export const isIndexedCreatedId = (v: unknown): v is string => typeof v==='string' && /^indexed-[a-f0-9-]{36}$/.test(v);

export type IndexedSaveIntent = { flow:string; jobId:string; path:string; scrollY:number; until:number };

/** Return only to the fixed public result or same-job detail route, with allowlisted public filters. */
export function safeIndexedReturn(raw: unknown, jobId: string) {
  if (typeof raw!=='string'||raw.length>1700||!raw.startsWith('/')||raw.startsWith('//')) return null;
  try {
    const u=new URL(raw,'https://carvio.invalid');
    if(u.origin!=='https://carvio.invalid') return null;
    if(u.pathname!=='/find'&&u.pathname!=='/israel-jobs'&&u.pathname!==`/israel-jobs/job/${encodeURIComponent(jobId)}`) return null;
    const allowed=new Set(['lang','q','country','city','posted','since','show','searchedAt','seniority','workMode','experience','fromSearch','fromCity','fromPosted','fromShow','fromSearchedAt','fromSeniority','fromWorkMode','fromExperience','utm_source','utm_medium','utm_campaign','utm_content','utm_term']);
    const p=new URLSearchParams();
    for(const [key,val] of u.searchParams){if(allowed.has(key)&&!p.has(key)&&val.length<=120)p.set(key,val);}
    return [u.pathname,p.toString()].filter(Boolean).join('?');
  }catch{return null;}
}
export function parseIndexedIntent(raw: string|null, now=Date.now()):IndexedSaveIntent|null {
  try {
    const v=JSON.parse(raw||'null');
    if(!v||!isIndexedSaveFlow(v.flow)||!isIndexedSaveJobId(v.jobId)||!Number.isSafeInteger(v.until)||v.until<=now||v.until>now+INDEXED_SAVE_TTL_MS||!Number.isFinite(v.scrollY)||v.scrollY<0) return null;
    const path=safeIndexedReturn(v.path,v.jobId);
    return path?{flow:v.flow,jobId:v.jobId,path,scrollY:v.scrollY,until:v.until}:null;
  }catch{return null;}
}

export type StoredIndexedApplication=Record<string,unknown>&{id:string};
export function indexedMatch(record:unknown, indexId:string, identity:string|null) {
  if(!record||typeof record!=='object')return false;
  const r=record as Record<string,unknown>;
  return r.indexedJobId===indexId||Boolean(identity&&(typeof r.jobUrl==='string'&&jobLinkIdentity(r.jobUrl)===identity||typeof r.sourceUrl==='string'&&jobLinkIdentity(r.sourceUrl)===identity));
}
export function canUndoIndexed(record:StoredIndexedApplication, receipt:string, expected:Record<string,unknown>) {
  return record.id===receipt && isIndexedCreatedId(receipt) && Object.entries(expected).every(([key,value])=>Object.is(record[key],value)) && record.status==='Considering';
}
