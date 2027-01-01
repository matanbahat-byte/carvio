"use client";
import {useEffect,useState} from "react";
import {MOVE_STATE_KEY,buildMoveUrl,collectMove,isLegacyHost,mergeMove,moveTarget,readMoveHash} from "@/lib/domain-move";

// Runs on every page. On the old host it either moves a guest with nothing saved, or offers the
// one-time carry-over; on the new host it imports what the fragment carries and cleans the URL.
export function DomainMove(){
 const [offer,setOffer]=useState<{count:number,skipped:number}|null>(null);
 useEffect(()=>{
  let storage:Storage;
  try{storage=window.localStorage;storage.getItem(MOVE_STATE_KEY);}catch{return;}
  const carried=readMoveHash(location.hash);
  if(carried){
   const result=mergeMove(storage,carried);
   try{storage.setItem(MOVE_STATE_KEY,JSON.stringify({at:new Date().toISOString(),imported:result.imported.length,kept:result.kept.length}));}catch{}
   location.replace(location.pathname+location.search);
   return;
  }
  if(!isLegacyHost(location.hostname))return;
  // The old host still answers 200 with the same pages, so keep it out of the index while the
  // client-side move keeps working for people who arrive there with saved data. A server redirect
  // would drop the localStorage carry-over, so the page stays and the meta tag does the work.
  try{
   if(!document.querySelector('meta[name="robots"][data-legacy-host]')){
    const meta=document.createElement("meta");
    meta.name="robots";meta.content="noindex, follow";meta.setAttribute("data-legacy-host","1");
    document.head.appendChild(meta);
   }
  }catch{}
  let moved:null|string=null;
  try{moved=storage.getItem(MOVE_STATE_KEY);}catch{}
  // Only a guest who chose to stay is left alone; anyone else back on the old host is offered the move again.
  if(moved){try{if(JSON.parse(moved)?.declined)return;}catch{}}
  const collected=collectMove(storage);
  const count=Object.keys(collected.payload).length;
  if(count===0&&collected.skipped.length===0){location.replace(moveTarget()+location.pathname+location.search);return;}
  // Deferred so the panel is painted from an event-like tick rather than synchronously inside the effect.
  queueMicrotask(()=>setOffer({count,skipped:collected.skipped.length}));
 },[]);
 // Read the page language at render time: the panel only renders on the client, after the effect above.
 const he=typeof document==="undefined"?true:document.documentElement.getAttribute("data-lang")!=="en";
 const move=()=>{
  try{
   const storage=window.localStorage;
   const collected=collectMove(storage);
   const url=buildMoveUrl(location.pathname,location.search,collected.payload);
   try{storage.setItem(MOVE_STATE_KEY,JSON.stringify({at:new Date().toISOString(),offered:true}));}catch{}
   location.assign(url);
  }catch{}
 };
 const stay=()=>{
  try{window.localStorage.setItem(MOVE_STATE_KEY,JSON.stringify({at:new Date().toISOString(),declined:true}));}catch{}
  setOffer(null);
 };
 if(!offer)return null;
 return (
  <div dir={he?"rtl":"ltr"} role="dialog" aria-live="polite" className="fixed inset-x-3 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-[95] mx-auto max-w-md rounded-2xl border border-neutral-200 bg-white p-4 shadow-xl sm:inset-x-auto sm:bottom-4 sm:left-4">
   <p className="text-sm font-semibold text-neutral-900">{he?"עברנו לכתובת carviojobs.com":"We moved to carviojobs.com"}</p>
   <p className="mt-1 text-sm text-neutral-600">
    {he
     ? `הנתונים השמורים במכשיר הזה (${offer.count} פריטים) יעברו איתכם. אחרי המעבר תצטרכו להתחבר מחדש.`
     : `The data saved on this device (${offer.count} items) comes with you. You will need to sign in again after the move.`}
   </p>
   {offer.skipped>0&&<p className="mt-1 text-xs text-neutral-500">{he?`${offer.skipped} קבצים גדולים מדי להעברה אוטומטית ויישארו כאן.`:`${offer.skipped} large files are too big to move automatically and stay here.`}</p>}
   <div className="mt-3 flex flex-wrap gap-2">
    <button type="button" onClick={move} className="rounded-full bg-neutral-900 px-4 py-2 text-sm font-medium text-white">{he?"העברו אותי":"Move me"}</button>
    <button type="button" onClick={stay} className="rounded-full border border-neutral-300 px-4 py-2 text-sm font-medium text-neutral-700">{he?"השארו כאן":"Stay here"}</button>
   </div>
  </div>
 );
}
