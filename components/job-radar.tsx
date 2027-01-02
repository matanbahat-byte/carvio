"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {readRadarWorkspace,radarJobAvailable,type RadarRecentJob} from "@/lib/job-radar-workspace";
import type { SearchProfile } from "@/lib/job-search";
import { ALERT_PENDING_KEY, ALERT_REVIEW_KEY, readAlertReview, ONE_CLICK_ALERT_FREQUENCY, alertFrequencyLabel, consentVersionForFrequency, parsePendingAlert } from "@/lib/job-alerts";
import { emitProductEvent } from "@/lib/product-analytics";
import { WelcomeAccountAccess } from "@/components/cloud-account";
import { JobRadarFirstReport } from "@/components/job-radar-first-report";
import { radarNextRun, radarNextRunLabel } from "@/lib/job-radar-next";
import { radarOfferCopy } from "@/lib/radar-offer-copy";
import { readAlertOffer, shouldOfferAlert, alertOfferDeclinedValue, ALERT_OFFER_KEY } from "@/lib/alert-offer-guard";
import { Bell } from "lucide-react";

const SEEN = "carvio.job-radar.offered.v1";
type Preferences = { role: string; country: string; city: string; workModel: string; seniority: string; employmentType: string };
export type SavedJobCriteria = { role: string; country: string; city: string; workModel: string };

export function RadarGuestSignIn({ language, returnSearch }: { language: "he" | "en"; returnSearch: string }) {
  return <WelcomeAccountAccess language={language} authFlow="alert-review" onContinueLocal={() => window.location.assign(returnSearch)} />;
}
const preferences = (p: SearchProfile): Preferences => ({ role: p.role, country: p.country, city: p.location, workModel: p.workModel, seniority: p.seniority, employmentType: p.employmentType });

