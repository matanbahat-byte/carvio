"use client";
import { useState, useSyncExternalStore } from "react";
import { emitProductEvent } from "@/lib/product-analytics";
import { JobTrackFields, type TrackValue } from "@/components/job-track-fields";
import { withAuthReturn } from "@/lib/supabase/auth-continuation";

/** Open "found a job? add it to tracking" area on the public search page. Saving hands the entered details to the workspace, which owns the ownership/sign-in checks and the board. */
export function PublicJobTrack({ language, workspaceUrl }: { language: "he" | "en"; workspaceUrl: string }) {
  const he = language === "he";
  const ready = useSyncExternalStore(() => () => {}, () => true, () => false);
  const [value, setValue] = useState<TrackValue>({ role: "", company: "", status: "Considering" });
  const [error, setError] = useState("");
  return <form className="public-job-track" data-public-job-track onSubmit={event => {
    event.preventDefault();
    if (!(value.role.trim() && value.company.trim())) { setError(he ? "מלאו תפקיד וחברה." : "Fill in the role and company."); return; }
    try {
      sessionStorage.setItem("carvio.capture-handoff.v1", JSON.stringify({ quick: true, commit: true, firstUse: true, role: value.role.trim(), company: value.company.trim(), status: value.status, language }));
      emitProductEvent("job_link_review_started", { method: "public_search" });
      window.location.assign(withAuthReturn(workspaceUrl + "&captureReview=1", window.location.pathname + window.location.search));
    } catch { setError(he ? "לא ניתן לשמור במכשיר הזה. אפשרו אחסון בדפדפן ונסו שוב." : "Could not save on this device. Allow browser storage and try again."); }
  }}>
    <JobTrackFields language={language} idPrefix="public-track" value={value} error={error}
      onChange={(patch) => { setValue(current => ({ ...current, ...patch })); setError(""); }} />
    <button disabled={!ready} className="primary-button job-track-submit" type="submit">{value.status === "Applied" ? (he ? "שמירה וסימון כהוגשה" : "Save as applied") : (he ? "שמירה למעקב" : "Save to tracking")}</button>
    <p className="job-track-note">{he ? "אחרי השמירה תראו אישור וקישור ישיר למועמדות בלוח. אין צורך בחשבון." : "After saving you will see a confirmation and a direct link to the record on your board. No account needed."}</p>
  </form>;
}
