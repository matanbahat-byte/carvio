"use client";
import { emitProductEvent } from "@/lib/product-analytics";

/** Hands an employer job link to the workspace, which reads title, company and description from it and saves it to tracking. */
export function SaveIndexedJob({ url, language }: { url: string; language: "he" | "en" }) {
  const he = language === "he";
  return <button type="button" data-save-indexed-job className="inline-flex min-h-11 items-center rounded-xl border border-[#99f6e4] bg-[#f0fdfa] px-4 py-2 text-sm font-bold text-[#0f766e]" onClick={() => {
    try {
      sessionStorage.setItem("carvio.capture-handoff.v1", JSON.stringify({ url, language }));
      emitProductEvent("job_link_review_started", { method: "israel_jobs_index" });
      window.location.assign("/?" + new URLSearchParams({ workspace: "1", captureReview: "1" }));
    } catch { window.alert(he ? "לא ניתן לשמור במכשיר הזה. אפשרו אחסון בדפדפן ונסו שוב." : "Could not save on this device. Allow browser storage and try again."); }
  }}>{he ? "שמירה למעקב" : "Save to tracking"}</button>;
}
