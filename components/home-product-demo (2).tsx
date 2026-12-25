"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { createClient } from "@/lib/supabase/client";
import { PRODUCT_EVENT_CHANNEL } from "@/lib/product-analytics";

const DURATION = 25;
const KEY = "carvio.product-demo-attribution.v1";
const TTL = 30 * 60 * 1000;
type Lang = "en" | "he";
type Layout = "mobile" | "desktop";
type Metric = "view" | "completion" | "abandonment" | "search" | "signup";
type Variant = { language: Lang; layout: Layout };
type Attribution = Variant & { at: number; search?: boolean; signup?: boolean };
function allowed() {
  return !new URLSearchParams(location.search).has("demo") && navigator.doNotTrack !== "1" &&
    !(navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl;
}
function metric(event: Metric, { language, layout }: Variant) {
  if (!allowed()) return;
  // No URL, account, cookie, form content, visitor ID, or referrer is sent.
  void fetch("/api/demo-metrics", {
    method: "POST", credentials: "omit", referrerPolicy: "no-referrer", keepalive: true,
    headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event, language, layout }),
  }).catch(() => {});
}
function remember(data: Attribution) {
  try { sessionStorage.setItem(KEY, JSON.stringify(data)); } catch { /* Video still works. */ }
}
function attribution(): Attribution | null {
  try {
    const x = JSON.parse(sessionStorage.getItem(KEY) || "null") as Attribution | null;
    if (x && Number.isFinite(x.at) && Date.now() - x.at >= 0 && Date.now() - x.at < TTL &&
        (x.language === "en" || x.language === "he") && (x.layout === "mobile" || x.layout === "desktop")) return x;
    sessionStorage.removeItem(KEY);
  } catch { /* Storage is optional. */ }
  return null;
}

export function DemoConversionObserver() {
  useEffect(() => {
    if (!allowed()) return;
    const convertSearch = () => {
      const seen = attribution();
      if (!seen || seen.search) return;
      remember({ ...seen, search: true }); metric("search", seen);
    };
    const submit = (e: Event) => {
      if (e.target instanceof HTMLFormElement && e.target.matches("form[data-find-search]") && e.target.checkValidity()) convertSearch();
    };
    const verifySignup = async () => {
      const seen = attribution();
      if (!seen || seen.signup) return;
      try {
        const client = createClient();
        if (!client) return;
        const { data: { session } } = await client.auth.getSession();
        const current = attribution();
        // An existing account logging in after a viewing doesn't count as a new signup.
        const created = Date.parse(session?.user.created_at || "");
        if (!current || current.at !== seen.at || current.signup || !Number.isFinite(created) || created < current.at || created > Date.now() + 5000) return;
        remember({ ...current, signup: true }); metric("signup", current);
      } catch { /* Attribution must never block authentication. */ }
    };
    const onProduct = (e: Event) => {
      const name = (e as CustomEvent<{eventName?: string}>).detail?.eventName;
      if (name === "search_submitted") convertSearch();
      if (name === "cloud_sign_in_completed") void verifySignup();
    };
    const onLoad = () => { void verifySignup(); };
    document.addEventListener("submit", submit, true);
    window.addEventListener(PRODUCT_EVENT_CHANNEL, onProduct);
    window.addEventListener("pageshow", onLoad);
    onLoad();
    return () => {
      document.removeEventListener("submit", submit, true);
      window.removeEventListener(PRODUCT_EVENT_CHANNEL, onProduct);
      window.removeEventListener("pageshow", onLoad);
    };
  }, []);
  return null;
}

