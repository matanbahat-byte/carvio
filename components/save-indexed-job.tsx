"use client";
import { useRef, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { createClient } from "@/lib/supabase/client";
import { indexedSaveIntent, INDEXED_SAVE_INTENT_KEY, parseIndexedSaveIntent, type IndexedSaveContext } from "@/lib/indexed-save-intent";
import { emitProductEvent } from "@/lib/product-analytics";

const subscribeToHydration = () => () => {};
const hydratedClient = () => true;
const hydratedServer = () => false;
const IndexedSavePrompt = dynamic(() => import("@/components/indexed-save-prompt").then(m => m.IndexedSavePrompt), { ssr: false });

/** Hands an employer job link to the workspace, which reads title, company and description from it and saves it to tracking. */
export function SaveIndexedJob({ url, language, firstUse, reviewJob, accountSave, source = "israel_jobs_index" }: { url: string; language: "he" | "en"; source?: "israel_jobs_index" | "job_radar"; accountSave?: IndexedSaveContext; reviewJob?: { role: string; company: string; location: string }; firstUse?: { role: string; company: string; location: string; workspaceUrl: string } }) {
  const he = language === "he";
  const ready = useSyncExternalStore(subscribeToHydration, hydratedClient, hydratedServer);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const flowRef = useRef<string>("");
  const [prompt, setPrompt] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");
  function prepareIntent() {
    if (!accountSave) return null;
    try {
      if (!flowRef.current) flowRef.current = crypto.randomUUID().replaceAll("-", "");
      const intent = indexedSaveIntent(accountSave, language, flowRef.current);
      if (!intent) return null;
      localStorage.setItem(INDEXED_SAVE_INTENT_KEY, JSON.stringify(intent));
      return intent.flow;
    } catch { return null; }
  }
  function saveWithAccount() {
    const flow = prepareIntent();
    if (flow) window.location.assign(`/?workspace=1&lang=${language}&resumeSave=${flow}`);
    else setError(he ? "לא ניתן לשמור את הפעולה בדפדפן. נסו שוב." : "We could not keep this action in your browser. Try again.");
  }
  function closePrompt() {
    try { if (parseIndexedSaveIntent(localStorage.getItem(INDEXED_SAVE_INTENT_KEY))?.flow === flowRef.current) localStorage.removeItem(INDEXED_SAVE_INTENT_KEY); } catch { /* Not staged. */ }
    flowRef.current = "";
    setPrompt(false);
    window.requestAnimationFrame(() => triggerRef.current?.focus());
  }
  async function startAccountSave() {
    setChecking(true);
    setError("");
    try {
      const supabase = createClient();
      const result = await supabase?.auth.getSession();
      if (result?.data.session) { saveWithAccount(); return; }
    } catch { /* The gate checks authentication again on return. */ }
    finally { setChecking(false); }
    setPrompt(true);
  }
  return <><button ref={triggerRef} disabled={checking || (!!accountSave && !ready)} type="button" data-save-indexed-job className="inline-flex min-h-11 items-center rounded-xl border border-[#99f6e4] bg-[#f0fdfa] px-4 py-2 text-sm font-bold text-[#0f766e]" onClick={() => {
    if (accountSave && firstUse) { void startAccountSave(); return; }
    try {
      sessionStorage.setItem("carvio.capture-handoff.v1", JSON.stringify(firstUse ? { url, language, quick: true, commit: true, indexed: true, firstUse: true, role: firstUse.role, company: firstUse.company, location: firstUse.location } : reviewJob ? { url, language, quick: true, indexed: true, role: reviewJob.role, company: reviewJob.company, location: reviewJob.location } : { url, language }));
      emitProductEvent("job_link_review_started", { method: source });
      window.location.assign(firstUse ? firstUse.workspaceUrl + "&captureReview=1" : "/?" + new URLSearchParams({ workspace: "1", captureReview: "1" }));
    } catch { window.alert(he ? "לא ניתן לשמור במכשיר הזה. אפשרו אחסון בדפדפן ונסו שוב." : "Could not save on this device. Allow browser storage and try again."); }
  }}>{he ? "שמירה למעקב" : "Save to tracking"}</button>
    {error && <p role="status" className="mt-1 text-sm text-[#526b63]">{error}</p>}
    {prompt && firstUse && <IndexedSavePrompt language={language} role={firstUse.role} company={firstUse.company} onClose={closePrompt} onSignedIn={saveWithAccount} authRedirect={() => {
      const flow = prepareIntent();
      return flow ? `${window.location.origin}/auth/callback?save=${flow}` : null;
    }} />}
  </>;
}
