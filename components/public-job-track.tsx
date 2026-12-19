"use client";
import { useRef, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { createClient } from "@/lib/supabase/client";
import { MANUAL_SAVE_INTENT_KEY, parseManualSaveIntent, stageManualSave } from "@/lib/manual-save-intent";
import { JobTrackFields, type TrackValue } from "@/components/job-track-fields";
const Prompt = dynamic(() => import("@/components/indexed-save-prompt").then(m => m.IndexedSavePrompt), { ssr: false });

export function PublicJobTrack({ language, workspaceUrl }: { language: "he" | "en"; workspaceUrl: string }) {
  const he = language === "he";
  const ready = useSyncExternalStore(() => () => {}, () => true, () => false);
  const button = useRef<HTMLButtonElement>(null);
  const flow = useRef("");
  const [value, setValue] = useState<TrackValue>({ role: "", company: "", status: "Considering" });
  const [error, setError] = useState("");
  const [prompt, setPrompt] = useState(false);
  const [checking, setChecking] = useState(false);
  function stage() {
    try {
      const params = new URL(workspaceUrl, location.origin).searchParams;
      const token=stageManualSave(localStorage,{language,role:value.role.trim(),company:value.company.trim(),status:value.status,search:{q:params.get("findRole")||"",country:params.get("findCountry")||"",city:params.get("findCity")||""}});
      if(token) flow.current = token;
      return token;
    } catch { return null; }
  }
  function dismiss() {
    try { if (parseManualSaveIntent(localStorage.getItem(MANUAL_SAVE_INTENT_KEY))?.flow===flow.current) localStorage.removeItem(MANUAL_SAVE_INTENT_KEY); } catch {}
    flow.current="";setPrompt(false);window.requestAnimationFrame(()=>button.current?.focus());
  }
  function continueSignedIn() {
    const token = stage();
    if (token) window.location.assign(`/?workspace=1&lang=${language}&resumeSave=${token}`);
    else setError(he ? "לא ניתן לשמור את הפעולה בדפדפן. נסו שוב." : "We could not keep the action in this browser. Try again.");
  }
  async function start() {
    setChecking(true);setError("");
    try { if ((await createClient()?.auth.getSession())?.data.session) { continueSignedIn(); return; } } catch { /* Verify identity on return. */ }
    finally { setChecking(false); }
    setPrompt(true);
  }
  return <>
  <form className="public-job-track" data-public-job-track onSubmit={event => {
    event.preventDefault();
    if (!(value.role.trim() && value.company.trim())) { setError(he ? "מלאו תפקיד וחברה." : "Fill in the role and company."); return; }
    void start();
  }}>
    <JobTrackFields language={language} idPrefix="public-track" value={value} error={error}
      onChange={(patch) => { setValue(current => ({ ...current, ...patch })); setError(""); }} />
    <button ref={button} disabled={!ready || checking} className="primary-button job-track-submit" type="submit">{value.status === "Applied" ? (he ? "שמירה וסימון כהוגשה" : "Save as applied") : (he ? "שמירה למעקב" : "Save to tracking")}</button>
    <p className="job-track-note">{he ? "אפשר למלא בלי חשבון. כשתבחרו לשמור, נבקש להתחבר בחינם." : "Fill this in without an account. We’ll ask you to sign in for free when you save."}</p>
  </form>
  {prompt && <Prompt manual language={language} role={value.role} company={value.company} onClose={dismiss} onSignedIn={continueSignedIn} authRedirect={()=>{const token=stage();return token?`${location.origin}/auth/callback?save=${token}`:null;}} />}
  </>;
}
