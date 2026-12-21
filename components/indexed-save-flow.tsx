"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { createClient } from '@/lib/supabase/client';
import { LOCAL_WORKSPACE_OWNER_KEY } from '@/lib/workspace-access';
import { emitProductEvent } from '@/lib/product-analytics';
import { INDEXED_SAVE_STORAGE_KEY, INDEXED_SAVE_TTL_MS, indexedMatch, isIndexedSaveFlow, parseIndexedIntent, safeIndexedReturn } from '@/lib/phase1-indexed-save';
import { jobLinkIdentity } from '@/lib/job-search';

const API='/api/israel-jobs/account-save';
const NOTICE='carvio.phase1-save-notice.v1';
type Snapshot={savedCount:number;savedJobIds:string[]};
type Outcome={result:'saved'|'existing'|'removed';receipt?:string;firstWorkspaceSave?:boolean;owner:string};
type SaveFeedback={owner:string;last:string|null;first:string|null};
type SaveNotice={text:string;owner?:string};
type FailureCode='sign_in'|'account_changed'|'local_exists'|'not_found'|'unverified'|'unavailable'|'conflict'|'changed'|'return_expired';
export class SaveFailure extends Error { constructor(public code:FailureCode){super(code);} }
const EMPTY:Snapshot={savedCount:0,savedJobIds:[]};
const Context=createContext<null|{
  enabled:boolean;snapshot:Snapshot; authState:'guest'|'account'|'unknown';
  save:(jobId:string,url:string)=>Promise<Outcome>;undo:(jobId:string,receipt:string)=>Promise<Outcome>;
  prepare:(jobId:string,url:string)=>string|null;notice:string;lastSavedJob:string|null;firstSavedJob:string|null;accountRevision:number;
}>(null);
export const useIndexedSave=()=>useContext(Context);

