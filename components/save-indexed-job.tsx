"use client";
import { emitProductEvent } from "@/lib/product-analytics";
import { withAuthReturn } from "@/lib/supabase/auth-continuation";

/** Hands an employer job link to the workspace, which reads title, company and description from it and saves it to tracking. */
export function SaveIndexedJob({ url, language, firstUse, reviewJob, source = "israel_jobs_index" }: { url: string; language: "he" | "en"; source?: "israel_jobs_index" | "job_radar"; reviewJob?: { role: string; company: string; location: string }; firstUse?: { role: string; company: string; location: string; workspaceUrl: string } }) {
  const he = language === "he";
  return <button type="button" data-save-indexed-job className="inline-flex min-h-11 items-center rounded-xl border border-[#99f6e4] bg-[#f0fdfa] px-4 py-2 text-sm font-bold text-[#0f766e]" onClick={() => {
    try {
      sessionStorage.setItem("carvio.capture-handoff.v1", JSON.stringify(firstUse ? { url, language, quick: true, commit: true, indexed: true, firstUse: true, role: firstUse.role, company: firstUse.company, location: firstUse.location } : reviewJob ? { url, language, quick: true, indexed: true, role: reviewJob.role, company: reviewJob.company, location: reviewJob.location } : { url, language }));
      emitProductEvent("job_link_review_started", { method: source });
      const back = window.location.pathname + window.location.search;
      window.location.assign(withAuthReturn(firstUse ? firstUse.workspaceUrl + "&captureReview=1" : "/?" + new URLSearchParams({ workspace: "1", captureReview: "1" }), back));
    } catch { window.alert(he ? "לא ניתן לשמור במכשיר הזה. אפשרו אחסון בדפדפן ונסו שוב." : "Could not save on this device. Allow browser storage and try again."); }
  }}>{he ? "שמירה למעקב" : "Save to tracking"}</button>;
}
