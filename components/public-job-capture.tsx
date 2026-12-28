"use client";
import { emitProductEvent } from "@/lib/product-analytics";
import { useRef, useState, useSyncExternalStore } from "react";
import { captureJobLink } from "@/lib/job-search";
import { withAuthReturn } from "@/lib/supabase/auth-continuation";

export function PublicJobCapture({language,workspaceUrl,firstUse=false}:{language:"he"|"en";workspaceUrl:string;firstUse?:boolean}) {
 const ready=useSyncExternalStore(()=>()=>{},()=>true,()=>false);
 const he=language==="he";
 const focusLogged=useRef(false);
 const [url,setUrl]=useState(""); const [error,setError]=useState("");
 return <form className={firstUse ? "grid gap-3" : "mt-6 grid gap-3 border-t border-teal-100 pt-5"} onSubmit={event=>{
  event.preventDefault();
  try { captureJobLink(url); emitProductEvent("job_link_review_started",{method:"public_search"}); sessionStorage.setItem("carvio.capture-handoff.v1",JSON.stringify({url,language,firstUse})); window.location.assign(withAuthReturn(workspaceUrl+"&captureReview=1",window.location.pathname+window.location.search)); }
  catch {setError(he?"הדביקו קישור למודעת משרה מסוימת, ולא לעמוד חיפוש.":"Paste an individual job listing URL, not a search page.");}
 }}>
 <h2 className="text-lg font-bold">{firstUse ? (he ? "הדביקו קישור למשרה" : "Paste a job link") : (he ? "מצאתם משרה? חזרו לכאן והדביקו את הקישור שלה" : "Found a job? Return here and paste its link")}</h2>
 <p className="text-sm text-teal-800">{firstUse ? (he ? "העתיקו קישור למודעת משרה מסוימת. תוכלו לבדוק את הפרטים לפני השמירה." : "Copy a link to a specific job posting. You can check the details before saving.") : (he ? "התאמת קורות חיים, כתיבת פנייה והכנה לראיון – בחינם" : "CV matching, outreach and interview preparation — free")}</p>
 <label htmlFor="public-job-url" className="text-sm font-semibold">{he?"קישור למשרה":"Job URL"}</label>
 <input id="public-job-url" type="url" required value={url} onChange={e=>{setUrl(e.target.value);setError("");}} className="min-h-11 min-w-0 rounded-xl border border-teal-300 bg-white p-3" onFocus={()=>{if(!focusLogged.current){focusLogged.current=true;emitProductEvent("landing_cta_clicked",{method:"job_link_field"});}}} onPaste={()=>emitProductEvent("job_link_pasted",{method:"public_search"})} dir="ltr" placeholder="https://…" aria-describedby={error?"public-job-error":undefined}/>
 {error&&<p id="public-job-error" role="alert">{error}</p>}
 <button disabled={!ready} className="min-h-11 rounded-xl bg-teal-700 p-3 font-bold text-white" type="submit">{he?"בדיקת הפרטים":"Review details"}</button>
 </form>;
}
