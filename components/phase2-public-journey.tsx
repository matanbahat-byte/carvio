'use client';
import { useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { addActivity, journeySearch, writeJourney, SEARCH_RECEIPT_KEY } from '@/lib/phase2-returning';
import { LOCAL_WORKSPACE_OWNER_KEY } from '@/lib/workspace-access';
import type { PublicSearchContext } from '@/lib/public-search-context';

/** Only records in an account's device bucket once its session matches the existing owner. */
export function PublicJourney({search,jobId}:{search?:PublicSearchContext;jobId?:string}){
  const raw=search?JSON.stringify(search):'';
  useEffect(()=>{
    let active=true;
    async function persist(){
      try{
        const owner=localStorage.getItem(LOCAL_WORKSPACE_OWNER_KEY); if(!owner) return;
        const client=createClient(); if(!client)return;
        const session=await client.auth.getSession();
        if(!active||session.error||session.data.session?.user.id!==owner||localStorage.getItem(LOCAL_WORKSPACE_OWNER_KEY)!==owner||document.visibilityState!=='visible')return;
        if(jobId){writeJourney(localStorage,owner,prev=>addActivity(prev,{kind:'job',id:jobId,at:Date.now()}));return;}
        const context=raw?JSON.parse(raw) as PublicSearchContext:null;
        const receipt=JSON.parse(sessionStorage.getItem(SEARCH_RECEIPT_KEY)||'null');
        if(!context||!receipt||receipt.owner!==owner||receipt.at!==context.searchedAt||Date.now()-Date.parse(receipt.at)>60_000)return;
        const clean=journeySearch(context);if(!clean)return;
        sessionStorage.removeItem(SEARCH_RECEIPT_KEY);
        writeJourney(localStorage,owner,prev=>addActivity(prev,{kind:'search',search:clean,at:Date.now()}));
      } catch { /* Public journeys work without storage or a session. */ }
    }
    void persist();
    return ()=>{active=false;};
  },[raw,jobId]);
  return null;
}
