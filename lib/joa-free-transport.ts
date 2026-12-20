import { JOA_FREE_ALLOWANCE, JOA_SYNC_NOT_BEFORE, nextMonthUTC, utcMonth, type JoaIntake, type JoaListingResult } from './joa-free-sync.ts';
import { type JoaReadPage } from './joa-preview-control.ts';
import { JOA_REMOVAL_FEEDS } from './joa-removal-proof.ts';

const ORIGIN='https://api.jobopportunitiesapi.org';
const approvedCategories=new Set(['Operations & Admin','Logistics & Transport','Skilled Technician','Finance','Healthcare','Retail']);
const formatTime=/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/;
const integer=(s:string|null)=>s!==null&&/^\d{1,12}$/.test(s)?Number(s):null;
function legalListing(q:URLSearchParams,kind:'estimate'|'list',now:number) {
  const keys=[...q.keys()];const allowed=['country','category','city','listed_after','listed_before',...(kind==='list'?['limit']:[])];
  const after=q.get('listed_after'),before=q.get('listed_before');
  if(keys.length!==new Set(keys).size||keys.some(k=>!allowed.includes(k))||q.get('country')!=='IL'||!approvedCategories.has(q.get('category')??'')||!after||!before||!formatTime.test(after)||!formatTime.test(before))return false;
  const start=Date.parse(after),end=Date.parse(before);
  if(!Number.isFinite(start)||!Number.isFinite(end)||start>=end||start<JOA_SYNC_NOT_BEFORE-1||start<now-8*86_400_000||end>now||end-start>86_520_000)return false;
  if(kind==='list'){const limit=integer(q.get('limit'));if(!limit||limit>40||now<JOA_SYNC_NOT_BEFORE||nextMonthUTC(now)-now<60_000)return false;}
  return true;
}
export function createJoaFreeTransport(key:string,fetcher:typeof fetch,clock:()=>number):JoaIntake & { readRemovals:JoaReadPage } {
  if(!/^sk_live_[A-Za-z0-9_-]{10,}$/.test(key))throw Error('Missing server-only JOA credential');
  const get=async(path:string,q:URLSearchParams,signal=AbortSignal.timeout(7000))=>fetcher(`${ORIGIN}${path}?${q}`,{cache:'no-store',redirect:'error',headers:{Accept:'application/json',Authorization:`Bearer ${key}`},signal});
  const json=async(r:Response)=>{
    if(!r.headers.get('content-type')?.includes('application/json'))throw Error('Unexpected provider content type');
    const contentLength=integer(r.headers.get('content-length'));
    if(contentLength!==null&&contentLength>768_000)throw Error('Provider payload too large');
    const reader=r.body?.getReader();if(!reader)throw Error('Provider payload absent');
    const decoder=new TextDecoder();let size=0,body='';
    try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>768_000){await reader.cancel();throw Error('Provider payload too large');}body+=decoder.decode(value,{stream:true});}}finally{reader.releaseLock();}
    return JSON.parse(body+decoder.decode());
  };
  let verifiedMonth:string|null=null;
  return {
    async estimate(q){
      const now=clock(),month=utcMonth(now);
      if(!legalListing(q,'estimate',now)) throw Error('Invalid scope; no provider request');
      if(verifiedMonth!==month){
        const me=await get('/v1/me',new URLSearchParams());
        if(me.status!==200)throw Error(`Provider account status HTTP ${me.status}`);
        const auth=await json(me);
        if(auth?.status!=='active'||auth?.plan!=='explore')throw Error('Expected active free Explore');
        verifiedMonth=month;
      }
      const res=await get('/v1/me/export-estimate',q);
      if(res.status!==200)throw Error(`Provider estimate HTTP ${res.status}`);
      const x=await json(res);
      if(x?.remaining_unlimited!==false||!Number.isSafeInteger(x.remaining_this_month)||x.remaining_this_month<0||x.remaining_this_month>JOA_FREE_ALLOWANCE||!Number.isSafeInteger(x.estimated_rows)||x.estimated_rows<0||utcMonth(clock())!==month)throw Error('Provider estimate not verifiable');
      return {month,used:JOA_FREE_ALLOWANCE-x.remaining_this_month,totalEstimate:x.estimated_rows};
    },
    async readListings(q){
      const now=clock();
      if(verifiedMonth!==utcMonth(now)||!legalListing(q,'list',now))throw Error('No active Explore check or invalid bounded listing request');
      const r=await get('/v1/jobs',q), h=r.headers;
      const reset=integer(h.get('X-RateLimit-Records-Reset'));
      const m: JoaListingResult={status:r.status,charged:integer(h.get('X-JOA-Records-Charged')),used:integer(h.get('X-RateLimit-Records-Used')),remaining:integer(h.get('X-RateLimit-Records-Remaining')),resetAt:reset===null?null:reset*1000,data:null};
      if(h.get('X-RateLimit-Records-Limit')!==String(JOA_FREE_ALLOWANCE)) {m.charged=null;m.used=null;m.remaining=null;}
      if(r.status===200)try{m.data=await json(r);}catch{/* Retain authoritative meter even if body is invalid. */}
      return m;
    },
    async readRemovals(feed,q,signal){
      if(!JOA_REMOVAL_FEEDS.includes(feed)||q.get('country')!=='IL'||q.get('limit')!=='200'||[...q.keys()].length!==3||!q.get('since'))throw Error('Unsupported removal request');
      const r=await get(feed,q,signal);if(r.status!==200)throw Error(`Provider removal HTTP ${r.status}`);
      return json(r);
    },
  };
}
