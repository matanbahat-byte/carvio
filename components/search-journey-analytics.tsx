"use client";
import { useEffect } from "react";
import { trackHomeUX } from "@/lib/home-ux-metrics";
import { emitProductEvent } from "@/lib/product-analytics";
import { PUBLIC_SEARCH_RECEIPT, readPublicSearchReceiptDetails } from "@/lib/public-search-measurement";

import { browserAllowsAdvancedSearch } from "@/lib/search-analytics-transport";

// Only coarse events cross the existing analytics bridge. URLs and criteria stay out.
export function SearchJourneyAnalytics({submittedAt, resultsKind,proof,indexedObserved=false}:{submittedAt: string; proof?:string|null; indexedObserved?:boolean; resultsKind: "indexed" | "external_only"}) {
 useEffect(()=>{
  const store=window.sessionStorage;
  let searchId:string|null=null,resultEventId:string|null=null;
  let lastShown:number|null|undefined,receiptChecked=false, measuredView=false;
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
    if (!measuredView && submittedAt && searchId && store.getItem("carvio.ux-results-tracked.v1")!==marker) {
     const elapsed=Math.floor((Date.now()-Date.parse(submittedAt))/1000);
     if (Number.isFinite(elapsed)&&elapsed>=0&&elapsed<=1800) {
      trackHomeUX(elapsed<=30?"results_30s_results":"results_later_results",elapsed);
      store.setItem("carvio.ux-results-tracked.v1",marker);measuredView=true;
     }
    }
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
    }
   }catch{}
  };
  document.addEventListener("click",click);document.addEventListener("visibilitychange",visibility);
  return ()=>{resultsObserver?.disconnect();cardsObserver?.disconnect();document.removeEventListener("visibilitychange",resultsViewed);window.clearTimeout(timer);document.removeEventListener("click",click);document.removeEventListener("visibilitychange",visibility);};
 },[submittedAt, resultsKind,proof,indexedObserved]);
 return null;
}
