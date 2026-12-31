"use client";
import { useEffect, useRef, useState } from "react";
import { emitProductEvent } from "@/lib/product-analytics";
import { PUBLIC_SEARCH_RECEIPT, readPublicSearchReceiptDetails } from "@/lib/public-search-measurement";

import { browserAllowsAdvancedSearch } from "@/lib/search-analytics-transport";

// Only coarse events cross the existing analytics bridge. URLs and criteria stay out.

// The four return-prompt events are gated: they are rejected by the collector until
// migration 20261231140000_p04_measurement_events.sql is applied, so emission waits for
// this flag. The prompt itself is not gated; a click before the flag is simply not counted.
const returnPromptEvents = process.env.NEXT_PUBLIC_CARVIO_P04_RETURN_PROMPT === "true";

function ReturnPrompt({ openedAt, onDone }: { openedAt: number; onDone: () => void }) {
 const card = useRef<HTMLDivElement | null>(null);
 const shown = useRef(false);
 const hebrew = typeof document !== "undefined" && document.documentElement.lang === "he";
 const elapsed = () => Math.max(0, Math.round((Date.now() - openedAt) / 1000));
 useEffect(() => {
  const node = card.current;
  if (!node || shown.current) return;
  if (typeof IntersectionObserver === "undefined") { shown.current = true; return; }
  // Shown means actually in view, not merely rendered.
  const observer = new IntersectionObserver(entries => {
   if (shown.current || !entries.some(entry => entry.isIntersecting)) return;
   shown.current = true;
   observer.disconnect();
   if (!returnPromptEvents) return;
   try { emitProductEvent("employer_return_prompt_shown", { elapsedSeconds: Math.max(0, Math.round((Date.now() - openedAt) / 1000)) }); } catch { /* Analytics is optional. */ }
  });
  observer.observe(node);
  return () => observer.disconnect();
 }, [openedAt]);
 const answer = (eventName: string) => {
  if (returnPromptEvents) {
   try { emitProductEvent(eventName, { elapsedSeconds: elapsed() }); } catch { /* Analytics is optional. */ }
  }
  onDone();
 };
 return (
  <div ref={card} data-employer-return-prompt dir={hebrew ? "rtl" : "ltr"}
   className="relative mx-auto mt-3 flex w-full max-w-5xl flex-wrap items-center gap-2 rounded-xl border border-teal-200 bg-white/95 px-3 py-2 shadow-sm">
   <p className="text-sm font-medium text-neutral-900">{hebrew ? "הגשת מועמדות למשרה?" : "Did you apply?"}</p>
   <div className="flex flex-wrap gap-2 ms-auto">
    <button type="button" data-employer-return-applied onClick={() => answer("employer_return_applied_self_reported")}
     className="rounded-lg bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white">
     {hebrew ? "כן, הגשתי" : "Yes, I applied"}
    </button>
    <button type="button" data-employer-return-not-yet onClick={() => answer("employer_return_not_yet")}
     className="rounded-lg border border-neutral-300 px-3 py-1.5 text-xs font-medium text-neutral-800">
     {hebrew ? "עוד לא" : "Not yet"}
    </button>
    <button type="button" data-employer-return-saved onClick={() => answer("employer_return_saved")}
     className="rounded-lg border border-neutral-300 px-3 py-1.5 text-xs font-medium text-neutral-800">
     {hebrew ? "שמרתי למועד אחר" : "Saved for later"}
    </button>
   </div>
   <button type="button" onClick={onDone} aria-label={hebrew ? "סגירה" : "Dismiss"}
    className="ms-1 rounded-lg px-1.5 py-0.5 text-neutral-400 hover:text-neutral-700">×</button>
  </div>
 );
}