const labels = {
  he: {saved:'המשרה נשמרה בחשבון שלך.',existing:'המשרה כבר שמורה בחשבון שלך.',failed:'השמירה טרם אומתה. אפשר לנסות שוב מהמשרה.',auth:'הכניסה לא הושלמה. אפשר לחזור למשרה ולנסות שוב.',expired:'פג הזמן להשלמת הכניסה. המשרה לא נשמרה. לחצו שוב על ״שמירה למעקב״ כדי לבקש קישור חדש ופתחו אותו מיד באותו דפדפן.',lost:'לא הצלחנו לשחזר שמירה ממתינה בדפדפן הזה. חזרו לחיפוש ונסו שוב.'},
  en: {saved:'Job saved to your account.',existing:'This job was already saved to your account.',failed:'The save could not be verified. You can try again from the job.',auth:'Sign-in wasn’t completed. Return to the job to try again.',expired:'The sign-in window expired. This job was not saved. Choose Save to tracking to request a new link, then open it right away in the same browser.',lost:'We could not restore a pending save in this browser. Return to search to try again.'},
};
function describeResponse(data:unknown):Snapshot|null{
  const v=data as Partial<Snapshot>|null;
  if(!v||!Number.isSafeInteger(v.savedCount)||!Array.isArray(v.savedJobIds)||!v.savedJobIds.every(x=>typeof x==='string'))return null;
  return {savedCount:v.savedCount!,savedJobIds:v.savedJobIds};
}
export function IndexedSaveProvider({children,language,enabled,resumeFlow,authResult}: {
  children:ReactNode;language:'he'|'en';enabled:boolean;resumeFlow?:string;authResult?:string;
}){
  const [snapshot,setSnapshot]=useState<Snapshot>(EMPTY);
  const [authState,setAuthState]=useState<'guest'|'account'|'unknown'>('unknown');
  const [notice,setNotice]=useState<SaveNotice|null>(null);
  const [feedback,setFeedback]=useState<SaveFeedback|null>(null);
  const [identity,setIdentity]=useState<{id:string|null;revision:number}>({id:null,revision:0});
  const active=useRef(true);
  const account=useRef<string|null>(null);
  const departedAccount=useRef(0);
  const consumed=useRef<string|null>(null);
  const clientRef=useRef<ReturnType<typeof createClient>>(null);
  const client=useCallback(()=>{ if(!enabled)return null; return clientRef.current??(clientRef.current=createClient()); },[enabled]);
  const refresh=useCallback(async(userId:string)=>{
    const revision=departedAccount.current;
    try{
      const response=await fetch(API,{cache:'no-store'});
      const data=response.ok?describeResponse(await response.json()):null;
      if(data&&active.current&&departedAccount.current===revision&&account.current===userId)setSnapshot(data);
    }catch{/* No pending receipt is shown as success. */}
  },[]);
  useEffect(()=>{
    active.current=true;
    let valid=true;
    const supabase=client();
    if(!supabase){const t=window.setTimeout(()=>setAuthState('guest'),0);return ()=>{active.current=false;window.clearTimeout(t);};}
    function apply(id:string|null){
      if(!valid)return;
      const previous=account.current;
      account.current=id;
      setAuthState(id?'account':'guest');
      if(previous!==id){
        setIdentity(value=>({id,revision:value.revision+(previous===null?0:1)}));
        setSnapshot(EMPTY);
        if(previous!==null){
          departedAccount.current++;
          setFeedback(value=>value?.owner===previous?null:value);
          setNotice(value=>!value?.owner||value.owner===previous?null:value);
        }
      }
      if(id)void refresh(id);
    }
    let changed=false;
    const {data:{subscription}}=supabase.auth.onAuthStateChange((event,session)=>{
      changed=true; if(event==='TOKEN_REFRESHED'&&account.current===session?.user.id)return;
      window.setTimeout(()=>apply(session?.user.id||null),0);
    });
    void supabase.auth.getSession().then(({data})=>{if(!changed)apply(data.session?.user.id||null);}).catch(()=>apply(null));
    const onFocus=()=>{if(account.current)void refresh(account.current);};
    window.addEventListener('focus',onFocus);
    return ()=>{valid=false;active.current=false;subscription.unsubscribe();window.removeEventListener('focus',onFocus);};
  },[client,refresh]);

  const mutate=useCallback(async(jobId:string,url:string,action:'save'|'undo',receipt?:string,flow?:string):Promise<Outcome>=>{
    const sb=client(); if(!sb)throw new SaveFailure('unavailable');
    const revision=departedAccount.current;
    const session=await sb.auth.getSession();
    const userId=session.data.session?.user.id;
    if(!userId||session.error)throw new SaveFailure('sign_in');
    const stillCurrent=()=>active.current&&departedAccount.current===revision&&(account.current===null||account.current===userId);
    if(!stillCurrent())throw new SaveFailure('account_changed');
    try{
      const owner=localStorage.getItem(LOCAL_WORKSPACE_OWNER_KEY);
      if(owner&&owner!==userId)throw new SaveFailure('account_changed');
      if(action==='save'&&url&&!snapshot.savedJobIds.includes(jobId)){
        const records:unknown=JSON.parse(localStorage.getItem('carvio.applications.v1')||'[]');
        const identity=jobLinkIdentity(url);
        if(Array.isArray(records)&&records.some(a=>indexedMatch(a,jobId,identity)))throw new SaveFailure('local_exists');
      }
    }catch(e){ if(e instanceof SaveFailure)throw e;throw new SaveFailure('unavailable'); }
    const res=await fetch(API,{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({jobId,action,receipt,flow,expectedUser:userId,language})});
    const result=await res.json().catch(()=>null);
    if(!res.ok)throw new SaveFailure(result?.error||'unavailable');
    const data=describeResponse(result);
    if(!data||!['saved','existing','removed'].includes(result.result))throw new SaveFailure('unverified');
    if(!stillCurrent())throw new SaveFailure('account_changed');
    setSnapshot(data);
    if(action==='save'&&result.result==='saved'){
      setFeedback(prev=>({owner:userId,last:jobId,first:result.firstWorkspaceSave===true?jobId:prev?.owner===userId?prev.first:null}));
    }else if(action==='undo'&&result.result==='removed'){
      setFeedback(prev=>prev?.owner===userId?{owner:userId,last:prev.last===jobId?null:prev.last,first:prev.first===jobId?null:prev.first}:prev);
    }
    return {result:result.result,owner:userId,firstWorkspaceSave:result.result==='saved'&&result.firstWorkspaceSave===true,...(typeof result.receipt==='string'?{receipt:result.receipt}:{})};
  },[client,language,snapshot.savedJobIds]);

  const prepare=useCallback((jobId:string,url:string)=>{
    if(!enabled)return null;
    const path=safeIndexedReturn(location.pathname+location.search,jobId);
    if(!path)return null;
    try{
      const flow=crypto.randomUUID().replaceAll('-','');
      localStorage.setItem(INDEXED_SAVE_STORAGE_KEY,JSON.stringify({flow,jobId,path,url,scrollY:Math.max(0,window.scrollY),until:Date.now()+INDEXED_SAVE_TTL_MS}));
      return `${location.origin}/auth/callback?save=${flow}`;
    }catch{return null;}
  },[enabled]);

  useEffect(()=>{
    const timer=window.setTimeout(()=>{
      try {
        const result=JSON.parse(sessionStorage.getItem(NOTICE)||'null');
        if(result&&result.until>Date.now()&&Object.hasOwn(labels[language],result.message)){
          const success=result.message==='saved'||result.message==='existing';
          const owner=typeof result.owner==='string'?result.owner:undefined;
          if(!success||owner){
            setNotice({text:labels[language][result.message as keyof typeof labels.en],...(success?{owner}:{})});
            if(owner&&result.message==='saved'&&typeof result.jobId==='string'){
              setFeedback({owner,last:result.jobId,first:result.firstWorkspaceSave===true?result.jobId:null});
            }
            if(location.pathname==='/find')emitProductEvent('return_to_results');
          }
        }
        sessionStorage.removeItem(NOTICE);
      }catch{/* No proof, no success message. */}
    },0);
    return ()=>window.clearTimeout(timer);
  },[language]);

  useEffect(()=>{
    if(!isIndexedSaveFlow(resumeFlow)||consumed.current===resumeFlow)return;
    const timer=window.setTimeout(()=>{
      if(consumed.current===resumeFlow)return;
      consumed.current=resumeFlow;
      void (async()=>{
        let raw:string|null=null;
        try{raw=localStorage.getItem(INDEXED_SAVE_STORAGE_KEY);}catch{/* read is not permitted */}
        const intent=parseIndexedIntent(raw);
        if(!intent||intent.flow!==resumeFlow){setNotice({text:labels[language].lost});return;}
        let message:keyof typeof labels.en='failed';
        let firstWorkspaceSave=false;
        let owner:string|undefined;
        if(authResult==='failed'||authResult==='unavailable'||authResult==='expired'){
          emitProductEvent('auth_failed');message=authResult==='expired'?'expired':'auth';
        }else if(authResult==='connected'){
          try {
            const url=JSON.parse(raw||'{}').url;
            const outcome=await mutate(intent.jobId,typeof url==='string'?url:'','save',undefined,resumeFlow);
            message=outcome.result==='existing'?'existing':'saved';firstWorkspaceSave=outcome.firstWorkspaceSave===true;owner=outcome.owner;
          }catch{/* Return to the same card with an honest retry message. */}
        }
        try{
          sessionStorage.setItem(NOTICE,JSON.stringify({message,owner,jobId:intent.jobId,firstWorkspaceSave,until:Date.now()+30000}));
          sessionStorage.setItem('carvio.public-results-location.v1',JSON.stringify({jobId:intent.jobId,scrollY:intent.scrollY,until:Date.now()+30000}));
          if(message==='saved'||message==='existing'||message==='expired')localStorage.removeItem(INDEXED_SAVE_STORAGE_KEY);
        }catch{/* Canonical public return still works. */}
        const path=new URL(intent.path,location.origin);
        if(path.pathname==='/find') path.searchParams.set('focusJob',intent.jobId);
        location.replace(path.pathname+path.search);
      })();
    },0);
    return ()=>window.clearTimeout(timer);
  },[authResult,language,mutate,resumeFlow]);

  const visibleFeedback=feedback?.owner===identity.id?feedback:null;
  const visibleNotice=notice&&(!notice.owner||notice.owner===identity.id)?notice.text:'';
  return <Context.Provider value={{enabled,snapshot,authState,notice:visibleNotice,lastSavedJob:visibleFeedback?.last??null,firstSavedJob:visibleFeedback?.first??null,accountRevision:identity.revision,prepare,save:(jobId,url)=>mutate(jobId,url,'save'),undo:(jobId,receipt)=>mutate(jobId,'','undo',receipt)}}>{children}</Context.Provider>;
}

export function IndexedSaveStatus({language}:{language:'he'|'en'}){
  const save=useIndexedSave();if(!save)return null;
  return <div className="flex flex-wrap items-center gap-3 text-sm" aria-live="polite">
    {save.notice&&<p role="status" className="font-bold text-teal-900">{save.notice}</p>}
    {save.authState==='account'&&<p data-indexed-saved-count>{language==='he'?`משרות שמורות במאגר: ${save.snapshot.savedCount}`:`Saved indexed jobs: ${save.snapshot.savedCount}`}</p>}
  </div>;
}
