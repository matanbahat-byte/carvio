"use client";
import { useState, useSyncExternalStore } from "react";
import { emitProductEvent } from "@/lib/product-analytics";
import { radarJobSaveHandoff } from "@/lib/job-radar-workspace";

/** Save a radar email job into the CARVIO workspace. The workspace owns sign-in and saving; this page only hands off validated details. */
export function SaveRadarJob({ language, job }: { language: "he" | "en"; job: { title: string; company: string; location: string; source_url: string } }) {
  const he = language === "he";
  const ready = useSyncExternalStore(() => () => {}, () => true, () => false);
  const [error, setError] = useState("");
  return <div className="mt-4">
    <button type="button" disabled={!ready} className="inline-block min-h-11 rounded-xl border-2 border-teal-700 px-5 py-3 font-bold text-teal-800 disabled:opacity-50" onClick={() => {
      try {
        const handoff = radarJobSaveHandoff(job, language);
        if (!handoff) { setError(he ? "לא ניתן לשמור את המשרה הזו כרגע." : "This job cannot be saved right now."); return; }
        sessionStorage.setItem("carvio.capture-handoff.v1", JSON.stringify(handoff));
        emitProductEvent("job_link_review_started", { method: "job_radar" });
        window.location.assign(`/?workspace=1&findLang=${language}&captureReview=1`);
      } catch { setError(he ? "לא ניתן לשמור במכשיר הזה. אפשרו אחסון בדפדפן ונסו שוב." : "Could not save on this device. Allow browser storage and try again."); }
    }}>{he ? "שמירת המשרה ב־CARVIO" : "Save this job in CARVIO"}</button>
    <p className="mt-2 text-sm">{he ? "השמירה מוסיפה את המשרה למעקב האישי שלך, עם התאמת קורות חיים והכנה לראיון בחינם." : "Saving adds the job to your personal tracker, with free CV matching and interview prep."}</p>
    {error && <p role="alert" className="mt-2 font-bold text-red-700">{error}</p>}
  </div>;
}
