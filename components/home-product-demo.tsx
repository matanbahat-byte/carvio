"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { createClient } from "@/lib/supabase/client";
import { PRODUCT_EVENT_CHANNEL } from "@/lib/product-analytics";

const DURATION = 27;
const KEY = "carvio.product-demo-attribution.v1";
const TTL = 30 * 60 * 1000;
type Lang = "en" | "he";
type Layout = "mobile" | "desktop";
type Metric = "impression" | "open" | "view" | "progress_25" | "progress_50" | "progress_75" | "completion" | "abandonment" | "abandon_0" | "abandon_25" | "abandon_50" | "abandon_75" | "rewatch" | "search_click" | "radar_click" | "search" | "signup" | "playback_error";
type Visitor = "new" | "returning" | "unknown";
type Variant = { language: Lang; layout: Layout; visitor?: Visitor };
const SEEN_KEY="carvio.demo-seen.v1";
const layoutForViewport=(): Layout => matchMedia("(max-width: 767px), (orientation: portrait) and (pointer: coarse)").matches ? "mobile" : "desktop";
type Attribution = Variant & { at: number; search?: boolean; signup?: boolean };
function allowed() {
  return !new URLSearchParams(location.search).has("demo") && navigator.doNotTrack !== "1" &&
    !(navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl;
}
function metric(event: Metric, { language, layout, visitor="unknown" }: Variant) {
  if (!allowed()) return;
  // No URL, account, cookie, form content, visitor ID, or referrer is sent.
  void fetch("/api/demo-metrics/final", {
    method: "POST", credentials: "omit", referrerPolicy: "no-referrer", keepalive: true,
    headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event, language, layout, visitor }),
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
  const [started,setStarted] = useState(false);
  const launcher = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const player = useRef<HTMLVideoElement>(null);
  const watched = useRef({ started: false, complete: false, abandoned: false, progress:0, error:false, replayed:false });
  const segment=useRef<Visitor>("unknown"), shown=useRef(false), playedHere=useRef(false);
  const fraction=(v:HTMLVideoElement)=>{
    let sec=0;for(let i=0;i<v.played.length;i++) sec+=v.played.end(i)-v.played.start(i);
    return v.duration>0 ? sec/v.duration : 0;
  };
  useEffect(()=>{
    if(!allowed())return;
    try {segment.current=localStorage.getItem(SEEN_KEY)==="1"?"returning":"new";} catch { /* Storage optional. */ }
    if(!launcher.current||shown.current||typeof IntersectionObserver==="undefined")return;
    const o=new IntersectionObserver(entries=>{
      if(shown.current||!entries.some(e=>e.isIntersecting&&e.intersectionRatio>=.5))return;
      shown.current=true;o.disconnect();metric("impression",{language,layout:layoutForViewport(),visitor:segment.current});
    },{threshold:.5});o.observe(launcher.current);return ()=>o.disconnect();
  },[language]);
  const titleId = useId(), descriptionId = useId();
  useEffect(() => {
    const node = dialog.current;
    if (!layout || !node) return;
    node.showModal();
    const variant = { language, layout, visitor:segment.current };
    const abandon = () => {
      const state = watched.current;
      if (state.started && !state.complete && !state.abandoned) { state.abandoned = true; metric("abandonment",variant); metric((["abandon_0","abandon_25","abandon_50","abandon_75"] as const)[state.progress],variant); }
    };
    const pagehide = (e: PageTransitionEvent) => {
      if (e.persisted) player.current?.pause();
      else abandon();
    };
    window.addEventListener("pagehide",pagehide);
    return () => { window.removeEventListener("pagehide",pagehide); abandon(); };
  },[language,layout]);
  const open = () => {
    watched.current = { started:false, complete:false, abandoned:false, progress:0, error:false, replayed:false };
    setEnded(false); setError(false); setStarted(false);
    const selected=layoutForViewport();setLayout(selected);metric("open",{language,layout:selected,visitor:segment.current});
  };
  const close = () => {
    player.current?.pause(); dialog.current?.close(); setLayout(null);
    launcher.current?.focus({ preventScroll:true });
  };
  const next = (to: "search" | "alerts") => {
    if(layout)metric(to==="search"?"search_click":"radar_click",{language,layout,visitor:segment.current});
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
  const playbackError=()=>{
    setError(true);
    if(layout&&!watched.current.error){watched.current.error=true;metric("playback_error",{language,layout,visitor:segment.current});}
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
        <div><p className="text-xs font-black tracking-widest text-teal-800" dir="ltr">CARVIO</p><h2 id={titleId} className="text-lg font-extrabold sm:text-xl">{t("איך CARVIO עובד?","See CARVIO in action")}</h2><p id={descriptionId} className="sr-only">{t(`סיור של ${DURATION} שניות עם כיתוב על המסך. מוזיקה וצלילים, ללא קריינות.`,`A ${DURATION}-second product tour with on-screen captions. Music and sound effects, no narration.`)}</p></div>
        <button type="button" autoFocus onClick={close} aria-label={t("סגירת הסרטון","Close video")} className="grid min-h-11 min-w-11 place-items-center rounded-full border border-teal-100 text-2xl hover:bg-teal-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"><span aria-hidden="true">×</span></button>
      </header>
      <div className="relative">
      <video ref={player} data-product-demo-player className={`mx-auto block h-auto max-w-full rounded-lg bg-[#102e28] ${layout === "mobile" ? "aspect-[9/16] w-[min(100%,37.125dvh)]" : "aspect-video w-[min(100%,117.333dvh)]"}`}
        controls playsInline muted preload="none" dir="ltr" aria-label={t("סרטון הדגמה של CARVIO","CARVIO demonstration video")}
        width={layout === "mobile" ? 1080 : 1920} height={layout === "mobile" ? 1920 : 1080}
        poster={`/carvio-demo-v2-${language}-${layout}.webp`} src={`/carvio-demo-v2-${language}-${layout}.mp4`}
        onError={playbackError} onPlaying={()=>{
          setStarted(true);
          const st=watched.current, variant={language,layout,visitor:segment.current};
          if(st.started){if(st.complete&&!st.replayed){st.replayed=true;metric("rewatch",variant);setEnded(false);}return;}
          if(playedHere.current||segment.current==="returning")metric("rewatch",variant);
          playedHere.current=true;st.started=true;
          if(allowed()){
            remember({...variant,at:Date.now()});
            try{localStorage.setItem(SEEN_KEY,"1");}catch{ /* Storage optional. */ }
          }
          metric("view",variant);
        }} onTimeUpdate={e=>{
          const st=watched.current;if(!st.started||st.complete)return;
          const progress=Math.min(3,Math.floor(fraction(e.currentTarget)*4));
          const thresholds=["progress_25","progress_50","progress_75"] as const;
          while(st.progress<progress)metric(thresholds[st.progress++],{language,layout,visitor:segment.current});
        }} onEnded={e=>{
          setEnded(true);
          if(watched.current.started&&!watched.current.complete&&fraction(e.currentTarget)>=.98){
            watched.current.complete=true;metric("completion",{language,layout,visitor:segment.current});
          }
        }}>
        <track kind="captions" srcLang={language} label={t("עברית","English")} src={`/carvio-demo-v2-${language}.vtt`} />
      </video>
      {!started && !error && <button type="button" onClick={()=>{
        const v=player.current;
        if (v) void v.play().then(()=>v.focus({preventScroll:true})).catch(playbackError);
      }} className="absolute start-1/2 top-1/2 z-10 grid min-h-12 min-w-12 -translate-y-1/2 place-items-center rounded-full border-2 border-white bg-teal-900/95 p-3 text-xl text-white shadow-lg hover:bg-teal-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-900 ltr:-translate-x-1/2 rtl:translate-x-1/2" aria-label={t("הפעלת הסרטון","Play video")}><span aria-hidden="true">▶</span></button>}
      </div>
      {error && <p role="status" className="my-2 text-sm">{t("לא הצלחנו לטעון את הסרטון. אפשר להמשיך לחיפוש או להתראות.","The video didn't load. You can still search jobs or set up alerts.")}</p>}
      {(ended || error) && <div className="mt-3 flex flex-wrap gap-2" aria-label={t("מה עכשיו?","What’s next?")}>
        <button type="button" onClick={()=>next("search")} className="min-h-11 rounded-lg bg-teal-800 px-4 text-sm font-bold text-white hover:bg-teal-950">{t("חיפוש משרות בחינם","Search jobs for free")}</button>
        <button type="button" onClick={()=>next("alerts")} className="min-h-11 rounded-lg border border-teal-700 px-4 text-sm font-bold text-teal-900 hover:bg-teal-50">{t("קבלת משרות למייל","Get jobs by email")}</button>
      </div>}
      <details className="mt-2 text-xs text-teal-950"><summary className="inline-flex min-h-11 cursor-pointer items-center underline underline-offset-2">{t("תיאור הסרטון בטקסט","Video transcript")}</summary>
        <ol className="space-y-1 pb-2 leading-relaxed">
          <li>{t("מחפשים עבודה? בואו נעשה את זה פשוט יותר.","Looking for a job? Let's make it simpler.")}</li>
          <li>{t("מחפשים Product Manager בישראל ובוחרים משרת דוגמה בחברה הבדויה Northstar Labs.","Search for Product Manager in Israel and choose a demo job at the fictional Northstar Labs.")}</li>
          <li>{t("בדיקת קורות חיים לדוגמה מוצאת שלוש התאמות ופער אחד: דוחות SQL. הטיפ: להעלות למעלה את הניסיון הרלוונטי שכבר מופיע בקורות החיים.","A sample CV shows three matches and one gap: SQL dashboards. The tip is to move existing relevant evidence higher in the CV.")}</li>
          <li>{t("שומרים את אותה משרה במכשיר ומשנים את השלב במעקב משוקלים לראיון. זהו תרחיש הדגמה, לא הבטחה לראיון.","Save that job on the device and change its stage from Considering to Interview. This is a demo scenario, not a promise of an interview.")}</li>
          <li>{t("מתרגלים שאלה על דרישה במשרת הדוגמה: איזו דוגמה אמיתית מראה ניסיון במחקר לקוחות?","Practice a question based on the sample job: which real example demonstrates customer discovery?")}</li>
          <li>{t("בוחרים תפקיד, ישראל ותדירות יומית בהתראות. מיילים נשלחים רק לחשבונות בפיילוט שאישרו קבלה.","Choose the same role, Israel and a daily alert frequency. Email is only for enabled pilot accounts that opt in.")}</li>
          <li>{t("המטפס מגיע לפסגה. כל מה שצריך לחיפוש עבודה. במקום אחד. בחינם. מתחילים בחינם.","The climber reaches the summit. Everything you need for your job search. One place. Free. Start for free.")}</li>
        </ol>
      </details>
    </dialog>,document.body)}
  </>;
}
