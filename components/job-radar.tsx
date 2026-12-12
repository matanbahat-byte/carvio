"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {readRadarWorkspace,radarJobAvailable,type RadarRecentJob} from "@/lib/job-radar-workspace";
import type { SearchProfile } from "@/lib/job-search";
import { ALERT_PENDING_KEY, ONE_CLICK_ALERT_FREQUENCY, alertFrequencyLabel, consentVersionForFrequency, optInAccountKind, parsePendingAlert, type PendingAlert } from "@/lib/job-alerts";
import { emitProductEvent } from "@/lib/product-analytics";
import { JobRadarFirstReport } from "@/components/job-radar-first-report";
import { radarNextRun, radarNextRunLabel } from "@/lib/job-radar-next";

const SEEN = "carvio.job-radar.offered.v1";
type Preferences = { role: string; country: string; city: string; workModel: string; seniority: string; employmentType: string };
export type SavedJobCriteria = { role: string; country: string; city: string; workModel: string };
const preferences = (p: SearchProfile): Preferences => ({ role: p.role, country: p.country, city: p.location, workModel: p.workModel, seniority: p.seniority, employmentType: p.employmentType });

export function JobRadar({ language, profile, successfulSearch = false, openSettings = false, savedJob, onSelectJob }: { savedJob?: SavedJobCriteria|null; language: "he" | "en"; profile: SearchProfile; successfulSearch?: boolean; openSettings?: boolean; onSelectJob?:(job:RadarRecentJob)=>void }) {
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
  const resultsOptIn = useRef<{ pending: PendingAlert; kind: 'signed_in' | 'new_account' | 'existing_account' } | null>(null);
  const [optInSearch, setOptInSearch] = useState<PendingAlert | null>(null);

  useEffect(() => {
    const client = createClient();
    let alive = true;
    async function load() {
      const version = ++generation.current;
      setReady(false); setRecent([]);setHistoryError(false);setRuntimeEnabled(false);setHasPreferences(false);setBusy(false);setDraft(baseDraft());touched.current=false;setFrequency(7);setAgreed(false);setActive(false); setEditing(false); setOffer(false); setMessage("");
      userId.current = null;setHasUser(false);saved.current=null;resultsOptIn.current=null;setOptInSearch(null);
      try {
        const result = client ? await client.auth.getUser() : null;
        const user = result?.data.user;
        if (!alive || version !== generation.current) return;
        if (user?.email_confirmed_at && !user.is_anonymous) {
          userId.current = user.id;setHasUser(true);
          const { data, error } = await client!.from("job_radar_preferences").select("enabled,preferences,frequency_per_week").eq("user_id", user.id).maybeSingle();
          if (!alive || version !== generation.current) return;
          if (error) { setMessage(t("לא ניתן לטעון התראות כרגע. נסו שוב מאוחר יותר.", "Unable to load alerts right now. Please try again later.")); return; }
          if (data) { saved.current={draft:data.preferences,frequency:data.frequency_per_week};setHasPreferences(true);setActive(data.enabled); setDraft(data.preferences); setFrequency(data.frequency_per_week); offered.current = true; }
          const history=await client!.rpc("get_job_radar_workspace").abortSignal(AbortSignal.timeout(5000));
          if(!alive||version!==generation.current)return;
          if(history.error)setHistoryError(true);else {const summary=readRadarWorkspace(history.data);setRecent(summary.jobs);setRuntimeEnabled(summary.runtimeEnabled);}
        }
        let pendingOpen=false;
        if(user?.email_confirmed_at&&!user.is_anonymous){try{const fromResults=parsePendingAlert(localStorage.getItem(ALERT_PENDING_KEY));if(fromResults?.origin==="search_results"){const kind=optInAccountKind(fromResults,user.created_at);resultsOptIn.current={pending:fromResults,kind};setOptInSearch(fromResults);if(saved.current){pendingOpen=true;}else{touched.current=true;setDraft(d=>({...d,role:fromResults.role,country:fromResults.country,city:fromResults.city}));setFrequency(fromResults.frequency);pendingOpen=true;}const onceKey=`carvio.job-radar.optin-return.v1:${user.id}:${fromResults.at||0}`;if(kind==="new_account"&&!sessionStorage.getItem(onceKey)){sessionStorage.setItem(onceKey,"1");emitProductEvent("job_alert_signup_completed",{method:"search_results",screen:"find_results",intent:"new_account"});}}else{const pending=fromResults;if(pending&&!saved.current){if(!latest.current.profile.role.trim()&&!latest.current.savedJob?.role.trim())setDraft(d=>({...d,role:pending.role,country:pending.country,city:pending.city}));setFrequency(pending.frequency);pendingOpen=true;}}}catch{ /* Prefill is optional. */ }}
        setReady(true); setEditing(openSettings||pendingOpen);
      } catch { if (alive) setMessage(t("לא ניתן לטעון התראות כרגע.", "Unable to load alerts right now.")); }
    }
    void load();
    const subscription = client?.auth.onAuthStateChange(() => { void load(); }).data.subscription;
    return () => { alive = false; generation.current++; subscription?.unsubscribe(); };
  // Language changes must not reset an open editor.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (ready && !saved.current && !touched.current && criteriaSource !== "none") setDraft(baseDraft());
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, profile.role, profile.country, profile.location, savedJob?.role]);

  useEffect(() => {
    if (!ready || !successfulSearch || offered.current) return;
    offered.current = true;
    try { if (localStorage.getItem(SEEN)) return; localStorage.setItem(SEEN, "1"); } catch { /* Session suppression still applies. */ }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional latest-value ref and one-time offer
    setDraft(preferences(profile)); setOffer(true);
    emitProductEvent("job_alert_offer_shown", { method: "first_search" });
  }, [ready, successfulSearch, profile]);

  // Offer Job Radar once per verified account (new signups and existing users who have no saved alerts). No pre-ticked consent; shown once per user and browser.
  useEffect(() => {
    if (!ready || !hasUser || hasPreferences || offered.current || openSettings || !userId.current) return;
    const key = `carvio.job-radar.signup-offered.v1:${userId.current}`;
    // Someone returning to confirm a choice made before sign-in already has the editor open with it prefilled.
    try { if (parsePendingAlert(localStorage.getItem(ALERT_PENDING_KEY))) return; } catch { /* Fall through to the normal offer. */ }
    offered.current = true;
    try { if (localStorage.getItem(key)) return; localStorage.setItem(key, "1"); } catch { /* Session suppression still applies. */ }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional one-time post-signup offer
    setDraft(baseDraft()); setOffer(true);
    emitProductEvent("job_alert_offer_shown", { method: "post_signup" });
  }, [ready, hasUser, hasPreferences, openSettings]);

  async function save(enabled: boolean, opts: { frequency?: number; method?: "one_click" | "form" } = {}) {
    const client = createClient();
    if (!client || !userId.current) { setMessage(t("כדי לשמור התראות, התחברו עם מייל מאומת בסביבת העבודה ואז בחרו שוב להפעיל אותן.", "To save alerts, sign in with a verified email in the workspace, then choose to enable them again.")); return; }
    const chosenFrequency = opts.frequency ?? frequency;
    const version = generation.current;
    setBusy(true); setMessage("");
    try {
      const { error } = await client.rpc("save_job_radar_preferences", { p_enabled: enabled, p_preferences: draft, p_frequency: chosenFrequency, p_language: language, p_consent_version: consentVersionForFrequency(chosenFrequency) });
      if (version !== generation.current) return;
      if (error) throw error;
      if(enabled){saved.current={draft:{...draft},frequency:chosenFrequency};setFrequency(chosenFrequency);try{localStorage.removeItem(ALERT_PENDING_KEY);}catch{ /* Nothing to clear. */ }const fromResults=resultsOptIn.current;emitProductEvent("job_alert_consent_saved", fromResults?{ method: "search_results", screen: "find_results", intent: fromResults.kind, status: "success" }:{ method: opts.method === "one_click" ? "one_click" : "form", status: "success" });resultsOptIn.current=null;setOptInSearch(null);}else if(saved.current){setDraft(saved.current.draft);setFrequency(saved.current.frequency);}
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

  function dismissOffer() { emitProductEvent("job_alert_offer_dismissed", { method: "maybe_later" }); setOffer(false); }

  async function joinFromOffer() {
    if (!hasUser) { emitProductEvent("job_alert_join_clicked", { method: "sign_in_required" }); if (draft.role.trim() && draft.country.trim()) { try { localStorage.setItem(ALERT_PENDING_KEY, JSON.stringify({ role: draft.role, country: draft.country, city: draft.city, frequency: ONE_CLICK_ALERT_FREQUENCY })); setMessage(t("שמרנו את הבחירה במכשיר הזה. התחברו עם מייל מאומת כדי לאשר, ונחזיר אתכם לאישור.", "We saved your choice on this device. Sign in with a verified email to confirm, and we will bring you back to confirm.")); } catch { /* Sign-in still works; the form is just not prefilled. */ } } setEditing(true); return; }
    emitProductEvent("job_alert_join_clicked", { method: "one_click" });
    if (!draft.role.trim() || !draft.country.trim()) { setEditing(true); return; }
    await save(true, { frequency: ONE_CLICK_ALERT_FREQUENCY, method: "one_click" });
  }

  const firstReport = ready && hasUser && hasPreferences && active && !editing && !historyError && recent.length === 0;
  const button = "min-h-11 rounded-xl border border-teal-700 px-4 py-2 font-bold disabled:opacity-50";
  return <section aria-label="Job Radar" dir={he ? "rtl" : "ltr"} className="mx-auto my-4 w-full max-w-5xl rounded-2xl border-2 border-teal-600 bg-gradient-to-br from-[#ccfbf1] via-[#f0fdfa] to-[#e0f2fe] p-5 text-base text-[#134e4a] shadow-lg shadow-teal-700/20 sm:p-6" data-job-alerts-card="prominent">
    <div className="flex flex-wrap items-center gap-3"><h2 className="text-2xl font-extrabold">{t("המשרות ש־CARVIO מחפש בשבילך", "Your CARVIO job alerts")}</h2><span className="rounded-full bg-teal-700 px-3 py-1 text-sm font-bold text-white">{t("חדש","New")}</span></div>
    {!firstReport&&<p role="status" className="my-3">{!ready?(message?t("מצב ההתראות אינו זמין כרגע. רעננו כדי לנסות שוב.","Alert status is unavailable. Refresh to try again."):t("טוען את מצב ההתראות…","Loading alert status…")):!hasUser?t("התחברו כדי לנהל את ההתראות האישיות שלכם.","Sign in to manage your personal alerts."):active?(runtimeEnabled?t("CARVIO מחפש עבורך משרות לפי ההעדפות ששמרת.","CARVIO is searching for jobs using your saved preferences."):t("ההעדפות שמורות. שליחת המיילים עדיין בפיילוט מוגבל ולא הופעלה עבור החשבון שלך, ולכן עוד לא יישלח מייל.","Your preferences are saved. Email sending is still a limited pilot and is not turned on for your account, so no email will be sent yet.")):hasPreferences?t("ההתראות כבויות. ההעדפות נשמרו ואפשר להפעיל מחדש.","Alerts are off. Your preferences are retained so you can resume anytime."):t("עדיין לא הפעלת התראות משרות.","You have not enabled job alerts yet.")}</p>}
    {firstReport&&(()=>{const now=new Date();const next=radarNextRun(now,frequency);return <JobRadarFirstReport he={he} role={draft.role} place={draft.city||draft.country} frequencyLabel={alertFrequencyLabel(frequency,he)} runtimeEnabled={runtimeEnabled} sentCount={recent.length} nextRunLabel={next?radarNextRunLabel(next,now,he):null} searchHref={`/find?${new URLSearchParams({lang:language,q:draft.role,country:draft.country,city:draft.city})}`} busy={busy} onManage={()=>setEditing(true)} onPause={()=>void save(false)}/>;})()}
    {ready&&hasPreferences&&!editing&&!firstReport&&<p className="mb-3 break-words"><bdi>{draft.role}</bdi> · <bdi>{draft.city||draft.country}</bdi> · {alertFrequencyLabel(frequency,he)}</p>}
    {offer && !editing ? <><h2 className="text-xl font-bold">{t("רוצים לקבל משרות חדשות שמתאימות לחיפוש הזה?", "Want new jobs that match this search?")}</h2><p className="my-3">{t("נחפש משרות חדשות לפי החיפוש ששמרנו לכם ונשלח אותן למייל. לגמרי בחינם, אפשר לבטל בכל רגע.", "We will look for new jobs matching this search and email them to you. Completely free, cancel anytime.")}</p><p data-alert-pilot-note className="my-3 text-sm">{t("שליחת המיילים עדיין בפיילוט מוגבל. נשמור את ההעדפות עכשיו, ומייל יישלח רק כשהשליחה תופעל עבור החשבון שלך.", "Email sending is still a limited pilot. We save your choice now, and an email goes out only once sending is turned on for your account.")}</p>{criteriaSource !== "none" && <p data-alert-offer-prefs className="my-3 inline-block rounded-lg bg-white/70 px-3 py-2 font-bold"><bdi>{draft.role}</bdi> · <bdi>{draft.city || draft.country}</bdi> · {alertFrequencyLabel(ONE_CLICK_ALERT_FREQUENCY, he)}</p>}{hasUser && <p className="my-3 text-sm">{t("בלחיצה על הכפתור אני מאשר/ת לקבל מ־CARVIO מיילים עם משרות למייל החשבון שלי, לפי החיפוש והתדירות שמוצגים כאן. אפשר להפסיק בכל עת.", "Clicking the button means I agree to receive job emails from CARVIO at my account email, based on the search and frequency shown here. I can stop at any time.")}</p>}<div className="flex flex-wrap items-center gap-3"><button className={`${button} bg-teal-700 text-white`} disabled={busy} onClick={() => void joinFromOffer()}>{t("כן, אשמח לקבל משרות מתאימות", "Yes, I'd like matching jobs")}</button><button className={button} disabled={busy} onClick={dismissOffer}>{t("אולי מאוחר יותר", "Maybe later")}</button><button className="min-h-11 rounded-xl px-2 py-2 font-bold text-teal-800 underline disabled:opacity-50" disabled={busy} onClick={() => { emitProductEvent("job_alert_join_clicked", { method: "edit_preferences" }); setEditing(true); }}>{t("עריכת ההעדפות", "Edit preferences")}</button></div></> : !editing && !firstReport && <button className={`${button} ${active?"":"bg-teal-700 text-white shadow-md hover:bg-teal-800 w-full sm:w-auto text-lg"}`} disabled={!ready} onClick={() => { if (!hasPreferences && !touched.current) setDraft(baseDraft()); setEditing(true); }}>{active?t("ניהול התראות", "Manage alerts"):t("Job Radar · ניהול התראות משרות", "Job Radar · Manage job alerts")}</button>}
    {!editing&&active&&!firstReport&&<button className={`${button} mt-3 sm:ms-3`} disabled={busy} onClick={()=>void save(false)}>{t("השהיה / הפסקת התראות","Pause / stop alerts")}</button>}
    {editing && <form className="grid min-w-0 gap-4" onChange={() => { touched.current = true; }} onSubmit={event => { event.preventDefault(); void save(true); }}>
      <h2 className="text-xl font-bold">{t("משרות שמתאימות לך", "Jobs that fit you")}</h2>
      {optInSearch&&<div data-alert-source="search-results" className="grid gap-2 rounded-lg border border-teal-700 bg-white px-3 py-2 text-sm"><p className="font-bold">{hasPreferences?t("כבר יש לך התראה פעילה. השינוי יישמר רק אם תאשרו.","You already have an alert. A change is saved only if you confirm."):t("תקבלו משרות חדשות עבור החיפוש הזה. ההצטרפות נשמרת רק אחרי אישור שלכם.","You will get new jobs for this search. Joining is saved only after you confirm.")}</p><p className="break-words"><bdi>{optInSearch.role}</bdi> · <bdi>{optInSearch.city||optInSearch.country}</bdi> · {alertFrequencyLabel(optInSearch.frequency,he)}</p>{hasPreferences&&<button type="button" className={button} data-optin-use-search onClick={()=>{touched.current=true;setDraft(d=>({...d,role:optInSearch.role,country:optInSearch.country,city:optInSearch.city}));setFrequency(optInSearch.frequency);}}>{t("לעדכן את ההתראה לחיפוש הזה","Update my alert to this search")}</button>}</div>}
      {!optInSearch&&<p role="note" data-alert-source={hasPreferences ? "saved-alert" : criteriaSource} className="rounded-lg bg-teal-50 px-3 py-2 text-sm font-bold text-teal-900">{hasPreferences ? t("אלה ההתראות ששמרתם. אפשר לעדכן אותן.", "These are the alerts you saved. You can update them.") : criteriaSource === "search" ? t("המיילים יתבססו על החיפוש השמור שלכם. אפשר לעדכן אותו כאן.", "Emails will use your saved search. You can adjust it here.") : criteriaSource === "job" ? t("המיילים יתבססו על המשרה ששמרתם. אפשר לעדכן כאן.", "Emails will use the job you saved. You can adjust it here.") : t("עדיין אין חיפוש או משרה שמורים. הזינו תפקיד ותנאים (מדינה, עיר ועוד) כדי שנדע מה לחפש.", "You have no saved search or job yet. Enter the role and conditions (country, city and more) so we know what to look for.")}</p>}
      <p>{t("אפשר לעדכן את החיפוש ואת התדירות בכל עת. השהיה או הפסקה שומרות את ההעדפות, וחוסמות התראות עד להפעלה מחדש.", "Update your search and frequency anytime. Pausing or stopping retains your preferences and blocks alerts until you enable them again.")}</p>
      <div className="grid min-w-0 gap-3 sm:grid-cols-2">{([["role", t("תפקיד", "Role")], ["country", t("מדינה", "Country")], ["city", t("עיר", "City")], ["workModel", t("מודל עבודה", "Work model")], ["seniority", t("דרגה", "Seniority")], ["employmentType", t("סוג משרה", "Employment type")]] as [keyof Preferences, string][]).map(([key, label]) => <label key={key} className="grid min-w-0 gap-1">{label}<input className="min-h-11 w-full min-w-0 rounded-lg border border-teal-700 bg-white px-3 text-[#134e4a]" required={key === "role" || key === "country"} maxLength={120} value={draft[key]} onChange={e => setDraft({ ...draft, [key]: e.target.value })}/></label>)}</div>
      <label className="grid gap-1">{t("כמה פעמים בשבוע?", "How often?")}<select className="min-h-11 rounded-lg border border-teal-700 bg-white p-2 text-[#134e4a]" value={frequency} onChange={e => setFrequency(Number(e.target.value))}>{(frequency===2||frequency===3)&&<option value={frequency}>{alertFrequencyLabel(frequency,he)}</option>}<option value={7}>{alertFrequencyLabel(7,he)}</option><option value={1}>{alertFrequencyLabel(1,he)}</option></select></label>
      <label className="flex items-start gap-3"><input type="checkbox" required className="mt-1 h-5 w-5 shrink-0" checked={agreed} onChange={e=>setAgreed(e.target.checked)}/><span>{t("אני מאשר/ת לקבל מ־CARVIO מיילים עם משרות למייל החשבון שלי, לפי החיפוש והתדירות שבחרתי. אפשר להפסיק בכל עת.", "I agree to receive job emails from CARVIO at my account email, based on my search and the frequency I chose. I can stop at any time.")}</span></label>
      {!hasUser && <a className="underline" href={`/?workspace=1&findLang=${language}`}>{t("כניסה לסביבת העבודה להתחברות", "Open workspace to sign in")}</a>}
      <div className="flex flex-wrap gap-3"><button disabled={busy} className={`${button} bg-teal-700 text-white`} type="submit">{t("הפעלה ושמירה", "Enable and save")}</button>{active && <button disabled={busy} className={button} type="button" onClick={() => void save(false)}>{t("השהיה / הפסקת התראות", "Pause / stop alerts")}</button>}<button disabled={busy} className={button} type="button" onClick={() => { if(saved.current){setDraft(saved.current.draft);setFrequency(saved.current.frequency);}if(resultsOptIn.current){try{localStorage.removeItem(ALERT_PENDING_KEY);}catch{ /* Nothing to clear. */ }resultsOptIn.current=null;setOptInSearch(null);}setEditing(false); setOffer(false); }}>{t("סגירה", "Close")}</button></div>
    </form>}
    {ready&&hasUser&&hasPreferences&&!firstReport&&<div className="mt-5 border-t border-teal-200 pt-4"><h3 className="text-lg font-bold">{t("המשרות האחרונות שנשלחו אליך","Recently sent to you")}</h3>
      {historyError?<p role="status">{t("לא ניתן לטעון את המשרות כרגע. רעננו כדי לנסות שוב.","Unable to load recent jobs. Refresh to try again.")}</p>:recent.length===0?<p className="mt-2">{t("עדיין לא נשלחו אליך משרות. כשיישלחו, הן יופיעו כאן.","No jobs have been sent to you yet. They will appear here after sending.")}</p>:<ul className="mt-3 grid min-w-0 gap-3 sm:grid-cols-2">{recent.map(job=><li className="min-w-0 rounded-xl border border-teal-200 bg-white p-4" key={job.id}><h4 className="break-words font-bold"><bdi>{job.title}</bdi></h4><p className="break-words"><bdi>{job.company}</bdi> · <bdi>{job.location}</bdi></p><p className="my-2 text-sm">{t("נשלחה ב־","Sent on ")}{new Intl.DateTimeFormat(he?'he-IL':'en-GB',{timeZone:'Asia/Jerusalem',dateStyle:'medium'}).format(new Date(job.sent_at))}</p>
       {radarJobAvailable(job)?<div className="flex flex-wrap gap-3"><a className="underline" href={`/radar/jobs/${job.id}?lang=${language}`}>{t("פרטי המשרה","Job details")}</a>{onSelectJob?<button className={`${button} w-full`} type="button" onClick={()=>onSelectJob(job)}>{t("שמירה או ניהול מועמדות","Save or manage application")}</button>:<a className="underline" href={`/?workspace=1&findLang=${language}`}>{t("לסביבת העבודה לשמירה ולניהול","Open workspace to save and manage")}</a>}</div>:<div><p>{t("המשרה כבר אינה זמינה לשמירה חדשה. מועמדות ששמרת נשארת במעקב.","This job is no longer available to save. Previously saved applications remain in your tracker.")}</p>{onSelectJob&&<button type="button" className={`${button} mt-3 w-full`} onClick={()=>onSelectJob(job)}>{t("ניהול מועמדות קיימת","Manage existing application")}</button>}</div>}</li>)}</ul>}
    </div>}
    {message && <p role="status" className="mt-3 break-words">{message}</p>}
  </section>;
}
