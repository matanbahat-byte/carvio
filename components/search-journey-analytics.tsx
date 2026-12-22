"use client";
import { useEffect } from "react";
import { emitProductEvent } from "@/lib/product-analytics";
import { PUBLIC_SEARCH_RECEIPT, readPublicSearchReceipt } from "@/lib/public-search-measurement";

// Only coarse events cross the existing analytics bridge. URLs and criteria stay out.
export function SearchJourneyAnalytics({submittedAt, resultsKind}:{submittedAt: string; resultsKind: "indexed" | "external_only"}) {
 useEffect(()=>{
  const store=window.sessionStorage;
  const timer=window.setTimeout(()=>{try {
   if(!store.getItem("carvio.journey-start")) store.setItem("carvio.journey-start",String(Date.now()));
   // A shared results URL is a view, not a new form submission. Only a
   // marker written by this tab's form can attribute the submission.
   store.removeItem("carvio.journey-search"); // Retire old raw-criteria dedup keys.
   const surface = readPublicSearchReceipt(store.getItem(PUBLIC_SEARCH_RECEIPT), submittedAt);
   if (surface) {
    store.removeItem(PUBLIC_SEARCH_RECEIPT);
    emitProductEvent("search_submitted", {screen:surface});
   }
  } catch { /* Analytics never blocks searching. */ }},0);
  let resultsIntersect = false;
  const resultsViewed = () => {
   if (!resultsIntersect || document.visibilityState !== "visible") return;
   try {
    const marker = submittedAt || "shared";
    if (store.getItem("carvio.public-results-viewed.v2") === marker) return;
    store.setItem("carvio.public-results-viewed.v2", marker);
    emitProductEvent("search_results_viewed", {screen:"find", method:resultsKind});
   } catch { /* Analytics is optional. */ }
  };
  let resultsObserver: IntersectionObserver | undefined;
  if (process.env.NEXT_PUBLIC_CARVIO_P0_FUNNEL_ENABLED === "true" && typeof IntersectionObserver !== "undefined") {
   resultsObserver = new IntersectionObserver(entries => {
    resultsIntersect = entries.some(entry => entry.isIntersecting);
    resultsViewed();
   });
   const resultPanel = document.querySelector("[data-find-indexed]") || document.getElementById("search-sources");
   if (resultPanel) resultsObserver.observe(resultPanel);
   document.addEventListener("visibilitychange", resultsViewed);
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
  return ()=>{resultsObserver?.disconnect();document.removeEventListener("visibilitychange",resultsViewed);window.clearTimeout(timer);document.removeEventListener("click",click);document.removeEventListener("visibilitychange",visibility);};
 },[submittedAt, resultsKind]);
 return null;
}