export function SearchJourneyAnalytics({submittedAt, resultsKind,proof,indexedObserved=false}:{submittedAt: string; proof?:string|null; indexedObserved?:boolean; resultsKind: "indexed" | "external_only"}) {
 const [returnedAt,setReturnedAt]=useState<number|null>(null);
 useEffect(()=>{
  const store=window.sessionStorage;
  let searchId:string|null=null,resultEventId:string|null=null;
  let lastShown:number|null|undefined,receiptChecked=false;
  const seenCards=new Set<Element>();
  const timer=window.setTimeout(()=>{try {
   if(!store.getItem("carvio.journey-start")) store.setItem("carvio.journey-start",String(Date.now()));
   // A shared results URL is a view, not a new form submission. Only a
   // marker written by this tab's form can attribute the submission.
   store.removeItem("carvio.journey-search"); // Retire old raw-criteria dedup keys.
   const receipt = readPublicSearchReceiptDetails(store.getItem(PUBLIC_SEARCH_RECEIPT), submittedAt);
   if (receipt) {
    store.removeItem(PUBLIC_SEARCH_RECEIPT);
    const transport=proof&&receipt.searchId&&browserAllowsAdvancedSearch(navigator)?
      {proof,eventId:receipt.searchId,submittedAt,selection:receipt.countrySelection}:undefined;
    emitProductEvent("search_submitted", {screen:receipt.surface},transport);
    if(transport){searchId=transport.eventId;resultEventId=crypto.randomUUID();}
   }
  } catch { /* Analytics never blocks searching. */ } finally {receiptChecked=true;resultsViewed();}},0);
  let resultsIntersect = false;
  const resultsViewed = () => {
   if (!resultsIntersect || document.visibilityState !== "visible" || (proof&&!receiptChecked)) return;
   try {
    const marker=submittedAt || "shared";
    const stored=store.getItem("carvio.public-results-viewed.v2")===marker;
    if(searchId&&resultEventId&&browserAllowsAdvancedSearch(navigator)){
     if(indexedObserved)for(const node of document.querySelectorAll('[data-find-indexed-job]')) {
      const rect=node.getBoundingClientRect();
      if(rect.height>0&&rect.width>0&&rect.top<innerHeight&&rect.bottom>0&&rect.left<innerWidth&&rect.right>0)seenCards.add(node);
     }
     const shown=indexedObserved?seenCards.size:null;
     if(lastShown===shown)return;
     lastShown=shown;
     store.setItem("carvio.public-results-viewed.v2",marker);
     emitProductEvent("search_results_viewed",{screen:"find",method:resultsKind},{eventId:resultEventId,step:"results_viewed",searchId,shown});
    } else if(!stored&&process.env.NEXT_PUBLIC_CARVIO_P0_FUNNEL_ENABLED==="true") {
     store.setItem("carvio.public-results-viewed.v2",marker);
     emitProductEvent("search_results_viewed", {screen:"find", method:resultsKind});
    }
   } catch { /* Analytics is optional. */ }
  };
  let resultsObserver: IntersectionObserver | undefined;
  let cardsObserver: IntersectionObserver | undefined;
  if ((proof||process.env.NEXT_PUBLIC_CARVIO_P0_FUNNEL_ENABLED === "true")&&typeof IntersectionObserver!=="undefined") {
   resultsObserver=new IntersectionObserver(entries=>{resultsIntersect=entries.some(entry=>entry.isIntersecting);resultsViewed();});
   const resultPanel=document.querySelector("[data-find-indexed]")||document.getElementById("search-sources");
   if(resultPanel)resultsObserver.observe(resultPanel);
   if(proof&&indexedObserved){
    cardsObserver=new IntersectionObserver(entries=>{
     if(document.visibilityState!=="visible")return;
     for(const entry of entries)if(entry.isIntersecting)seenCards.add(entry.target);
     resultsViewed();
    });
    for(const card of document.querySelectorAll('[data-find-indexed-job]'))cardsObserver.observe(card);
   }
   document.addEventListener("visibilitychange",resultsViewed);
  }
  const click=(event:MouseEvent)=>{
   const link=(event.target as Element)?.closest<HTMLAnchorElement>("a[data-search-provider]");
   const indexed = (event.target as Element)?.closest("a[data-funnel-indexed-job]");
   if (indexed && event.isTrusted && process.env.NEXT_PUBLIC_CARVIO_P0_FUNNEL_ENABLED === "true") {
    emitProductEvent("job_opened", {screen:"find", method:"indexed"});
   }
   if(!link)return;
   emitProductEvent("search_opened_by_source",{sourceType:link.dataset.searchProvider||"other"});
   try{store.setItem("carvio.journey-outbound","clicked");}catch{}
  };
  const visibility=()=>{
   try {
    const pending=store.getItem("carvio.journey-outbound");
    if(document.visibilityState==="hidden"&&pending==="clicked")store.setItem("carvio.journey-outbound","hidden");
    if(document.visibilityState==="visible"&&pending==="hidden"){
     store.removeItem("carvio.journey-outbound");
     emitProductEvent("search_return_observed",{method:"visibility_after_source_click"});
     // Same return, one prompt: the visitor came back from an employer site.
     setReturnedAt(Date.now());
    }
   }catch{}
  };
  document.addEventListener("click",click);document.addEventListener("visibilitychange",visibility);
  return ()=>{resultsObserver?.disconnect();cardsObserver?.disconnect();document.removeEventListener("visibilitychange",resultsViewed);window.clearTimeout(timer);document.removeEventListener("click",click);document.removeEventListener("visibilitychange",visibility);};
 },[submittedAt, resultsKind,proof,indexedObserved]);
 return returnedAt ? <ReturnPrompt openedAt={returnedAt} onDone={()=>setReturnedAt(null)} /> : null;
}
