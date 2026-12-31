"use client";

import { useEffect, useRef, useState, type ReactNode, type FormEvent } from "react";
import Link from "next/link";
import { isEmbeddedAuthBrowser, markBrowserAuthFlow, safeAuthReturnPath } from "@/lib/supabase/auth-continuation";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { LOCAL_WORKSPACE_OWNER_KEY, resolveWorkspaceAccess, type WorkspaceAccess } from "@/lib/workspace-access";
import { authErrorMessage } from "@/lib/supabase/auth-feedback";
import { emitSignupStartedAndFlush } from "@/lib/signup-intent";

/** Mount before Home's local hydration; unmount all sensitive state on auth change. */
export function WorkspaceAccessGate({ children, publicDiscovery }: { children: ReactNode; publicDiscovery?: ReactNode }) {
  const [access, setAccess] = useState<WorkspaceAccess | "loading">("loading");
  const [identity, setIdentity] = useState<string | null>(null);
  const [language, setLanguage] = useState<"en" | "he">("en");
  const [email, setEmail] = useState("");
  const [embedded, setEmbedded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [returnTarget, setReturnTarget] = useState<string | null>(null);
  const [capturePending, setCapturePending] = useState(false);
  const [pendingJob, setPendingJob] = useState<{ company: string; role: string } | null>(null);
  const supabaseRef = useRef<ReturnType<typeof createClient>>(null);
  const configured = isSupabaseConfigured();

  useEffect(() => {
    let cleanup = () => {};
    const timer = window.setTimeout(() => { cleanup = initialize() || (() => {}); }, 0);
    function initialize() {
    const params = new URLSearchParams(window.location.search);
    setReturnTarget(safeAuthReturnPath(params.get("return")));
    try {
      const handoff = params.get("captureReview") === "1" ? window.sessionStorage.getItem("carvio.capture-handoff.v1") : null;
      setCapturePending(Boolean(handoff));
      if (handoff) {
        const parsed = JSON.parse(handoff) as { company?: unknown; role?: unknown };
        const company = typeof parsed.company === "string" ? parsed.company.trim().slice(0, 80) : "";
        const role = typeof parsed.role === "string" ? parsed.role.trim().slice(0, 80) : "";
        setPendingJob(company || role ? { company, role } : null);
      }
    } catch { setCapturePending(false); setPendingJob(null); }
    const isDemo = params.get("demo") === "1";
    if (isDemo) { setAccess("ready"); return; }
    const requestedLang = new URLSearchParams(window.location.search).get("lang");
    setEmbedded(isEmbeddedAuthBrowser(window.navigator.userAgent));
    if (requestedLang === "he" || requestedLang === "en") setLanguage(requestedLang);
    else {
      try {
        const saved = window.localStorage.getItem("carvio.language.v1");
        setLanguage(saved === '"he"' || (saved === null && document.documentElement.lang === "he") ? "he" : "en");
      } catch { /* Ownership still fails closed below. */ }
    }
    try { supabaseRef.current = createClient(); } catch { setAccess("unavailable"); return; }
    let alive = true;
    let authChanged = false;
    let currentId: string | null = null;
    const applyIdentity = (id: string | null) => {
      if (!alive) return;
      currentId = id;
      setIdentity(id);
      setMessage("");
      setAccess(resolveWorkspaceAccess(() => window.localStorage, id));
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === LOCAL_WORKSPACE_OWNER_KEY || event.key === null) applyIdentity(currentId);
    };
    window.addEventListener("storage", onStorage);
    const supabase = supabaseRef.current;
    if (!supabase) {
      applyIdentity(null);
      return () => { alive = false; window.removeEventListener("storage", onStorage); };
    }
    void supabase.auth.getSession().then(({ data, error }) => {
      if (!alive || authChanged) return;
      if (error) { setAccess("unavailable"); return; }
      applyIdentity(data.session?.user.id || null);
    }).catch(() => { if (alive && !authChanged) setAccess("unavailable"); });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      authChanged = true;
      applyIdentity(session?.user.id || null);
    });
    return () => { alive = false; data.subscription.unsubscribe(); window.removeEventListener("storage", onStorage); };
    }
    return () => { window.clearTimeout(timer); cleanup(); };
  }, []);

  async function signIn(event: FormEvent) {
    event.preventDefault();
    if (capturePending) markBrowserAuthFlow(language, "capture-return", returnTarget);
    else if (returnTarget) markBrowserAuthFlow(language, "search-return", returnTarget);
    const supabase = supabaseRef.current;
    if (!supabase || busy || !email.trim()) return;
    setBusy(true);
    setMessage("");
    try {
      const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: `${window.location.origin}/auth/callback` } });
      if (error) throw error;
      await emitSignupStartedAndFlush("workspace_access");
      setMessage(language === "he" ? "בדקו את תיבת הדואר ופתחו את קישור הכניסה בדפדפן שבו ביקשתם אותו." : "Check your inbox and open the sign-in link in the same browser where you requested it.");
    } catch (error) { setMessage(authErrorMessage(error, language)); }
    finally { setBusy(false); }
  }

  async function googleSignIn() {
    if (capturePending) markBrowserAuthFlow(language, "capture-return", returnTarget);
    else if (returnTarget) markBrowserAuthFlow(language, "search-return", returnTarget);
    const supabase = supabaseRef.current;
    if (!supabase || busy || embedded) return;
    setBusy(true);
    try {
      const { data, error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${window.location.origin}/auth/callback`, skipBrowserRedirect: true } });
      if (error) throw error;
      if (!data.url) throw new Error("Missing sign-in URL");
      await emitSignupStartedAndFlush("workspace_access");
      window.location.assign(data.url);
    } catch (error) { setMessage(authErrorMessage(error, language)); setBusy(false); }
  }

  if (access === "ready") return <div key={identity || "local"}>{children}</div>;
  if (access === "loading") return <><main className="access-shell" aria-busy="true" aria-label="Checking workspace access">
    {/* Static first paint: no data, no state, no controls. The language comes from a tiny inline script in the layout. */}
    <p className="access-shell-brand">CARVIO</p>
    <h1>
      <span className="shell-en" lang="en">Find jobs. <em>Track applications in one place.</em></span>
      <span className="shell-he" lang="he">מצאו משרות. <em>נהלו את ההגשות במקום אחד.</em></span>
    </h1>
    <p className="access-shell-sub">
      <span className="shell-en" lang="en">Save jobs, tailor your CV and see who to follow up with. All tools are free.</span>
      <span className="shell-he" lang="he">שמרו משרות, התאימו קורות חיים ודעו למי לחזור. כל הכלים בחינם.</span>
    </p>
    {/* Plain links so both actions work even before the page finishes loading in a slow in-app browser. */}
    <div className="access-shell-actions">
      <Link className="access-shell-action access-shell-action-primary" href="/find?lang=en"><span className="shell-en" lang="en">Search jobs</span></Link>
      <Link className="access-shell-action access-shell-action-primary" href="/find?lang=he"><span className="shell-he" lang="he">חיפוש משרות</span></Link>
      <Link className="access-shell-action" href="/?add=1"><span className="shell-en" lang="en">Track applications</span><span className="shell-he" lang="he">מעקב הגשות</span></Link>
    </div>
  </main>{publicDiscovery && <div className="access-shell-discovery px-5">{publicDiscovery}</div>}</>;
  return <main lang={language} dir={language === "he" ? "rtl" : "ltr"} className="flex min-h-screen items-center justify-center bg-[#f0faf7] px-5 py-12 text-[#183a35]">
    <section className="w-full max-w-lg rounded-3xl border border-[#c7e4dd] bg-white p-7 shadow-sm" aria-labelledby="workspace-locked-title">
      <p className="mb-4 font-bold text-[#0f665b]">CARVIO</p>
      <p className="text-sm font-semibold">{language === "he" ? "ברוכים השבים ל־CARVIO" : "Welcome back to CARVIO"}</p>
      <h1 id="workspace-locked-title" className="text-2xl font-bold">{language === "he" ? "סביבת העבודה המקומית נעולה" : "This local workspace is locked"}</h1>
      {capturePending && <div data-pending-capture className="mt-3 rounded-xl border border-[#99f6e4] bg-[#f0fdfa] p-3">
        <p className="text-base font-bold text-[#134e4a]">{pendingJob?.company ? (language === "he" ? <>המשרה ב־<bdi>{pendingJob.company}</bdi> מעניינת אותך?</> : <>Interested in the job at <bdi>{pendingJob.company}</bdi>?</>) : (language === "he" ? "המשרה ששמרת מחכה כאן" : "The job you saved is waiting here")}</p>
        <p className="mt-1 text-sm font-semibold text-[#0f665b]">{language === "he" ? "שמרו אותה בחינם, עקבו אחרי ההגשה ודעו מה הצעד הבא. השמירה תושלם ברגע שתתחברו לחשבון המקורי." : "Save it free, track the application and see the next step. The save finishes as soon as you sign in to the original account."}</p>
      </div>}
      <p className="my-5 leading-7">{access === "unavailable"
        ? language === "he" ? "לא ניתן לאמת את הגישה כרגע. הנתונים נשמרו ולא הוחלפו. נסו שוב לאחר בדיקת החיבור והגדרות האחסון בדפדפן." : "Access could not be verified. Your data is preserved. Check your connection and browser storage settings, then retry."
        : identity ? (language === "he" ? "המידע במכשיר הזה שייך לחשבון אחר. התחברו לחשבון המקורי. הנתונים נשמרו." : "This device contains another account’s data. Sign in to the original account. Your data is preserved.") : (language === "he" ? "התחברו כדי להמשיך מהמקום שבו עצרתם. המידע ששמרתם במכשיר הזה מוגן." : "Sign in to pick up where you left off. Your data on this device is protected.")}</p>
      {identity ? <button className="inline-flex min-h-11 items-center rounded-xl border border-[#0f766e] px-4 py-2 font-semibold text-[#0f665b] focus-visible:outline-2 focus-visible:outline-offset-2" type="button" onClick={async () => { try { const result = await supabaseRef.current?.auth.signOut(); if (!result || result.error) throw new Error("Sign-out failed"); } catch { setMessage(language === "he" ? "היציאה נכשלה. נסו שוב." : "Sign-out failed. Please retry."); } }}>{language === "he" ? "יציאה והתחברות לחשבון המקורי" : "Sign out to use the original account"}</button> : configured && <>
        {embedded ? <p data-embedded-browser-help className="mb-4 text-sm leading-6">{language === "he" ? "לכניסה עם Google, בחרו בתפריט האפליקציה ׳פתיחה בדפדפן׳. קישור במייל צריך להיפתח בדפדפן שבו ביקשתם אותו." : "To use Google, choose Open in browser in the app’s menu. Open an email link in the browser where you requested it."}</p> : <button className="mb-4 min-h-11 w-full rounded-xl bg-[#087e73] px-4 py-2 font-semibold text-white hover:bg-[#066b62] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f665b] disabled:opacity-60" disabled={busy} type="button" onClick={() => void googleSignIn()}>{language === "he" ? "המשך עם Google" : "Continue with Google"}</button>}
        <form className="grid gap-3" onSubmit={signIn}>
          <label>{language === "he" ? "מייל החשבון המקורי" : "Original account email"}<input className="mt-2 min-h-11 w-full rounded-xl border border-[#64857d] p-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f665b]" dir="ltr" inputMode="email" autoComplete="email" autoCapitalize="none" autoCorrect="off" onInvalid={() => setMessage(language === "he" ? "בדקו שלא חסר חלק בכתובת המייל ונסו שוב." : "Check that the email address is complete and try again.")} type="email" required value={email} onChange={event => setEmail(event.target.value)} /></label>
          <button className="min-h-11 rounded-xl border border-[#0f766e] bg-white px-4 py-2 font-semibold text-[#0f665b] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-60" disabled={busy} type="submit">{language === "he" ? "שליחת קישור כניסה" : "Email a sign-in link"}</button>
        </form>
      </>}
      <p className="mt-4" role="status">{message}</p>
      <div className="mt-6 grid gap-3"><a className="inline-flex min-h-11 w-fit items-center justify-center rounded-xl border border-[#0f766e] bg-white px-4 py-2 font-semibold text-[#0f665b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f665b]" href={returnTarget || `/find?lang=${language}`}>{capturePending ? (language === "he" ? "המשך לחיפוש בלי להשלים את השמירה" : "Continue to job search without finishing the save") : (language === "he" ? "המשך לחיפוש משרות כאורח" : "Continue to job search as a guest")}</a><p className="text-sm text-[#375c57]">{language === "he" ? "חיפוש משרות לא דורש חשבון." : "Searching jobs never needs an account."}</p><button className="inline-flex min-h-11 w-fit items-center underline underline-offset-4" type="button" onClick={() => window.location.reload()}>{language === "he" ? "ניסיון נוסף" : "Retry"}</button></div>
    </section>
  </main>;
}
