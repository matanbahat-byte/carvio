"use client";

import { FormEvent, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import "./welcome-conversion.css";
import { PublicJobCapture } from "@/components/public-job-capture";
import { createPortal, flushSync } from "react-dom";
import { ArrowUpRight, CheckCircle2, Cloud, CloudOff, Download, LoaderCircle, LogOut, Mail, ShieldCheck, UploadCloud, X } from "lucide-react";
import type { Session } from "@supabase/supabase-js";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { authCallbackUrl, isEmbeddedAuthBrowser, markBrowserAuthFlow, publicAuthStartUrl, type AuthFlow } from "@/lib/supabase/auth-continuation";
import { authErrorMessage } from "@/lib/supabase/auth-feedback";
import { emitProductEvent } from "@/lib/product-analytics";
import { beginSignup, screenSignupAccount, signupFailure, signupRequest, signupStorageFailure, signupWaiting, trackSignupCta, watchSignupCta } from "@/lib/signup-funnel-browser";
import type { SignupSurface } from "@/lib/signup-funnel";
import { NextStepOptIn } from "@/components/next-step-optin";
import { flushPendingNextStepOptin } from "@/lib/next-step-optin";
import { createCloudSynchronizer, SyncConflictError, type SyncCheckpoint } from "@/lib/cloud-sync";
import { isCloudWorkspace, writeCloudWorkspace } from "@/lib/cloud-workspace";
import { LOCAL_WORKSPACE_OWNER_KEY } from "@/lib/workspace-access";

export type CloudWorkspacePayload = {
  schemaVersion: 1;
  applications: unknown[];
  contacts: unknown[];
  resumes: unknown[];
  searchProfile: unknown;
  recoveryEntries: unknown[];
  userProfile: unknown;
  dailyMood: string;
  language: "en" | "he";
  theme: string;
  actionEvents: unknown[];
  searchTasks?: unknown[];
};

type SyncState = "idle" | "saving" | "saved" | "error";

export type CloudAccountStatus = {
  configured: boolean;
  email: string;
  syncState: SyncState;
  remoteExists: boolean | null;
  autoSync: boolean;
  createdAt?: string;
};

function GoogleMark() {
  return <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M21.6 12.23c0-.71-.06-1.23-.2-1.77H12v3.4h5.52a4.7 4.7 0 0 1-2.05 3.08l-.02.11 2.98 2.31.2.02c1.83-1.7 2.97-4.19 2.97-7.15Z" fill="#4285F4"/><path d="M12 22c2.69 0 4.94-.88 6.59-2.62l-3.16-2.44c-.85.58-1.98.98-3.43.98a5.95 5.95 0 0 1-5.63-4.11l-.1.01-3.1 2.4-.04.1A9.95 9.95 0 0 0 12 22Z" fill="#34A853"/><path d="M6.37 13.81A6.18 6.18 0 0 1 6.04 12c0-.63.12-1.24.32-1.81v-.12L3.22 7.63l-.1.05A10.04 10.04 0 0 0 2 12c0 1.56.36 3.03 1.13 4.32l3.24-2.51Z" fill="#FBBC05"/><path d="M12 6.08c1.88 0 3.15.81 3.88 1.48l2.78-2.71C16.95 3.26 14.69 2 12 2a9.95 9.95 0 0 0-8.87 5.68l3.23 2.51A5.97 5.97 0 0 1 12 6.08Z" fill="#EA4335"/></svg>;
}

// Only classify known embedded clients. WhatsApp and LinkedIn can open the
// system browser with a normal user agent, so leave Google alone in that case.
const subscribeToBrowser = () => () => {};
const browserSnapshot = () => isEmbeddedAuthBrowser(navigator.userAgent);
const serverBrowserSnapshot = () => false;

export function WelcomeAccountAccess({ language, onContinueLocal, compact=false, showEmailInitially=false, onBeforeSignIn, authFlow, signupSurface }: { language: "en" | "he"; onContinueLocal: () => void; compact?:boolean; showEmailInitially?:boolean; onBeforeSignIn?:()=>boolean; authFlow?: AuthFlow; signupSurface?: SignupSurface }) {
  const configured = isSupabaseConfigured();
  const inAppBrowser = useSyncExternalStore(subscribeToBrowser, browserSnapshot, serverBrowserSnapshot);
  const supabaseRef = useRef(createClient());
  const [session, setSession] = useState<Session | null>(null);
  const [email, setEmail] = useState("");
  const [,setShowSignIn]=useState(true);
  const [showEmail, setShowEmail] = useState(showEmailInitially);
  const emailFormId = useId();
  const authOffer = useRef<HTMLDivElement>(null);
  const inlineEmailIntentTracked = useRef(false);
  const emailInputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(() => {
    if (typeof window === "undefined" || !new URLSearchParams(window.location.search).has("auth")) return "";
    return language === "he" ? "לא ניתן להשלים את הכניסה. בקשו קישור חדש ופתחו אותו באותו דפדפן, או המשיכו ללא חשבון." : "Sign-in couldn’t be completed. Request a new link and open it in the same browser, or continue without an account.";
  });
  const [copyState, setCopyState] = useState<"copied" | "manual" | null>(null);
  const [sentTo, setSentTo] = useState("");
  const [retryAfter, setRetryAfter] = useState(0);

  useEffect(() => {
    if (!retryAfter) return;
    const timer = window.setTimeout(() => setRetryAfter((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [retryAfter]);

  useEffect(() => {
    const timer = new URLSearchParams(window.location.search).has("auth")
      ? window.setTimeout(() => setShowSignIn(true), 0) : null;
    const supabase = supabaseRef.current;
    if (!supabase) return () => { if (timer !== null) window.clearTimeout(timer); };
    supabase.auth.getSession().then(({ data }) => setSession(data.session)).catch(() => setSession(null));
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => setSession(nextSession));
    return () => {
      if (timer !== null) window.clearTimeout(timer);
      data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (signupSurface) screenSignupAccount(session?.user.email);
    if (signupSurface === "post_save" && configured && !session) return watchSignupCta(authOffer.current, signupSurface);
  }, [signupSurface, session, configured]);

  async function signInWithGoogle() {
    const supabase = supabaseRef.current;
    if (!supabase || busy || inAppBrowser) return;
    const attempt = beginSignup(signupSurface, "google");
    if(onBeforeSignIn&&!onBeforeSignIn()){signupStorageFailure(attempt);setMessage(language==="he"?"לא ניתן לשמור את נקודת החזרה במכשיר. נסו לאפשר אחסון בדפדפן.":"Unable to preserve your place on this device. Please enable browser storage.");return;}
    setBusy(true);
    setMessage("");
    try {
    markBrowserAuthFlow(language, authFlow);
    signupRequest(attempt, "google");
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: authCallbackUrl(window.location.origin), skipBrowserRedirect: true },
    });
    if (error) throw error;
    if (data.url) { window.location.assign(data.url); signupWaiting(attempt); }
    else throw new Error("Missing sign-in URL");
    } catch (error) {
      signupFailure(attempt, error);
      setMessage(authErrorMessage(error, language));
    } finally {
      setBusy(false);
    }
  }

  async function sendMagicLink(event: FormEvent) {
    event.preventDefault();
    const supabase = supabaseRef.current;
    if (!supabase || !email.trim() || busy || retryAfter > 0) return;
    const attempt = beginSignup(signupSurface, "email_link", email);
    if(onBeforeSignIn&&!onBeforeSignIn()){signupStorageFailure(attempt);setMessage(language==="he"?"לא ניתן לשמור את נקודת החזרה במכשיר. נסו לאפשר אחסון בדפדפן.":"Unable to preserve your place on this device. Please enable browser storage.");return;}
    setBusy(true);
    setMessage("");
    setSentTo("");
    try {
    markBrowserAuthFlow(language, authFlow);
    signupRequest(attempt, "email_link");
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: authCallbackUrl(window.location.origin) },
    });
    if (error) throw error;
    signupWaiting(attempt);
    setSentTo(email.trim());
    setRetryAfter(60);
    setMessage(language === "he" ? "בדקו את תיבת הדואר וגם את תיקיית הספאם. פתחו את הקישור באותו דפדפן כדי להשלים את הכניסה. אין צורך בסיסמה." : "Check your inbox and spam folder. Open the link in this same browser to finish signing in. No password needed.");
    } catch (error) {
      signupFailure(attempt, error);
      setMessage(authErrorMessage(error, language));
    } finally {
      setBusy(false);
    }
  }

  if (session) {
    return <div className="welcome-account-access welcome-account-session">
      <span><CheckCircle2 />{language === "he" ? "מחוברים בתור" : "Signed in as"} <strong>{session.user.email}</strong></span>
      <button className="welcome-google-button" onClick={onContinueLocal} type="button">{language === "he" ? "כניסה לסביבת העבודה" : "Open my Carvio workspace"}<ArrowUpRight /></button>
    </div>;
  }


  const he = language === "he";
  return <div ref={authOffer} className={`welcome-account-access${compact ? " welcome-account-compact" : ""}`}>
    {compact && <div className="welcome-save-offer"><strong>{he ? "משרות חדשות ישר למייל. שמור חיפוש אחד." : "New jobs straight to your email. Save one search."}</strong></div>}
    {configured && !onBeforeSignIn && <ul className="welcome-benefits-list" aria-label={he ? "למה כדאי חשבון חינם" : "Why a free account"}>
      <li><CheckCircle2 aria-hidden="true" />{he ? "ההגשות שלכם לא נעלמות אם מנקים דפדפן או מחליפים מכשיר" : "Your applications stay safe if you clear the browser or switch device"}</li>
      <li><CheckCircle2 aria-hidden="true" />{he ? "אותו מעקב בטלפון ובמחשב" : "The same tracker on phone and computer"}</li>
      <li><CheckCircle2 aria-hidden="true" />{he ? "בלי סיסמה, בלי כרטיס אשראי. אפשר לעצור בכל רגע" : "No password, no card. Stop anytime"}</li>
    </ul>}
    {configured && <>
      {inAppBrowser ? <div className="welcome-auth-message" data-embedded-browser-help>
        <strong>{he ? "לכניסה עם Google, פתחו בדפדפן הרגיל" : "To use Google, open in your browser"}</strong>
        <p>{he ? "בתפריט האפליקציה (⋯) בחרו ״פתיחה בדפדפן״. אם בחרתם קישור במייל, פתחו אותו בדפדפן שבו ביקשתם אותו." : "Choose Open in browser from the app menu (⋯). If you use an email link, open it in the browser where you requested it."}</p>
        <p>{he ? "המייל נפתח בדפדפן אחר? התחילו שם כניסה חדשה. בחירות מקומיות לא עוברות אוטומטית." : "Did mail open in a different browser? Start sign-in again there. Local choices don’t transfer automatically."}</p>
        <button className="welcome-email-toggle" type="button" onClick={async () => { try { await navigator.clipboard.writeText(publicAuthStartUrl(location.href)); setCopyState("copied"); } catch { setCopyState("manual"); } }}>{he ? "העתיקו קישור לפתיחה בדפדפן רגיל" : "Copy link to open in your regular browser"}</button>
        {copyState && <p role="status">{copyState === "copied" ? (he ? "הקישור הועתק. הדביקו אותו בדפדפן הרגיל." : "Link copied. Paste it into your regular browser.") : (he ? "בתפריט של האפליקציה בחרו ״פתיחה בדפדפן״ או ״העתקת קישור״." : "Use Open in browser or Copy link in the app’s menu.")}</p>}
      </div> : <button className="welcome-google-button" disabled={busy} onClick={() => { emitProductEvent("landing_cta_clicked", { method: "google" }); void signInWithGoogle(); }} type="button"><GoogleMark />{he ? "המשך באמצעות Google" : "Continue with Google"}</button>}
      {!showEmailInitially && <button className="welcome-email-toggle" aria-expanded={showEmail} aria-controls={emailFormId} onClick={() => {
        emitProductEvent("landing_cta_clicked", { method: "email_link" });
        if (signupSurface) trackSignupCta(signupSurface);
        // Mount and focus during the tap, including mobile browsers that require a user gesture.
        flushSync(() => setShowEmail(true));
        emailInputRef.current?.focus();
        emailInputRef.current?.scrollIntoView({ block: "center", behavior: "instant" });
      }} type="button"><Mail />{inAppBrowser ? (he ? "כניסה בקישור במייל" : "Sign in with an email link") : (he ? "או קישור כניסה במייל" : "Or use a secure email link")}</button>}
      {showEmail && <form id={emailFormId} aria-busy={busy} className="welcome-email-form" onSubmit={sendMagicLink}><p style={{gridColumn:"1 / -1"}}>{language === "he" ? "הזינו כתובת מייל ונשלח אליה קישור כניסה. אין צורך בסיסמה." : (showEmailInitially ? "Get a secure sign-in link. No password needed." : "Enter your email and we’ll send you a sign-in link. No password needed.")}</p><input ref={emailInputRef} inputMode="email" autoCapitalize="none" autoCorrect="off" aria-label={language === "he" ? "כתובת מייל" : "Email address"} autoComplete="email" disabled={busy} onChange={(event) => {
        setEmail(event.target.value);
        if (showEmailInitially && !inlineEmailIntentTracked.current && event.target.value.trim()) {
          inlineEmailIntentTracked.current = true;
          emitProductEvent("landing_cta_clicked", { method: "email_link" });
        }
      }} placeholder="you@example.com" required type="email" value={email}/><button disabled={busy || retryAfter > 0} type="submit">{busy ? (language === "he" ? "מתחברים…" : "Connecting…") : retryAfter > 0 ? (language === "he" ? `שליחה חוזרת בעוד ${retryAfter} שניות` : `Resend in ${retryAfter}s`) : (language === "he" ? "שליחת קישור" : "Send link")}</button></form>}
      {message && <div className="welcome-auth-message" role="status">{sentTo && <strong>{language === "he" ? "בדקו את האימייל: " : "Check your email: "}{sentTo}</strong>}<p>{message}</p></div>}
      {/* Next-day reminder opt-in hidden: no production sender exists yet (audit 2026-12-07). */}
      <div className="welcome-access-divider"><span>{language === "he" ? "או" : "or"}</span></div>
    </>}
    <button className="welcome-local-button" onClick={onContinueLocal} type="button">{language === "he" ? "המשך ללא חשבון במכשיר הזה" : (showEmailInitially ? "Continue without an account" : "Continue on this device without an account")}</button>
    {compact && <div className="welcome-capture-quiet"><PublicJobCapture language={language} workspaceUrl="/?workspace=1" /></div>}
    <small><ShieldCheck />{language === "he" ? "אפשר להתחבר ולסנכרן גם מאוחר יותר. שום מידע מקומי לא יימחק." : "You can sign in and sync later. Your local data will not be deleted."}</small>
  </div>;
}

