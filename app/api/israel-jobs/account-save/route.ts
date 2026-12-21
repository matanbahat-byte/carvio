import { NextRequest, NextResponse } from 'next/server';
import { israelJobsIndex } from '@/lib/israel-jobs-data';
import { isIsraelLocation } from '@/lib/israel-jobs-index';
import { phase1Availability } from '@/lib/phase1-index-availability';
import { phase1AccountSaveEnabled } from '@/lib/phase1-environment';
import { emptySearchProfile, jobLinkIdentity } from '@/lib/job-search';
import { isCloudWorkspace, WorkspaceConflictError, writeCloudWorkspace } from '@/lib/cloud-workspace';
import { canUndoIndexed, indexedMatch, INDEXED_SAVE_RECEIPT, isIndexedCreatedId, isIndexedSaveFlow, isIndexedSaveJobId, type StoredIndexedApplication } from '@/lib/phase1-indexed-save';
import { createServerSupabaseClient, isServerSupabaseConfigured } from '@/lib/supabase/server';

const respond=(body:object,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
const byId=new Map(israelJobsIndex.jobs.filter(j=>isIsraelLocation(j.location)).map(j=>[j.id,j]));
const byUrl=new Map([...byId.values()].flatMap(job=>{const key=jobLinkIdentity(job.url);return key?[[key,job.id] as const]:[];}));
const initialWorkspace=(language:'en'|'he')=>({schemaVersion:1 as const,applications:[] as unknown[],contacts:[],resumes:[],recoveryEntries:[],actionEvents:[],searchTasks:[],dailyMood:'',theme:'light',language,searchProfile:emptySearchProfile,userProfile:{}});
function indexedSummary(applications:unknown[]){
  const ids=new Set<string>();
  for(const entry of applications){
    if(!entry||typeof entry!=='object')continue;
    const a=entry as Record<string,unknown>;
    const known=typeof a.indexedJobId==='string'&&byId.has(a.indexedJobId)?a.indexedJobId:undefined;
    const alias=[a.jobUrl,a.sourceUrl].flatMap(url=>typeof url==='string'?[byUrl.get(jobLinkIdentity(url)||'')]:[]).find(Boolean);
    if(known||alias)ids.add((known||alias)!);
  }
  return { savedCount:ids.size, savedJobIds:[...ids] };
}

export async function GET() {
  if(!isServerSupabaseConfigured()||!phase1AccountSaveEnabled())return respond({error:'unavailable'},503);
  try{
    const client=await createServerSupabaseClient();
    const {data:{user},error:authError}=await client.auth.getUser();
    if(authError||!user)return respond({error:'sign_in'},401);
    const {data,error}=await client.from('user_workspaces').select('workspace_data').eq('user_id',user.id).maybeSingle();
    if(error||(data&&!isCloudWorkspace(data.workspace_data)))return respond({error:'unavailable'},503);
    return respond(indexedSummary(data ? data.workspace_data.applications : []));
  }catch{return respond({error:'unavailable'},503);}
}

export async function POST(request:NextRequest){
  const origin=request.headers.get('origin');
  const host=request.headers.get('host');
  try{
    const parsed=origin?new URL(origin):null;
    if(!parsed||parsed.origin!==origin||parsed.host!==host||(!['same-origin',null].includes(request.headers.get('sec-fetch-site')))||
       (parsed.protocol!=='https:'&&!(parsed.protocol==='http:'&&['127.0.0.1','localhost'].includes(parsed.hostname)))||
       !request.headers.get('content-type')?.startsWith('application/json'))return respond({error:'not_allowed'},403);
  }catch{return respond({error:'not_allowed'},403);}
  if(!isServerSupabaseConfigured()||!phase1AccountSaveEnabled())return respond({error:'unavailable'},503);
  let input:Record<string,unknown>;
  try { const raw=await request.text(); if(raw.length>1024)return respond({error:'invalid'},400); input=JSON.parse(raw); } catch {return respond({error:'invalid'},400);}
  if(!input||(input.action!=='save'&&input.action!=='undo')||!isIndexedSaveJobId(input.jobId)||typeof input.expectedUser!=='string')return respond({error:'invalid'},400);
  if(input.action==='undo'&&!isIndexedCreatedId(input.receipt))return respond({error:'invalid'},400);
  if(input.flow!==undefined&&!isIndexedSaveFlow(input.flow))return respond({error:'invalid'},400);
  const job=byId.get(input.jobId);
  if(!job||phase1Availability().get(job.id)==='not-published')return respond({error:'not_found'},404);
  const urlKey=jobLinkIdentity(job.url);
  if(!urlKey)return respond({error:'not_found'},404);
  try{
    const client=await createServerSupabaseClient();
    const {data:{user},error:authError}=await client.auth.getUser();
    if(authError||!user)return respond({error:'sign_in'},401);
    if(user.id!==input.expectedUser)return respond({error:'account_changed'},409);
    if(input.flow&&request.cookies.get(INDEXED_SAVE_RECEIPT)?.value!==`${input.flow}:${user.id}`)return respond({error:'return_expired'},409);
    for(let attempt=0;attempt<3;attempt++){
      const {data:row,error}=await client.from('user_workspaces').select('workspace_data,updated_at').eq('user_id',user.id).maybeSingle();
      if(error||(row&&(!isCloudWorkspace(row.workspace_data)||typeof row.updated_at!=='string')))return respond({error:'unavailable'},503);
      const workspace=row?.workspace_data||initialWorkspace(input.language==='he'?'he':'en');
      const apps=workspace.applications as StoredIndexedApplication[];
      const existing=apps.find(a=>indexedMatch(a,job.id,urlKey));
      const safeUndo=existing&&existing.lastActivityAt===existing.capturedAt&&!existing.notes&&!existing.linkedResumeId&&!(Array.isArray(existing.linkedContactIds)&&existing.linkedContactIds.length)&&!(Array.isArray(existing.processStages)&&existing.processStages.length);
      if(input.action==='undo'&&(!safeUndo||!canUndoIndexed(existing,input.receipt as string,{indexedJobId:job.id,jobUrl:job.url,role:job.title,company:job.company,location:job.location})))return respond({error:'changed'},409);
      if(input.action==='save'&&existing)return respond({...indexedSummary(apps), result:'existing'});
      const now=new Date().toISOString();
      const id=`indexed-${crypto.randomUUID()}`;
      const application={id,indexedJobId:job.id,role:job.title,company:job.company,location:job.location,country:'Israel',source:job.provider,jobUrl:job.url,status:'Considering',capturedAt:now,lastActivityAt:now};
      const applications=input.action==='undo'?apps.filter(a=>a.id!==existing?.id):[application,...apps];
      const updated={...workspace,applications};
      try{await writeCloudWorkspace(client,{userId:user.id,updatedAt:row?.updated_at||null},updated);}
      catch(err){if(err instanceof WorkspaceConflictError)continue;throw err;}
      const post=await client.from('user_workspaces').select('workspace_data').eq('user_id',user.id).maybeSingle();
      if(post.error||!isCloudWorkspace(post.data?.workspace_data))return respond({error:'unverified'},503);
      const readback=post.data.workspace_data.applications as StoredIndexedApplication[];
      if(input.action==='save'&&!readback.some(a=>a.id===id&&indexedMatch(a,job.id,urlKey)))return respond({error:'unverified'},503);
      if(input.action==='undo'&&readback.some(a=>a.id===existing?.id))return respond({error:'unverified'},503);
      return respond({...indexedSummary(readback),result:input.action==='save'?'saved':'removed',...(input.action==='save'?{receipt:id,firstWorkspaceSave:apps.length===0}:{})});
    }
    return respond({error:'conflict'},409);
  }catch{return respond({error:'unavailable'},503);}
}
