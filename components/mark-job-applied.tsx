"use client";
import { ListChecks } from "lucide-react";
import { emitProductEvent } from "@/lib/product-analytics";

/** Saves this job straight into the applications tracker with the chosen status, then opens the tracker. */
export function MarkJobApplied({ role, company, url, location, language }: { role: string; company: string; url:string; location:string; language: "he" | "en" }) {
  const he = language === "he";
  return <button type="button" data-mark-job-applied className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#99f6e4] bg-[#f0fdfa] px-4 py-2 text-sm font-bold text-[#0f766e]" onClick={() => {
    try {
      sessionStorage.setItem("carvio.capture-handoff.v1", JSON.stringify({ quick: true, commit: true, indexed: true, url, location, role, company, status: "Applied", language }));
      emitProductEvent("job_link_review_started", { method: "israel_jobs_index" });
      window.location.assign("/?" + new URLSearchParams({ workspace: "1", captureReview: "1", lang: language }));
    } catch { window.alert(he ? "לא ניתן לשמור במכשיר הזה. אפשרו אחסון בדפדפן ונסו שוב." : "Could not save on this device. Allow browser storage and try again."); }
  }}><ListChecks size={16} />{he ? "הגשתי, להוסיף למעקב" : "I applied, add to tracker"}</button>;
}