export function JobRadar({ language, profile, successfulSearch = false, openSettings = false, contextOffer = false, authReview = false, savedJob, onSelectJob, matchCounts }: { savedJob?: SavedJobCriteria|null; language: "he" | "en"; profile: SearchProfile; successfulSearch?: boolean; openSettings?: boolean; contextOffer?: boolean; authReview?: boolean; onSelectJob?:(job:RadarRecentJob)=>void; matchCounts?:{direct:number;related:number;covered:boolean} }) {
  const he = language === "he";
  const t = (a: string, b: string) => he ? a : b;
  const latest = useRef({ profile, savedJob });
  // eslint-disable-next-line react-hooks/refs -- intentional latest-value ref and one-time offer
  latest.current = { profile, savedJob };
  const touched = useRef(false);
  // Alert criteria come from the saved search first, then the latest saved job. Only with neither do we ask.
  const criteriaSource: "search" | "job" | "none" = profile.role.trim() ? "search" : savedJob?.role.trim() ? "job" : "none";
  const baseDraft = (): Preferences => { const { profile: p, savedJob: j } = latest.current; return p.role.trim() ? preferences(p) : j?.role.trim() ? { ...preferences(p), role: j.role, country: j.country || p.country, city: j.city, workModel: j.workModel } : preferences(p); };
  const [ready, setReady] = useState(false);
  const [offer, setOffer] = useState(false);
  const [reviewSearch, setReviewSearch] = useState<string | null>(null);
  const [contextChoice, setContextChoice] = useState<"open" | "closed" | null>(null);
  const [editing, setEditing] = useState(false);
  const [runtimeEnabled,setRuntimeEnabled]=useState(false);
  const [recent,setRecent]=useState<RadarRecentJob[]>([]);
  const [historyError,setHistoryError]=useState(false);
  const [hasPreferences,setHasPreferences]=useState(false);
  const [active, setActive] = useState(false);
  const [draft, setDraft] = useState<Preferences>(preferences(profile));
  const [frequency, setFrequency] = useState(7);
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const saved=useRef<{draft:Preferences;frequency:number}|null>(null);
  const userId = useRef<string | null>(null);
  const [hasUser, setHasUser] = useState(false);
  const generation = useRef(0);
  const offered = useRef(false);
  const contextCard = useRef<HTMLElement>(null);

  useEffect(() => {
    const client = createClient();
    let alive = true;
    async function load() {
      const version = ++generation.current;
      setReady(false); setReviewSearch(null); setRecent([]);setHistoryError(false);setRuntimeEnabled(false);setHasPreferences(false);setBusy(false);setDraft(baseDraft());touched.current=false;setFrequency(7);setAgreed(false);setActive(false); setEditing(false); setOffer(false); setMessage("");
      userId.current = null;setHasUser(false);saved.current=null;
      let activeAtLoad = false;
      try {
        const result = client ? await client.auth.getUser() : null;
        const user = result?.data.user;
        if (!alive || version !== generation.current) return;
        if (user?.email_confirmed_at && !user.is_anonymous) {
          userId.current = user.id;setHasUser(true);
          const { data, error } = await client!.from("job_radar_preferences").select("enabled,preferences,frequency_per_week").eq("user_id", user.id).maybeSingle();
          if (!alive || version !== generation.current) return;
          if (error) { setMessage(t("לא ניתן לטעון התראות כרגע. נסו שוב מאוחר יותר.", "Unable to load alerts right now. Please try again later.")); return; }
          if (data) { activeAtLoad = data.enabled === true; saved.current={draft:data.preferences,frequency:data.frequency_per_week};setHasPreferences(true);setActive(data.enabled); setDraft(data.preferences); setFrequency(data.frequency_per_week); offered.current = true; }
          if (authReview && !data?.enabled) {
            try { const pending = readAlertReview(localStorage.getItem(ALERT_REVIEW_KEY));
              if (pending) { setDraft(pending.criteria); setFrequency(pending.frequency);
                const original = pending.search || { role: pending.criteria.role, country: pending.criteria.country, city: pending.criteria.city };
                setReviewSearch(`/find?${new URLSearchParams({ lang: language, q: original.role, country: original.country, city: original.city })}`);
              }
            } catch { /* An unavailable draft must not block a signed-in account from using the editor. */ }
          }
          // Results offer needs only own preferences; do not fetch mail history just to decide whether to show it.
          if (contextOffer) { setReady(true); return; }
          const history=await client!.rpc("get_job_radar_workspace").abortSignal(AbortSignal.timeout(5000));
          if(!alive||version!==generation.current)return;
          if(history.error)setHistoryError(true);else {const summary=readRadarWorkspace(history.data);setRecent(summary.jobs);setRuntimeEnabled(summary.runtimeEnabled);}
        }
        let pendingOpen=false;
        if(user?.email_confirmed_at&&!user.is_anonymous){try{const pending=parsePendingAlert(localStorage.getItem(ALERT_PENDING_KEY));if(pending&&!saved.current){if(!latest.current.profile.role.trim()&&!latest.current.savedJob?.role.trim())setDraft(d=>({...d,role:pending.role,country:pending.country,city:pending.city}));setFrequency(pending.frequency);pendingOpen=true;}}catch{ /* Prefill is optional. */ }}
        setReady(true); setEditing((openSettings && !(authReview && saved.current && activeAtLoad)) || pendingOpen);
      } catch { if (alive) setMessage(t("לא ניתן לטעון התראות כרגע.", "Unable to load alerts right now.")); }
    }
    void load();
    let refresh = 0;
    const subscription = client?.auth.onAuthStateChange((event) => {
      if (event === "INITIAL_SESSION" || event === "TOKEN_REFRESHED") return;
      window.clearTimeout(refresh);
      refresh = window.setTimeout(() => { void load(); }, 0);
    }).data.subscription;
    return () => { alive = false; generation.current++; window.clearTimeout(refresh); subscription?.unsubscribe(); };
  // Language changes must not reset an open editor.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (ready && !saved.current && !touched.current && criteriaSource !== "none") setDraft(baseDraft());
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, profile.role, profile.country, profile.location, savedJob?.role]);

  useEffect(() => {
    if (contextOffer || !ready || !successfulSearch || offered.current) return;
    offered.current = true;
    try { if (localStorage.getItem(SEEN)) return; localStorage.setItem(SEEN, "1"); } catch { /* Session suppression still applies. */ }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional latest-value ref and one-time offer
    setDraft(preferences(profile)); setOffer(true);
    emitProductEvent("job_alert_offer_shown", { method: "first_search" });
  }, [contextOffer, ready, successfulSearch, profile]);

  // Offer Job Radar once per verified account (new signups and existing users who have no saved alerts). No pre-ticked consent; shown once per user and browser.
  useEffect(() => {
    if (contextOffer || !ready || !hasUser || hasPreferences || offered.current || openSettings || !userId.current) return;
    const key = `carvio.job-radar.signup-offered.v1:${userId.current}`;
    // Someone returning to confirm a choice made before sign-in already has the editor open with it prefilled.
    try { if (parsePendingAlert(localStorage.getItem(ALERT_PENDING_KEY))) return; } catch { /* Fall through to the normal offer. */ }
    offered.current = true;
    try { if (localStorage.getItem(key)) return; localStorage.setItem(key, "1"); } catch { /* Session suppression still applies. */ }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional one-time post-signup offer
    setDraft(baseDraft()); setOffer(true);
    emitProductEvent("job_alert_offer_shown", { method: "post_signup" });
  }, [contextOffer, ready, hasUser, hasPreferences, openSettings]);

  async function save(enabled: boolean, opts: { frequency?: number; method?: "one_click" | "form" } = {}) {
    const client = createClient();
    if (enabled && (contextOffer || authReview) && (!agreed || busy)) return;
    if (!client || !userId.current) { setMessage(t("כדי לשמור התראות, התחברו עם מייל מאומת בסביבת העבודה ואז בחרו שוב להפעיל אותן.", "To save alerts, sign in with a verified email in the workspace, then choose to enable them again.")); return; }
    const chosenFrequency = opts.frequency ?? frequency;
    const version = generation.current;
    setBusy(true); setMessage("");
    try {
      const { error } = await client.rpc("save_job_radar_preferences", { p_enabled: enabled, p_preferences: draft, p_frequency: chosenFrequency, p_language: language, p_consent_version: consentVersionForFrequency(chosenFrequency) });
      if (version !== generation.current) return;
      if (error) throw error;
      if(enabled){saved.current={draft:{...draft},frequency:chosenFrequency};setFrequency(chosenFrequency);try{localStorage.removeItem(ALERT_PENDING_KEY);if(authReview)localStorage.removeItem(ALERT_REVIEW_KEY);}catch{ /* Nothing to clear. */ }emitProductEvent("job_alert_consent_saved", { method: opts.method === "one_click" ? "one_click" : "form", status: "success" });}else if(saved.current){setDraft(saved.current.draft);setFrequency(saved.current.frequency);}
      setHasPreferences(true);setActive(enabled); setEditing(false); setOffer(false); setAgreed(false);
      // Confirm what the system really does now. "Alerts on" is shown only when sending is running for this account.
      let running = false;
      if (enabled) { try { const history = await client.rpc("get_job_radar_workspace").abortSignal(AbortSignal.timeout(5000)); if (!history.error) { const summary = readRadarWorkspace(history.data); setRecent(summary.jobs); setRuntimeEnabled(summary.runtimeEnabled); running = summary.runtimeEnabled; } } catch { /* Keep the cautious wording below. */ } }
      if (version !== generation.current) return;
      setMessage(enabled
        ? (running
          ? t("ההתראות הופעלו. CARVIO מחפש עבורך משרות לפי ההעדפות ששמרת. אפשר לבטל בכל רגע.", "Alerts are on. CARVIO is searching for jobs with your saved preferences. You can cancel anytime.")
          : t("ההעדפות נשמרו והאישור שלך התקבל. השליחה עדיין בפיילוט מוגבל ולא הופעלה עבור החשבון שלך, ולכן עוד לא יישלח מייל.", "Your preferences are saved and your confirmation is recorded. Sending is still a limited pilot and is not turned on for your account, so no email will be sent yet."))
        : t("ההתראות הופסקו.", "Alerts stopped."));
    } catch { if (version === generation.current) setMessage(t("השמירה נכשלה. נסו שוב; לא הוצג אישור שמירה.", "Saving failed. Please try again; your change has not been confirmed.")); }
    finally { if(version===generation.current)setBusy(false); }
  }

  function dismissOffer() {
    emitProductEvent("job_alert_offer_dismissed", { method: "maybe_later" });
    // Remember it on this device: the button used to change component state only, so the next
    // search asked the same person again.
    try { window.localStorage.setItem(ALERT_OFFER_KEY, alertOfferDeclinedValue()); setOfferSuppressed(true); } catch { /* the offer simply stays visible */ }
    setOffer(false);
  }

  async function joinFromOffer() {
    if (!hasUser) { emitProductEvent("job_alert_join_clicked", { method: "sign_in_required" }); if (draft.role.trim() && draft.country.trim()) { try { localStorage.setItem(ALERT_PENDING_KEY, JSON.stringify({ role: draft.role, country: draft.country, city: draft.city, frequency: ONE_CLICK_ALERT_FREQUENCY })); setMessage(t("שמרנו את הבחירה במכשיר הזה. התחברו עם מייל מאומת כדי לאשר, ונחזיר אתכם לאישור.", "We saved your choice on this device. Sign in with a verified email to confirm, and we will bring you back to confirm.")); } catch { /* Sign-in still works; the form is just not prefilled. */ } } setEditing(true); return; }
    emitProductEvent("job_alert_join_clicked", { method: "one_click" });
    if (!draft.role.trim() || !draft.country.trim()) { setEditing(true); return; }
    await save(true, { frequency: ONE_CLICK_ALERT_FREQUENCY, method: "one_click" });
  }

  // The offer quotes the real counts of the search that produced it, and never claims a result the
  // index does not have: an uncovered country gets neutral wording instead of "we found nothing".
  const offerCopy = radarOfferCopy({ language, role: profile.role, city: profile.location, country: profile.country, direct: matchCounts?.direct ?? 0, related: matchCounts?.related ?? 0, covered: matchCounts?.covered ?? true });
  const openRadarOffer = () => {
    if (hasUser) emitProductEvent("job_alert_join_clicked", { method: "edit_preferences" });
    else emitProductEvent("radar_offer_clicked", { method: offerCopy.state, count: offerCopy.direct });
    setContextChoice("open"); setDraft(preferences(profile)); setEditing(true); setAgreed(false);
  };
  // A person who already said "no thanks" is left alone for a while; the manage-alerts control
  // stays available for anyone who changes their mind.
  const [offerSuppressed, setOfferSuppressed] = useState(false);
  useEffect(() => {
    if (!contextOffer) return;
    try { setOfferSuppressed(!shouldOfferAlert(readAlertOffer(window.localStorage))); } catch { /* offer stays visible */ }
  }, [contextOffer]);
  const contextVisible = contextOffer && ready && !active && !offerSuppressed && contextChoice !== "closed";
  useEffect(() => {
    if (!contextVisible || offered.current || !contextCard.current || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting && document.visibilityState === "visible") {
        offered.current = true;
        // A signed-in account keeps the existing names; a guest is counted under the guest offer.
        if (hasUser) emitProductEvent("job_alert_offer_shown", { method: "first_search" });
        else emitProductEvent("radar_offer_impression", { method: offerCopy.state, count: offerCopy.direct });
        observer.disconnect();
      }
    }, { threshold: 0.5 });
    observer.observe(contextCard.current);
    return () => observer.disconnect();
  }, [contextVisible, hasUser, offerCopy.state, offerCopy.direct]);
  if (contextOffer && !contextVisible && !(contextChoice === "open" && message)) return null;
  if (contextOffer && contextChoice !== "open") return <section ref={contextCard} data-post-search-alert data-radar-offer={offerCopy.state} data-radar-offer-count={offerCopy.direct} className="mx-auto my-4 grid max-w-5xl gap-2 rounded-2xl border border-teal-300 bg-[#f0fdfa] p-4 text-[#134e4a] sm:p-5" aria-label={t("התראות אחרי חיפוש", "Alerts after search")}>
    <h2 className="flex items-start gap-2 break-words text-lg font-extrabold"><Bell aria-hidden="true" className="mt-1 h-5 w-5 shrink-0 text-[#0f766e]" /><span>{offerCopy.headline}</span></h2>
    <p>{offerCopy.ask}</p>
    {criteriaSource !== "none" && <p data-radar-offer-criteria className="w-fit max-w-full break-words rounded-lg bg-white/80 px-3 py-2 text-sm font-bold"><bdi>{draft.role || profile.role}</bdi>{draft.city || profile.location ? <> · <bdi>{draft.city || profile.location}</bdi></> : null}{(draft.country || profile.country) ? <> · <bdi>{he && (draft.country || profile.country).trim().toLowerCase() === "israel" ? "ישראל" : draft.country || profile.country}</bdi></> : null}</p>}
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className="min-h-11 rounded-xl bg-[#0f766e] px-4 font-bold text-white" onClick={openRadarOffer}>{offerCopy.cta}</button>
      <button type="button" className="min-h-11 px-3 font-semibold underline" onClick={() => { dismissOffer(); setContextChoice("closed"); }}>{t("לא תודה", "No thanks")}</button>
    </div>
    <p className="text-xs leading-5 text-[#526b63]">{offerCopy.support}</p>
    <p data-alert-not-required className="text-xs leading-5 text-[#526b63]">{t("גם ההתראה בחינם, כמו כל האתר. והיא רק המייל - החיפוש, השמירות והמעקב פתוחים מכל מכשיר, גם בלעדיה.", "The alert is free, like the whole site. It's only the email: search, saved jobs and tracking stay open on any device, without it.")}</p>
    <a data-alert-open-workspace href={`/?${new URLSearchParams({ workspace: "1", lang: language })}`} className="w-fit min-h-11 rounded-xl border border-[#0f766e] px-4 py-2 text-sm font-bold text-[#0f766e] inline-flex items-center">{t("לשמירת משרות ומעקב הגשות", "Save jobs and track applications")}</a>
  </section>;
  if (contextOffer && active && message) return <p role="status" data-post-search-alert-saved className="mx-auto my-4 max-w-5xl rounded-xl border border-teal-200 bg-teal-50 p-4 text-[#134e4a]">{message}</p>;
  const firstReport = ready && hasUser && hasPreferences && active && !editing && !historyError && recent.length === 0;
  const button = "min-h-11 rounded-xl border border-teal-700 px-4 py-2 font-bold disabled:opacity-50";
  return <section aria-label="Job Radar" dir={he ? "rtl" : "ltr"} className="mx-auto my-4 w-full max-w-5xl rounded-2xl border-2 border-teal-600 bg-gradient-to-br from-[#ccfbf1] via-[#f0fdfa] to-[#e0f2fe] p-5 text-base text-[#134e4a] shadow-lg shadow-teal-700/20 sm:p-6" data-job-alerts-card="prominent">
    <div className="flex flex-wrap items-center gap-3"><h2 className="text-2xl font-extrabold">{t("המשרות ש־CARVIO מחפש בשבילך", "Your CARVIO job alerts")}</h2><span className="rounded-full bg-teal-700 px-3 py-1 text-sm font-bold text-white">{t("חדש","New")}</span></div>
    {!firstReport&&<p role="status" className="my-3">{!ready?(message?t("מצב ההתראות אינו זמין כרגע. רעננו כדי לנסות שוב.","Alert status is unavailable. Refresh to try again."):t("טוען את מצב ההתראות…","Loading alert status…")):!hasUser?t("התחברו כדי לנהל את ההתראות האישיות שלכם.","Sign in to manage your personal alerts."):active?(runtimeEnabled?t("CARVIO מחפש עבורך משרות לפי ההעדפות ששמרת.","CARVIO is searching for jobs using your saved preferences."):t("ההעדפות שמורות. שליחת המיילים עדיין בפיילוט מוגבל ולא הופעלה עבור החשבון שלך, ולכן עוד לא יישלח מייל.","Your preferences are saved. Email sending is still a limited pilot and is not turned on for your account, so no email will be sent yet.")):hasPreferences?t("ההתראות כבויות. ההעדפות נשמרו ואפשר להפעיל מחדש.","Alerts are off. Your preferences are retained so you can resume anytime."):t("עדיין לא הפעלת התראות משרות.","You have not enabled job alerts yet.")}</p>}
    {firstReport&&(()=>{const now=new Date();const next=radarNextRun(now,frequency);return <JobRadarFirstReport he={he} role={draft.role} place={draft.city||draft.country} frequencyLabel={alertFrequencyLabel(frequency,he)} runtimeEnabled={runtimeEnabled} sentCount={recent.length} nextRunLabel={next?radarNextRunLabel(next,now,he):null} searchHref={`/find?${new URLSearchParams({lang:language,q:draft.role,country:draft.country,city:draft.city})}`} busy={busy} onManage={()=>setEditing(true)} onPause={()=>void save(false)}/>;})()}
    {ready&&hasPreferences&&!editing&&!firstReport&&<p className="mb-3 break-words"><bdi>{draft.role}</bdi> · <bdi>{draft.city||draft.country}</bdi> · {alertFrequencyLabel(frequency,he)}</p>}
    {offer && !editing ? <><h2 className="text-xl font-bold">{t("רוצים לקבל משרות חדשות שמתאימות לחיפוש הזה?", "Want new jobs that match this search?")}</h2><p className="my-3">{t("אפשר לשמור העדפות להתראות לפי החיפוש הזה. שליחה תלויה בזמינות לחשבון ואפשר להפסיק בכל רגע.", "Save job alert preferences for this search. Sending depends on availability for your account, and you can stop anytime.")}</p><p data-alert-pilot-note className="my-3 text-sm">{t("שליחת המיילים עדיין בפיילוט מוגבל. נשמור את ההעדפות עכשיו, ומייל יישלח רק כשהשליחה תופעל עבור החשבון שלך.", "Email sending is still a limited pilot. We save your choice now, and an email goes out only once sending is turned on for your account.")}</p>{criteriaSource !== "none" && <p data-alert-offer-prefs className="my-3 inline-block rounded-lg bg-white/70 px-3 py-2 font-bold"><bdi>{draft.role}</bdi> · <bdi>{draft.city || draft.country}</bdi> · {alertFrequencyLabel(ONE_CLICK_ALERT_FREQUENCY, he)}</p>}{hasUser && <p className="my-3 text-sm">{t("בלחיצה על הכפתור אני מאשר/ת לקבל מ־CARVIO מיילים עם משרות למייל החשבון שלי, לפי החיפוש והתדירות שמוצגים כאן. אפשר להפסיק בכל עת.", "Clicking the button means I agree to receive job emails from CARVIO at my account email, based on the search and frequency shown here. I can stop at any time.")}</p>}<div className="flex flex-wrap items-center gap-3"><button className={`${button} bg-teal-700 text-white`} disabled={busy} onClick={() => void joinFromOffer()}>{t("כן, אשמח לקבל משרות מתאימות", "Yes, I'd like matching jobs")}</button><button className={button} disabled={busy} onClick={dismissOffer}>{t("אולי מאוחר יותר", "Maybe later")}</button><button className="min-h-11 rounded-xl px-2 py-2 font-bold text-teal-800 underline disabled:opacity-50" disabled={busy} onClick={() => { emitProductEvent("job_alert_join_clicked", { method: "edit_preferences" }); setEditing(true); }}>{t("עריכת ההעדפות", "Edit preferences")}</button></div></> : !editing && !firstReport && <button className={`${button} ${active?"":"bg-teal-700 text-white shadow-md hover:bg-teal-800 w-full sm:w-auto text-lg"}`} disabled={!ready} onClick={() => { if (!hasPreferences && !touched.current) setDraft(baseDraft()); setEditing(true); }}>{active?t("ניהול התראות", "Manage alerts"):t("Job Radar · ניהול התראות משרות", "Job Radar · Manage job alerts")}</button>}
    {!editing&&active&&!firstReport&&<button className={`${button} mt-3 sm:ms-3`} disabled={busy} onClick={()=>void save(false)}>{t("השהיה / הפסקת התראות","Pause / stop alerts")}</button>}
    {editing && <form className="grid min-w-0 gap-4" onChange={() => { touched.current = true; }} onSubmit={event => { event.preventDefault(); void save(true); }}>
      <h2 className="text-xl font-bold">{t("משרות שמתאימות לך", "Jobs that fit you")}</h2>
      <p role="note" data-alert-source={authReview && reviewSearch ? "search-return" : hasPreferences ? "saved-alert" : criteriaSource} className="rounded-lg bg-teal-50 px-3 py-2 text-sm font-bold text-teal-900">{authReview && reviewSearch ? t("מילאנו את ההעדפות שבחרתם לפני הכניסה. רק אישור ושמירה יפעילו אותן.", "These are the preferences you chose before signing in. Nothing turns on until you confirm and save.") : hasPreferences ? t("אלה ההתראות ששמרתם. אפשר לעדכן אותן.", "These are the alerts you saved. You can update them.") : criteriaSource === "search" ? t("המיילים יתבססו על החיפוש השמור שלכם. אפשר לעדכן אותו כאן.", "Emails will use your saved search. You can adjust it here.") : criteriaSource === "job" ? t("המיילים יתבססו על המשרה ששמרתם. אפשר לעדכן כאן.", "Emails will use the job you saved. You can adjust it here.") : t("עדיין אין חיפוש או משרה שמורים. הזינו תפקיד ותנאים (מדינה, עיר ועוד) כדי שנדע מה לחפש.", "You have no saved search or job yet. Enter the role and conditions (country, city and more) so we know what to look for.")}</p>
      <p>{t("אפשר לעדכן את החיפוש ואת התדירות בכל עת. השהיה או הפסקה שומרות את ההעדפות, וחוסמות התראות עד להפעלה מחדש.", "Update your search and frequency anytime. Pausing or stopping retains your preferences and blocks alerts until you enable them again.")}</p>
      {/* Two answers and a frequency. Everything else stays available but out of the way. */}
      <div className="grid min-w-0 gap-3 sm:grid-cols-2">{([["role", t("תפקיד", "Role")], ["country", t("מדינה", "Country")]] as [keyof Preferences, string][]).map(([key, label]) => <label key={key} className="grid min-w-0 gap-1">{label}<input className="min-h-11 w-full min-w-0 rounded-lg border border-teal-700 bg-white px-3 text-[#134e4a]" required={key === "role" || key === "country"} maxLength={120} value={draft[key]} onChange={e => setDraft({ ...draft, [key]: e.target.value })}/></label>)}</div>
      <details data-radar-optional className="rounded-lg border border-teal-200 bg-white/70 p-3">
        <summary className="min-h-11 cursor-pointer py-2 text-sm font-bold text-[#0f665b]">{t("עיר, דרגה וסוג משרה (לא חובה)", "City, seniority and job type (optional)")}</summary>
        <div className="mt-2 grid min-w-0 gap-3 sm:grid-cols-2">{([["city", t("עיר", "City")], ["workModel", t("מודל עבודה", "Work model")], ["seniority", t("דרגה", "Seniority")], ["employmentType", t("סוג משרה", "Employment type")]] as [keyof Preferences, string][]).map(([key, label]) => <label key={key} className="grid min-w-0 gap-1">{label}<input className="min-h-11 w-full min-w-0 rounded-lg border border-teal-700 bg-white px-3 text-[#134e4a]" maxLength={120} value={draft[key]} onChange={e => setDraft({ ...draft, [key]: e.target.value })}/></label>)}</div>
      </details>
      <label className="grid gap-1">{t("כמה פעמים בשבוע?", "How often?")}<select className="min-h-11 rounded-lg border border-teal-700 bg-white p-2 text-[#134e4a]" value={frequency} onChange={e => setFrequency(Number(e.target.value))}>{(frequency===2||frequency===3)&&<option value={frequency}>{alertFrequencyLabel(frequency,he)}</option>}<option value={7}>{alertFrequencyLabel(7,he)}</option><option value={1}>{alertFrequencyLabel(1,he)}</option></select></label>
      <label className="flex items-start gap-3"><input type="checkbox" required className="mt-1 h-5 w-5 shrink-0" checked={agreed} onChange={e=>setAgreed(e.target.checked)}/><span>{t("אני מאשר/ת לקבל מ־CARVIO מיילים עם משרות למייל החשבון שלי, לפי החיפוש והתדירות שבחרתי. אפשר להפסיק בכל עת.", "I agree to receive job emails from CARVIO at my account email, based on my search and the frequency I chose. I can stop at any time.")}</span></label>
      {!hasUser && !contextOffer && <a className="inline-flex min-h-11 items-center font-bold underline" href={`/radar/preferences?${new URLSearchParams({action:"signin",lang:language,q:draft.role.slice(0,80),country:draft.country.slice(0,80),city:draft.city.slice(0,80)})}`}>{t("כניסה לאישור התראות", "Sign in to confirm alerts")}</a>}
      <div className="flex flex-wrap gap-3"><button disabled={busy || (contextOffer && (!hasUser || !agreed))} className={`${button} bg-teal-700 text-white`} type="submit">{t("הפעלה ושמירה", "Enable and save")}</button>{active && <button disabled={busy} className={button} type="button" onClick={() => void save(false)}>{t("השהיה / הפסקת התראות", "Pause / stop alerts")}</button>}<button disabled={busy} className={button} type="button" onClick={() => { if(saved.current){setDraft(saved.current.draft);setFrequency(saved.current.frequency);}setEditing(false); setOffer(false); if(contextOffer)setContextChoice("closed"); }}>{t("סגירה", "Close")}</button></div>
    </form>}
      {editing && !hasUser && contextOffer && <WelcomeAccountAccess language={language} authFlow="alert-review" onBeforeSignIn={() => {
        try {
          localStorage.setItem(ALERT_REVIEW_KEY, JSON.stringify({ criteria: draft, search: { role: profile.role, country: profile.country, city: profile.location }, frequency, expiresAt: Date.now() + 45 * 60_000 }));
          return true;
        } catch { return false; }
      }} onContinueLocal={() => { setEditing(false); setContextChoice("closed"); }} />}
    {ready&&hasUser&&hasPreferences&&!firstReport&&<div className="mt-5 border-t border-teal-200 pt-4"><h3 className="text-lg font-bold">{t("המשרות האחרונות שנשלחו אליך","Recently sent to you")}</h3>
      {historyError?<p role="status">{t("לא ניתן לטעון את המשרות כרגע. רעננו כדי לנסות שוב.","Unable to load recent jobs. Refresh to try again.")}</p>:recent.length===0?<p className="mt-2">{t("עדיין לא נשלחו אליך משרות. כשיישלחו, הן יופיעו כאן.","No jobs have been sent to you yet. They will appear here after sending.")}</p>:<ul className="mt-3 grid min-w-0 gap-3 sm:grid-cols-2">{recent.map(job=><li className="min-w-0 rounded-xl border border-teal-200 bg-white p-4" key={job.id}><h4 className="break-words font-bold"><bdi>{job.title}</bdi></h4><p className="break-words"><bdi>{job.company}</bdi> · <bdi>{job.location}</bdi></p><p className="my-2 text-sm">{t("נשלחה ב־","Sent on ")}{new Intl.DateTimeFormat(he?'he-IL':'en-GB',{timeZone:'Asia/Jerusalem',dateStyle:'medium'}).format(new Date(job.sent_at))}</p>
       {radarJobAvailable(job)?<div className="flex flex-wrap gap-3"><a className="underline" href={`/radar/jobs/${job.id}?lang=${language}`}>{t("פרטי המשרה","Job details")}</a>{onSelectJob?<button className={`${button} w-full`} type="button" onClick={()=>onSelectJob(job)}>{t("שמירה או ניהול מועמדות","Save or manage application")}</button>:<a className="underline" href={`/?workspace=1&findLang=${language}`}>{t("לסביבת העבודה לשמירה ולניהול","Open workspace to save and manage")}</a>}</div>:<div><p>{t("המשרה כבר אינה זמינה לשמירה חדשה. מועמדות ששמרת נשארת במעקב.","This job is no longer available to save. Previously saved applications remain in your tracker.")}</p>{onSelectJob&&<button type="button" className={`${button} mt-3 w-full`} onClick={()=>onSelectJob(job)}>{t("ניהול מועמדות קיימת","Manage existing application")}</button>}</div>}</li>)}</ul>}
    </div>}
    {authReview && reviewSearch && <a className="mt-3 inline-flex min-h-11 items-center underline" href={reviewSearch}>{t("חזרה לתוצאות החיפוש", "Return to search results")}</a>}
    {message && <p role="status" className="mt-3 break-words">{message}</p>}
  </section>;
}
