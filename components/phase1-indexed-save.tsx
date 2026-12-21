"use client";

import { useId, useRef, useState } from 'react';
import { WelcomeAccountAccess } from '@/components/cloud-account';
import { SaveFailure, useIndexedSave } from '@/components/indexed-save-flow';
import Link from 'next/link';
import { ContextualOffer, IndexedCareerTool } from '@/components/phase2-contextual-tool';
import { emitProductEvent } from '@/lib/product-analytics';
import { INDEXED_SAVE_STORAGE_KEY, parseIndexedIntent } from '@/lib/phase1-indexed-save';

type IndexedSaveCardProps={jobId:string;url:string;role:string;company:string;location?:string;language:'en'|'he'};

export function PhaseOneIndexedSave(props:IndexedSaveCardProps) {
  const flow=useIndexedSave();
  return <IndexedSaveCard key={flow?.accountRevision??0} {...props}/>;
}

function IndexedSaveCard({ jobId,url,role,company,location="",language }:IndexedSaveCardProps) {
  const flow=useIndexedSave();
  const id=useId();
  const trigger=useRef<HTMLButtonElement>(null);
  const dialog=useRef<HTMLDialogElement>(null);
  const inFlight=useRef(false);
  const requested=useRef<string|null>(null);
  const [open,setOpen]=useState(false);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [undo,setUndo]=useState<string|null>(null);
  const he=language==='he';
  const saved=!!flow?.snapshot.savedJobIds.includes(jobId);
  const t=(a:string,b:string)=>he?a:b;
  function close(cancel:boolean){
    if(cancel){
      emitProductEvent('auth_cancelled');
      try { if(parseIndexedIntent(localStorage.getItem(INDEXED_SAVE_STORAGE_KEY))?.flow===requested.current)localStorage.removeItem(INDEXED_SAVE_STORAGE_KEY); } catch { /* nothing to clean */ }
    }
    requested.current=null;
    dialog.current?.close();setOpen(false);
    requestAnimationFrame(()=>trigger.current?.focus({preventScroll:true}));
  }
  function showPrompt(){
    setOpen(true);
    emitProductEvent('auth_prompt_viewed');
  }
  function failure(e:unknown){
    const code=e instanceof SaveFailure?e.code:'unavailable';
    const ordered={
      account_changed:t('סביבת העבודה במכשיר שייכת לחשבון אחר. התחברו לחשבון המקורי; דבר לא השתנה.','The device workspace belongs to another account. Sign in to the original account; nothing was changed.'),
      local_exists:t('המשרה כבר שמורה במכשיר. פתחו את סביבת העבודה כדי לסנכרן אותה בלי ליצור כפילות.','This job is already saved on this device. Open your workspace to sync it without creating a duplicate.'),
      not_found:t('המשרה אינה זמינה כעת במאגר. דבר לא נשמר.','This job is no longer available in the index. Nothing was saved.'),
      changed:t('המועמדות השתנתה מאז השמירה. אפשר לנהל אותה בסביבת העבודה.','This application changed after saving. You can manage it in your workspace.'),
      fallback:t('לא הצלחנו לאמת את השמירה. אפשר לנסות שוב בלי ליצור כפילות.','We could not verify the save. You can try again without creating a duplicate.'),
    };
    setMessage(ordered[code as keyof typeof ordered]||ordered.fallback);
  }
  async function action(reason:'click'|'signed-in'|'undo'){
    if(!flow||inFlight.current)return;
    if(reason==='click'){
      if(saved)return;
      emitProductEvent('save_clicked');
      if(flow.authState==='guest'||!flow.enabled){showPrompt();return;}
    }
    if(reason==='undo'&&!undo)return;
    inFlight.current=true;setBusy(true);setMessage('');
    try{
      const r=reason==='undo' ? await flow.undo(jobId,undo!) : await flow.save(jobId,url);
      if(reason==='signed-in')close(false);
      setUndo(r.result==='saved'&&r.receipt?r.receipt:null);
      setMessage(r.result==='removed'?t('השמירה בוטלה.','Save undone.'):r.result==='existing'?t('המשרה כבר שמורה בחשבון שלך.','This job was already saved to your account.'):t('המשרה נשמרה בחשבון שלך.','Job saved to your account.'));
    }catch(e){
      if(reason==='click'&&e instanceof SaveFailure&&e.code==='sign_in')showPrompt();
      else failure(e);
    }finally{inFlight.current=false;setBusy(false);}
  }
  return <div className="flex min-w-0 flex-wrap items-center gap-2">
    <button ref={trigger} type="button" data-save-indexed-job aria-pressed={saved} disabled={busy||saved} onClick={()=>void action('click')} className={`${saved&&flow?.lastSavedJob===jobId?'phase2-saved-pulse ':''}inline-flex min-h-11 items-center rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-sm font-bold text-teal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800`}>
      {busy?t('מעדכנים…','Updating…'):saved?t('נשמרה','Saved'):t('שמירה למעקב','Save to tracking')}
    </button>
    {undo&&saved&&<button type="button" data-indexed-save-undo disabled={busy} className="min-h-11 px-2 text-sm font-semibold text-teal-900 underline" onClick={()=>void action('undo')}>{t('ביטול','Undo')}</button>}
    {message&&!open&&<p className="text-sm text-teal-900" role="status">{message}</p>}
    {saved&&!open&&flow?.lastSavedJob===jobId&&<div className="w-full rounded-xl border border-teal-100 bg-teal-50/70 p-2 text-teal-950" data-phase2-indexed-saved>
      <ContextualOffer id={`saved:${jobId}`} label={t('רוצה להגדיל את הסיכוי להגיע לראיון?', 'Want a better chance of landing an interview?')}>
        <div className="flex flex-wrap gap-2">
          <IndexedCareerTool job={{id:jobId,role,company,location,jobUrl:url}} language={language}/>
          <IndexedCareerTool job={{id:jobId,role,company,location,jobUrl:url}} language={language} kind="message"/>
          <Link className="inline-flex min-h-11 items-center px-2 text-sm font-semibold underline" href={`/?workspace=1&view=saved&lang=${language}`}>{t('למשרות השמורות','Open saved jobs')}</Link>
        </div>
      </ContextualOffer>
    </div>}
    {open&&<dialog data-indexed-save-prompt ref={node=>{dialog.current=node;if(node&&!node.open)node.showModal();}} aria-labelledby={`${id}-title`} onCancel={event=>{event.preventDefault();close(true);}} className="m-auto max-h-[calc(100dvh-2rem)] w-[min(28rem,calc(100%-2rem))] overflow-auto rounded-2xl border border-teal-200 bg-white p-5 text-teal-950 shadow-2xl [&_button]:!min-h-11 backdrop:bg-teal-950/50">
      <div className="mb-2 flex items-start justify-between gap-3"><h2 id={`${id}-title`} className="text-xl font-extrabold">{t('מצאת משרה מעניינת?','Found an interesting job?')}</h2><button className="min-h-11 min-w-11 rounded-xl border border-teal-200" type="button" aria-label={t('סגירה וחזרה לחיפוש','Close and return to search')} onClick={()=>close(true)}>×</button></div>
      <p className="text-sm font-bold"><bdi>{role}</bdi> · <bdi>{company}</bdi></p>
      <p className="mt-1 text-sm">{t('התחברו או פתחו חשבון בחינם. נשמור את המשרה ונחזיר אתכם לחיפוש.','Sign in or create a free account. We’ll save the job and return you to your search.')}</p>
      {flow?.enabled ? <WelcomeAccountAccess language={language} showEmailInitially onContinueLocal={()=>close(true)} onContinueSignedIn={()=>void action('signed-in')} indexedAuthRedirect={()=>{
        const urlWithFlow=flow.prepare(jobId,url);
        if(urlWithFlow) requested.current=new URL(urlWithFlow).searchParams.get('save');
        return urlWithFlow;
      }} /> : <div className="mt-4 grid gap-2"><p role="status" className="text-sm">{t('התחברות אינה זמינה בגרסה זו. המשרה עדיין לא נשמרה.','Account access is unavailable in this version. The job has not been saved.')}</p><button className="min-h-11 rounded-xl border border-teal-200" type="button" onClick={()=>close(true)}>{t('חזרה לחיפוש','Back to search')}</button></div>}
      {message&&<p className="mt-2 text-sm" role="status">{message}</p>}
    </dialog>}
  </div>;
}
