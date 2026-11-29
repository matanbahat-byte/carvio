"use client";
import { useEffect } from "react";
import { emitProductEvent } from "@/lib/product-analytics";

// Only coarse events cross the existing analytics bridge. URLs and criteria stay out.
export function SearchJourneyAnalytics({searchKey}:{searchKey:string}) {
 useEffect(()=>{
  const store=window.sessionStorage;
  const timer=window.setTimeout(()=>{try {
   if(!store.getItem("carvio.journey-start")) store.setItem("carvio.journey-start",String(Date.now()));
   if(store.getItem("carvio.journey-search")!==searchKey){emitProductEvent("search_submitted",{screen:"find"});store.setItem("carvio.journey-search",searchKey);}
  } catch { /* Analytics never blocks searching. */ }},0);
  const click=(event:MouseEvent)=>{
   const link=(event.target as Element)?.closest<HTMLAnchorElement>("a[data-search-provider]");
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
  return ()=>{window.clearTimeout(timer);document.removeEventListener("click",click);document.removeEventListener("visibilitychange",visibility);};
 },[searchKey]);
 return null;
}