export function CloudAccount({
  language,
  workspace,
  onRestore,
  onStatusChange,
}: {
  language: "en" | "he";
  workspace: CloudWorkspacePayload;
  onRestore: (workspace: CloudWorkspacePayload) => void;
  onStatusChange?: (status: CloudAccountStatus) => void;
}) {
  const configured = isSupabaseConfigured();
  const supabaseRef = useRef(createClient());
  const [open, setOpen] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [syncState, setSyncState] = useState<SyncState>("idle");

  useEffect(() => {
    if (!open) return;

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [open]);
  const [remoteExists, setRemoteExists] = useState<boolean | null>(null);
  const [autoSync, setAutoSync] = useState(false);

  useEffect(() => {
    const openAccount = (event: Event) => {
      const entryPoint = event instanceof CustomEvent && typeof event.detail?.entryPoint === "string"
        ? event.detail.entryPoint
        : "unknown";
      setOpen(true);
      emitProductEvent("cloud_account_opened", { method: entryPoint });
    };
    window.addEventListener("carvio:open-cloud-account", openAccount);
    return () => window.removeEventListener("carvio:open-cloud-account", openAccount);
  }, []);

  useEffect(() => {
    if(syncState==="saved")window.dispatchEvent(new Event("carvio:radar-workspace-saved"));
    onStatusChange?.({
      configured,
      email: session?.user.email || "",
      createdAt: session?.user.created_at,
      syncState,
      remoteExists,
      autoSync,
    });
  }, [autoSync, configured, onStatusChange, remoteExists, session, syncState]);

  const workspaceRef = useRef(workspace);
  const restoreRef = useRef(onRestore);
  const accountRef = useRef<string | null>(null);
  const engineRef = useRef<ReturnType<typeof createCloudSynchronizer<CloudWorkspacePayload>> | null>(null);
  const languageRef = useRef(language);
  useEffect(() => { workspaceRef.current = workspace; restoreRef.current = onRestore; languageRef.current = language; }, [workspace, onRestore, language]);

  useEffect(() => {
    const supabase = supabaseRef.current;
    if (!supabase) return;
    let alive = true, changed = false;
    const apply = (next: Session | null) => {
      if (!alive) return;
      const id = next?.user.id || null;
      if (accountRef.current !== id) {
        engineRef.current?.cancel(); engineRef.current = null;
        accountRef.current = id;
        setRemoteExists(null); setSyncState("idle"); setMessage("");
        // Authentication enables synchronization; legacy device flags cannot disable it.
        setAutoSync(Boolean(id));
      }
      setSession(next);
      // Saves the reminder opt-in only if the box was ticked before sign-in and the user is now really signed in.
      void flushPendingNextStepOptin(supabase, next?.user, languageRef.current === "he" ? "he" : "en", localStorage).catch(() => undefined);
    };
    void supabase.auth.getSession().then(({data})=>{if(!changed)apply(data.session);}).catch(()=>{if(!changed)apply(null);});
    const {data} = supabase.auth.onAuthStateChange((event,next)=>{changed=true;apply(next);if(event==="SIGNED_IN"&&next)emitProductEvent("cloud_sign_in_completed",{method:"authenticated"});});
    return ()=>{alive=false;engineRef.current?.cancel();data.subscription.unsubscribe();};
  }, []);

  const userId = session?.user.id;
  useEffect(() => {
    if (!userId || !autoSync) return;
    const supabase = supabaseRef.current;
    if (!supabase) return;
    let active = true;
    const checkpointKey = `carvio.sync-checkpoint.v1:${userId}`;
    let checkpoint: SyncCheckpoint | null = null;
    try {
      if (localStorage.getItem(LOCAL_WORKSPACE_OWNER_KEY) !== userId) throw new Error("owner");
      const stored = JSON.parse(localStorage.getItem(checkpointKey) || "null");
      if (stored?.version === 1 && stored.userId === userId && typeof stored.node?.hash === "string" && stored.node?.kind === "object") checkpoint = stored;
    } catch { queueMicrotask(()=>{if(active){setSyncState("error");setMessage(languageRef.current === "he" ? "לא ניתן לאמת בעלות או גישה לשמירה המקומית. המידע לא נשלח לענן." : "Local ownership or storage could not be verified. No data was uploaded.");}});return ()=>{active=false;}; }
    let cached: {workspace: CloudWorkspacePayload; revision: string} | null = null;
    const engine = createCloudSynchronizer<CloudWorkspacePayload>({
      userId, checkpoint,
      isCurrent:()=>active && accountRef.current===userId && localStorage.getItem(LOCAL_WORKSPACE_OWNER_KEY)===userId,
      readLocal:()=>workspaceRef.current,
      preserveLocal:value=>localStorage.setItem(`carvio.cloud-recovery.v1:${userId}`,JSON.stringify({savedAt:new Date().toISOString(),workspace:value})),
      applyLocal:value=>{workspaceRef.current=value;restoreRef.current(value);},
      saveCheckpoint:value=>localStorage.setItem(checkpointKey,JSON.stringify(value)),
      readRemote:async()=>{
        const revision = await supabase.from("user_workspaces").select("updated_at").eq("user_id",userId).maybeSingle();
        if(revision.error)throw revision.error;
        if(!revision.data){setRemoteExists(false);cached=null;return null;}
        if(cached?.revision===revision.data.updated_at)return cached;
        const {data,error}=await supabase.from("user_workspaces").select("workspace_data, updated_at").eq("user_id",userId).maybeSingle();
        if(error)throw error;
        if(!data)return null;
        if(!isCloudWorkspace(data.workspace_data)||typeof data.updated_at!=="string")throw new Error("invalid-cloud-workspace");
        if(active)setRemoteExists(true);
        cached={workspace:data.workspace_data as CloudWorkspacePayload,revision:data.updated_at};return cached;
      },
      writeRemote:async(value,revision)=>{
        const result=await writeCloudWorkspace(supabase,{userId,updatedAt:revision},value);
        cached={workspace:value,revision:result.updatedAt!};return result.updatedAt!;
      },
    });
    engineRef.current=engine;
    const refresh=()=>{if(document.visibilityState==="visible")void saveToCloud();};
    const timer=window.setInterval(refresh,30000);
    window.addEventListener("focus",refresh);window.addEventListener("online",refresh);document.addEventListener("visibilitychange",refresh);
    void saveToCloud();
    return ()=>{active=false;engine.cancel();if(engineRef.current===engine)engineRef.current=null;window.clearInterval(timer);window.removeEventListener("focus",refresh);window.removeEventListener("online",refresh);document.removeEventListener("visibilitychange",refresh);};
    // Identity and opt-out control the lifetime; current workspace/language are refs.
  }, [userId, autoSync]);

  useEffect(() => {
    if(!userId || !autoSync)return;
    const timer=window.setTimeout(()=>void saveToCloud(),700);
    return ()=>window.clearTimeout(timer);
  }, [workspace, userId, autoSync]);

  useEffect(() => {
    const disable=()=>{engineRef.current?.cancel();try{if(accountRef.current){localStorage.removeItem(`carvio.sync-checkpoint.v1:${accountRef.current}`);localStorage.removeItem(`carvio.cloud-recovery.v1:${accountRef.current}`);}}catch{setSyncState("error");}setAutoSync(false);};
    window.addEventListener("carvio:disable-cloud-autosync",disable);return ()=>window.removeEventListener("carvio:disable-cloud-autosync",disable);
  }, []);

  async function sendMagicLink(event: FormEvent) {
    event.preventDefault();
    const supabase = supabaseRef.current;
    if (!supabase || !email.trim() || syncState === "saving") return;
    setSyncState("saving");
    setMessage("");
    try {
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) throw error;
    setSyncState("idle");
    emitProductEvent("cloud_sign_in_link_requested", { method: "email_link" });
    setMessage(language === "he" ? "בדקו את תיבת הדואר והספאם ופתחו את הקישור באותו דפדפן." : "Check your inbox and spam folder, then open the link in this same browser.");
    } catch (error) {
      setSyncState("error");
      setMessage(authErrorMessage(error, language));
    }
  }

  async function saveToCloud() {
    const id=accountRef.current,engine=engineRef.current;
    if(!id)return;
    if(!engine){
      setAutoSync(true);
      return;
    }
    setSyncState("saving");
    try {
      await engine.sync();
      if(accountRef.current!==id||engineRef.current!==engine)return;
      setRemoteExists(true);setSyncState("saved");
      setMessage(languageRef.current==="he"?"המידע מסונכרן עם החשבון, וזמין גם במכשירים אחרים המחוברים אליו.":"Your workspace is synced and available on other devices signed in to this account.");
    } catch(error){
      if(accountRef.current!==id||engineRef.current!==engine)return;
      setSyncState("error");
      setMessage(error instanceof SyncConflictError
        ? (languageRef.current==="he"?"אותו פרט השתנה בשני מכשירים. שני העותקים נשמרו; לא דרסנו מידע. הורידו עותק מקומי לפני פתרון ההתנגשות.":"The same information changed on two devices. Both copies are preserved; nothing was overwritten. Download a local copy before resolving the conflict.")
        : (languageRef.current==="he"?"לא ניתן לסנכרן כרגע. המידע נשמר במכשיר. ננסה שוב אוטומטית; אפשר להוריד עותק מקומי לשחזור.":"Sync is unavailable. Your data remains on this device. We will retry automatically; you can download a local recovery copy."));
    }
  }
  async function restoreFromCloud(){await saveToCloud();}
  function downloadLocalCopy(){
    const url=URL.createObjectURL(new Blob([JSON.stringify({version:1,...workspaceRef.current})],{type:"application/json"}));
    const link=document.createElement("a");link.href=url;link.download="carvio-local-recovery.json";link.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  async function signOut(){engineRef.current?.cancel();await supabaseRef.current?.auth.signOut();setRemoteExists(null);setAutoSync(false);setOpen(false);}

  const buttonLabel = !configured || !session
    ? (language === "he" ? "נשמר במכשיר · התחברות לסנכרון" : "Saved on this device · Sign in to sync")
    : syncState === "saving" ? (language === "he" ? "מסנכרן…" : "Syncing…")
    : syncState === "error" ? (language === "he" ? "לא סונכרן · נשמר במכשיר" : "Not synced · Saved on this device")
    : !autoSync ? (language === "he" ? "מושהה לאחר איפוס מקומי · יתחדש בפתיחה הבאה" : "Paused after local reset · Resumes on next visit")
    : syncState === "saved" ? (language === "he" ? "מסונכרן לחשבון" : "Synced to your account")
    : (language === "he" ? "בודק סנכרון…" : "Checking sync…");

  const mobileLabel = !session || !configured
    ? (language === "he" ? "נשמר רק כאן" : "Saved only here")
    : syncState === "saving" ? (language === "he" ? "מסנכרן…" : "Syncing…")
    : syncState === "error" ? (language === "he" ? "לא סונכרן" : "Not synced")
    : !autoSync ? (language === "he" ? "מושהה לאחר איפוס" : "Paused after reset")
    : syncState === "saved" ? (language === "he" ? "מסונכרן" : "Synced")
    : (language === "he" ? "בודק סנכרון…" : "Checking sync…");

  return <>
    <div className="cloud-account">
    <button
      aria-label={buttonLabel}
      title={buttonLabel}
      aria-controls="cloud-account-dialog"
      aria-expanded={open}
      aria-haspopup="dialog"
      className="hero-cloud-button"
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        setOpen((current) => !current);
        if (!open) emitProductEvent("cloud_account_opened", { method: "hero" });
      }}
      type="button"
    >
      {syncState === "saving" ? <LoaderCircle className="h-4 w-4 animate-spin" /> : configured && session ? <Cloud className="h-4 w-4" /> : <CloudOff className="h-4 w-4" />}
      <span className="cloud-status-desktop">{buttonLabel}</span>
      <span className="cloud-status-mobile" aria-hidden="true">{mobileLabel}</span>
    </button>
    </div>
    {open && typeof document !== "undefined" ? createPortal(<div className="cloud-account-layer">
      <button
        aria-label={language === "he" ? "סגירת חלון הגיבוי" : "Close cloud backup"}
        className="cloud-account-backdrop"
        onClick={() => setOpen(false)}
        type="button"
      />
      <section
        aria-label={language === "he" ? "חשבון וגיבוי בענן" : "Account and cloud backup"}
        aria-modal="true"
        className="cloud-account-panel"
        id="cloud-account-dialog"
        role="dialog"
      >
      <div className="cloud-account-heading"><div><ShieldCheck className="h-5 w-5" /><span><strong>{language === "he" ? "המידע שלכם, בשליטתכם" : "Your data, under your control"}</strong><small>{language === "he" ? "המשך מקומי או סנכרון אופציונלי" : "Stay local or add optional sync"}</small></span></div><button aria-label="Close" onClick={() => setOpen(false)} type="button"><X className="h-4 w-4" /></button></div>
      {!configured ? <div className="cloud-local-note"><CloudOff className="h-5 w-5" /><p><strong>{language === "he" ? "מצב מקומי פעיל" : "Local mode is active"}</strong><span>{language === "he" ? "הכול ממשיך לעבוד ולהישמר בדפדפן. בעל האתר יכול להפעיל Supabase Free בהמשך." : "Everything keeps working in this browser. The owner can enable Supabase Free later."}</span></p></div> : !session ? <form onSubmit={sendMagicLink}><label>{language === "he" ? "מייל לקבלת קישור כניסה" : "Email for a secure sign-in link"}<span><Mail className="h-4 w-4" /><input autoComplete="email" onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" type="email" value={email} /></span></label><button disabled={syncState === "saving"} type="submit">{language === "he" ? "שליחת קישור כניסה" : "Email me a sign-in link"}</button><p>{language === "he" ? "אין סיסמה לזכור. החשבון דרוש רק לסנכרון בין מכשירים." : "No password to remember. An account is only needed for cross-device sync."}</p></form> : <div className="cloud-session"><p className="cloud-session-email"><CheckCircle2 className="h-4 w-4" />{session.user.email}</p>{remoteExists === false && <div className="cloud-choice"><strong>{language === "he" ? "זהו החשבון הראשון שלכם" : "This is your first cloud backup"}</strong><span>{language === "he" ? "שמרו את המידע שכבר נמצא במכשיר הזה." : "Start by backing up the data already on this device."}</span></div>}<div className="cloud-account-actions"><button onClick={() => void saveToCloud()} type="button"><UploadCloud className="h-4 w-4" />{language === "he" ? "ניסיון נוסף" : "Retry sync"}</button><button onClick={() => void restoreFromCloud()} type="button"><Download className="h-4 w-4" />{language === "he" ? "בדיקת עדכונים מהענן" : "Check cloud updates"}</button></div><div className="cloud-autosync"><CheckCircle2 className="h-5 w-5" /><span><strong>{language === "he" ? (autoSync ? "הסנכרון פועל אוטומטית" : "מושהה לאחר איפוס מקומי") : (autoSync ? "Your workspace syncs automatically" : "Paused after local reset")}</strong><small>{language === "he" ? "אין צורך להפעיל דבר. שינויים מתעדכנים בין המכשירים המחוברים לאותו חשבון." : "Nothing to enable. Changes update across devices signed in to the same account."}</small></span></div><button className="cloud-signout" onClick={downloadLocalCopy} type="button"><Download className="h-4 w-4" />{language === "he" ? "הורדת עותק מקומי לשחזור" : "Download a local recovery copy"}</button><button className="cloud-signout" onClick={() => void signOut()} type="button"><LogOut className="h-4 w-4" />{language === "he" ? "יציאה מהחשבון" : "Sign out"}</button></div>}
      {message && <p className={`cloud-message ${syncState === "error" ? "cloud-message-error" : ""}`}>{message}</p>}
      </section>
    </div>, document.body) : null}
  </>;
}
