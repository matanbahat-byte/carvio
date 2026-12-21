import { israelJobsIndex } from '@/lib/israel-jobs-data';
import { phase1Availability } from '@/lib/phase1-index-availability';
import { recentIndexedMatches, publicNewJob } from '@/lib/phase2-new-jobs';
import { journeySearch } from '@/lib/phase2-returning';
import type { IndexCriteria } from '@/lib/israel-jobs-index';

export async function POST(request:Request){
  const headers={'Cache-Control':'private, no-store'};
  try{
    if(Number(request.headers.get('content-length'))>55_000)throw new Error('size');
    const text=await request.text();if(text.length>55_000)throw new Error('size');
    const data=JSON.parse(text), search=journeySearch(data.search||{});
    if(!search||search.country!=='Israel')return Response.json({available:false},{headers});
    const since=typeof data.since==='number'?data.since:0;
    const ids=Array.isArray(data.exclude)?data.exclude.slice(0,220).filter((id:unknown):id is string=>typeof id==='string'&&id.length<=220):[];
    const seniority=String(search.seniority);
    const criteria:IndexCriteria={role:search.q,city:search.city,postedSince:search.posted||undefined,
      seniority:/^(student|junior|mid|senior|lead|manager|director|executive)$/.test(seniority)?seniority as IndexCriteria['seniority']:undefined,
      workMode:search.workMode==='remote'||search.workMode==='hybrid'||search.workMode==='onsite'?search.workMode:undefined,
      experience:search.experience==='no-experience'?'no-experience':undefined};
    const jobs=recentIndexedMatches(israelJobsIndex,criteria,new Set(ids),since,Date.now(),phase1Availability());
    return Response.json({available:true, count:jobs.length,jobs:jobs.slice(0,5).map(publicNewJob)},{headers});
  }catch{return Response.json({available:false},{status:400,headers});}
}