export function HomeProductDemo({ language }: { language: Lang }) {
  const he = language === "he", t = (a: string,b: string) => he ? a : b;
  const [layout,setLayout] = useState<Layout | null>(null);
  const [ended,setEnded] = useState(false);
  const [error,setError] = useState(false);
  const launcher = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const player = useRef<HTMLVideoElement>(null);
  const watched = useRef({ started: false, complete: false, abandoned: false });
  const titleId = useId(), descriptionId = useId();
  useEffect(() => {
    const node = dialog.current;
    if (!layout || !node) return;
    node.showModal();
    const variant = { language, layout };
    const abandon = () => {
      const state = watched.current;
      if (state.started && !state.complete && !state.abandoned) { state.abandoned = true; metric("abandonment",variant); }
    };
    const pagehide = (e: PageTransitionEvent) => {
      if (e.persisted) player.current?.pause();
      else abandon();
    };
    window.addEventListener("pagehide",pagehide);
    return () => { window.removeEventListener("pagehide",pagehide); abandon(); };
  },[language,layout]);
  const open = () => {
    watched.current = { started:false, complete:false, abandoned:false };
    setEnded(false); setError(false);
    setLayout(matchMedia("(max-width: 767px), (orientation: portrait) and (pointer: coarse)").matches ? "mobile" : "desktop");
  };
  const close = () => {
    player.current?.pause(); dialog.current?.close(); setLayout(null);
    launcher.current?.focus({ preventScroll:true });
  };
  const next = (to: "search" | "alerts") => {
    close();
    requestAnimationFrame(() => {
      const target = to === "search" ? document.querySelector<HTMLInputElement>("[data-home-public-search] input[name=q]") : document.querySelector<HTMLElement>("#job-alerts");
      if (to === "alerts") {
        const disclosure = target?.querySelector("details");
        if (disclosure) disclosure.open = true;
        (disclosure?.querySelector("summary") || target?.querySelector("input,button"))?.focus({ preventScroll:true });
      } else target?.focus({ preventScroll:true });
      target?.scrollIntoView({block:to === "search" ? "center" : "start", behavior:"instant"});
    });
  };
  return <>
    <button ref={launcher} type="button" data-product-demo-launcher aria-haspopup="dialog" onClick={open}
      className="mx-auto inline-flex min-h-11 max-w-full items-center justify-center gap-2 rounded-lg px-2 text-center text-sm font-bold text-teal-800 underline decoration-teal-600/50 underline-offset-4 hover:text-teal-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800" dir={he ? "rtl" : "ltr"}>
      <span aria-hidden="true">▶</span>{t(`איך CARVIO עובד? צפו ב־${DURATION} שניות`,`See CARVIO in action in ${DURATION} seconds`)}
    </button>
    {layout && createPortal(<dialog ref={dialog} aria-labelledby={titleId} aria-describedby={descriptionId} lang={language} dir={he ? "rtl" : "ltr"}
      className={`fixed inset-0 m-auto max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.25rem)] overflow-auto overscroll-contain rounded-2xl border border-teal-100 bg-white p-3 text-start text-[#102e28] shadow-2xl backdrop:bg-[#102e28]/75 sm:p-5 ${layout === "mobile" ? "max-w-sm" : "max-w-4xl"}`}
      onCancel={e=>{e.preventDefault();close();}} onClick={e=>{if (e.target === e.currentTarget) {const r=e.currentTarget.getBoundingClientRect(); if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();}}}>
      <header className="mb-2 flex items-start justify-between gap-3">
        <div><p className="text-xs font-black tracking-widest text-teal-800" dir="ltr">CARVIO</p><h2 id={titleId} className="text-lg font-extrabold sm:text-xl">{t("איך CARVIO עובד?","See CARVIO in action")}</h2><p id={descriptionId} className="sr-only">{t("סיור של 25 שניות עם כיתוב על המסך. אפשר לצפות בלי קול.","A 25-second product tour with on-screen captions. Sound is optional.")}</p></div>
        <button type="button" autoFocus onClick={close} aria-label={t("סגירת הסרטון","Close video")} className="grid min-h-11 min-w-11 place-items-center rounded-full border border-teal-100 text-2xl hover:bg-teal-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"><span aria-hidden="true">×</span></button>
      </header>
      <video ref={player} data-product-demo-player className={`mx-auto block max-h-[66dvh] max-w-full rounded-lg bg-[#102e28] ${layout === "mobile" ? "aspect-[9/16]" : "aspect-video w-full"}`}
        controls playsInline autoPlay muted preload="none" dir="ltr" aria-label={t("סרטון הדגמה של CARVIO","CARVIO demonstration video")}
        src={`/carvio-demo-${language}-${layout}.mp4`}
        onError={()=>setError(true)} onPlaying={()=>{
          if (watched.current.started) return;
          watched.current.started=true;
          if (allowed()) remember({ at:Date.now(),language,layout });
          metric("view",{language,layout});
        }} onEnded={e=>{
          setEnded(true);
          const v=e.currentTarget;
          let seconds=0; for(let i=0;i<v.played.length;i++) seconds+=v.played.end(i)-v.played.start(i);
          if (watched.current.started && !watched.current.complete && seconds>=v.duration*0.9) {
            watched.current.complete=true; metric("completion",{language,layout});
          }
        }} />
      {error && <p role="status" className="my-2 text-sm">{t("לא הצלחנו לטעון את הסרטון. אפשר להמשיך לחיפוש או להתראות.","The video didn't load. You can still search jobs or set up alerts.")}</p>}
      {(ended || error) && <div className="mt-3 flex flex-wrap gap-2" aria-label={t("מה עכשיו?","What’s next?")}>
        <button type="button" onClick={()=>next("search")} className="min-h-11 rounded-lg bg-teal-800 px-4 text-sm font-bold text-white hover:bg-teal-950">{t("חפשו משרות","Search jobs")}</button>
        <button type="button" onClick={()=>next("alerts")} className="min-h-11 rounded-lg border border-teal-700 px-4 text-sm font-bold text-teal-900 hover:bg-teal-50">{t("הגדרת התראות במייל","Set up email alerts")}</button>
      </div>}
      <details className="mt-2 text-xs text-teal-950"><summary className="inline-flex min-h-11 cursor-pointer items-center underline underline-offset-2">{t("תיאור הסרטון בטקסט","Video transcript")}</summary>
        <p className="pb-2 leading-relaxed">{t("חפשו Product Manager בישראל. פתחו משרה ושמרו אותה למעקב. התאימו את קורות החיים למשרה, עדכנו את שלב המועמדות והכינו מסמך לראיון. בחרו תפקיד ותדירות להתראות במייל. כל מה שצריך לחיפוש עבודה. במקום אחד. בחינם.","Search for Product Manager jobs in Israel. Open a job and save it to your tracker. Tailor your CV, change the application stage and prepare a brief for the interview. Choose a role and frequency for email alerts. Everything you need for your job search. One place. Free.")}</p>
      </details>
    </dialog>,document.body)}
  </>;
}
