'use client';
import { useEffect, useId, useState } from 'react';
import { WelcomeAccountAccess } from '@/components/cloud-account';
import { createClient } from '@/lib/supabase/client';
import { rememberSearchReturn } from '@/lib/auth-search-return';

export function ContextualSearchSignup({ language }: { language: 'he'|'en' }) {
  const he=language==='he'; const heading=useId();
  const [guest,setGuest]=useState(false);
  const [dismissed,setDismissed]=useState(false);
  const [open,setOpen]=useState(false);
  useEffect(()=>{
    let alive=true; const client=createClient();
    const later=Promise.resolve().then(()=>{ if(!alive)return;try { setDismissed(sessionStorage.getItem('carvio.results-signup-dismiss.v1')==='1'); } catch { /* privacy mode */ } if(!client)setGuest(true); });
    void later;
    void client?.auth.getSession().then(({data,error})=>{ if(alive&&!error)setGuest(!data.session); }).catch(()=>{});
    const subscription=client?.auth.onAuthStateChange((_event,session)=>{ if(alive)setGuest(!session); }).data.subscription;
    return ()=>{alive=false;subscription?.unsubscribe();};
  },[]);
  if(!guest||dismissed)return null;
  const dismiss=()=>{setDismissed(true);try{sessionStorage.setItem('carvio.results-signup-dismiss.v1','1');}catch{ /* no repeat during this render */ }};
  return <section aria-labelledby={heading} data-contextual-search-signup className="mx-auto mt-6 max-w-5xl rounded-2xl border border-[#cfe7df] bg-white p-4 text-[#174e44]">
    <h2 id={heading} className="font-extrabold">{he?'מצאת משרה שמעניינת אותך?':"Found a job you're interested in?"}</h2>
    <p className="mt-1 text-sm">{he?'שמרו משרות, עקבו אחרי מועמדויות וקבלו התראות אישיות במקום אחד.':'Save jobs, track applications and get personalized alerts in one place.'}</p>
    <details className="mt-2" open={open} onToggle={e=>setOpen(e.currentTarget.open)}>
      <summary data-ux-view="signup_impression_results" data-ux-action="signup_tap_results" className="inline-flex min-h-11 cursor-pointer items-center rounded-xl bg-[#e2f6ee] px-3 py-2 font-bold text-[#145850]">{he?'יצירת חשבון בחינם':'Create a free account'}</summary>
      {open&&<WelcomeAccountAccess language={language} authFlow="search-return" analyticsSource="results" onBeforeSignIn={()=>rememberSearchReturn(localStorage,location.pathname+location.search)} onContinueLocal={dismiss}/>}
    </details>
    {!open && <button type="button" className="ms-1 min-h-11 px-2 text-sm text-[#36574e] underline" onClick={dismiss}>{he?'לא עכשיו':'Not now'}</button>}
  </section>;
}
