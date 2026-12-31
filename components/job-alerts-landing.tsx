"use client";

import { useRef, useState } from "react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { markBrowserAuthFlow } from "@/lib/supabase/auth-continuation";
import { authErrorMessage } from "@/lib/supabase/auth-feedback";
import { emitProductEvent } from "@/lib/product-analytics";
import { ALERT_PENDING_KEY, alertFrequencyLabel, type AlertFrequency } from "@/lib/job-alerts";

// Landing-page entry to job alerts. It collects preferences only. Consent is given and recorded
// after sign-in with a verified email, in the Job Radar settings form.
export function JobAlertsLanding({ language }: { language: "he" | "en" }) {
  const he = language === "he";
  const t = (a: string, b: string) => (he ? a : b);
  const [role, setRole] = useState("");
  const [countryEdit, setCountryEdit] = useState<string | null>(null);
  const country = countryEdit ?? (he ? "ישראל" : "Israel");
  const [city, setCity] = useState("");
  const [frequency, setFrequency] = useState<AlertFrequency>(7);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState("");
  const [error, setError] = useState("");
  const [emailError, setEmailError] = useState("");
  const emailRef = useRef<HTMLInputElement>(null);
  const field = "min-h-11 w-full min-w-0 rounded-xl border border-teal-700/40 bg-white px-3 text-[#134e4a]";
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    const supabase = isSupabaseConfigured() ? createClient() : null;
    // The email is the step that turns alerts on: it is where the confirmation link goes. Without it
    // there is nothing to send, so say that here instead of navigating to the signed-out workspace
    // (which is where this form used to land a guest who had just asked for alerts).
    if (supabase && !email.trim()) {
      setEmailError(t("כדי להפעיל התראות צריך מייל לאישור. כתבו אותו כאן ואשלח קישור.", "Alerts need an email to confirm. Type it here and I will send the link."));
      emailRef.current?.focus();
      return;
    }
    setEmailError("");
    try { localStorage.setItem(ALERT_PENDING_KEY, JSON.stringify({ role, country, city, frequency })); } catch { /* Sign-in can still continue; the form is simply not prefilled. */ }
    if (!supabase) { window.location.assign(`/?workspace=1&findLang=${language}`); return; }
    setBusy(true); setError("");
    emitProductEvent("landing_cta_clicked", { method: "job_alerts_inline_email" });
    try {
      markBrowserAuthFlow(language);
      const { error: otpError } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: `${window.location.origin}/auth/callback` } });
      if (otpError) throw otpError;
      setSentTo(email.trim());
    } catch (err) {
      setError(authErrorMessage(err, language));
    } finally { setBusy(false); }
  }
  return (
    <section id="job-alerts" aria-label={t("התראות משרות במייל", "Job alerts by email")} dir={he ? "rtl" : "ltr"} className="mx-auto my-8 w-full max-w-5xl rounded-[1.6rem] border border-[#cfe9e1] bg-gradient-to-br from-[#f0fdfa] to-white p-5 text-[#134e4a] shadow-[0_14px_40px_rgba(30,74,62,0.08)] sm:p-8">
      <span className="text-sm font-extrabold text-teal-700">{t("התראות משרות", "Job alerts")}</span>
      <h2 className="mt-1 text-2xl font-black sm:text-3xl">{t("המשרות הבאות שלך, ישר למייל", "Your next jobs, straight to your inbox")}</h2>
      <p className="mt-2 max-w-2xl text-sm leading-7 text-[#526b63]">{t("בחרו תפקיד, מיקום ותדירות. לפני הפעלה תאשרו בעצמכם קבלת מיילים. אם שליחה זמינה לחשבון, המייל יישלח רק כשיש התאמות חדשות. אפשר להפסיק בכל רגע.", "Choose a role, a location and a schedule, then confirm emails yourself. When sending is available for your account, we email only when there are new matches. Stop anytime.")}</p>
      <form className="mt-5 grid min-w-0 gap-4" onSubmit={submit}>
        <div className="grid min-w-0 gap-3 sm:grid-cols-3">
          <label className="grid min-w-0 gap-1 text-sm font-bold">{t("תפקיד", "Role")}<input className={field} required maxLength={120} value={role} onChange={e => setRole(e.target.value)} /></label>
          <label className="grid min-w-0 gap-1 text-sm font-bold">{t("מדינה", "Country")}<input className={field} required maxLength={120} value={country} onChange={e => setCountryEdit(e.target.value)} /></label>
          <label className="grid min-w-0 gap-1 text-sm font-bold">{t("עיר (לא חובה)", "City (optional)")}<input className={field} maxLength={120} value={city} onChange={e => setCity(e.target.value)} /></label>
        </div>
        <label className="grid min-w-0 gap-1 text-sm font-bold">{t("המייל שלכם", "Your email")}<input ref={emailRef} className={field} type="email" autoComplete="email" inputMode="email" maxLength={200} dir="ltr" value={email} onChange={e => { setEmail(e.target.value); if (emailError) setEmailError(""); }} placeholder="name@example.com" aria-invalid={emailError ? true : undefined} aria-describedby={emailError ? "job-alert-email-error" : undefined} /></label>
        {emailError && <p id="job-alert-email-error" role="alert" className="text-sm font-bold text-[#a3271f]">{emailError}</p>}
        <fieldset className="flex flex-wrap gap-3">
          <legend className="mb-2 text-sm font-bold">{t("כמה פעמים לקבל משרות?", "How often?")}</legend>
          {([7, 1] as AlertFrequency[]).map(value => (
            <label key={value} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-4 font-bold ${frequency === value ? "border-teal-700 bg-teal-700 text-white" : "border-teal-700/40 bg-white"}`}>
              <input className="sr-only" type="radio" name="job-alert-frequency" checked={frequency === value} onChange={() => setFrequency(value)} />{alertFrequencyLabel(value, he)}
            </label>
          ))}
        </fieldset>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="min-h-12 rounded-2xl bg-teal-700 px-6 py-3 font-extrabold text-white shadow-lg transition hover:bg-teal-800">{busy ? t("שולחים...", "Sending...") : t("שלחו לי קישור לאישור", "Email me a confirmation link")}</button>
          <small className="text-[#526b63]">{t("נדרש חשבון עם מייל מאומת. שליחת המיילים עדיין בפיילוט מוגבל: ההעדפות נשמרות, אבל מייל יישלח רק אחרי האישור שלכם וכשהשליחה תופעל עבור החשבון שלכם.", "Needs an account with a verified email. Email sending is still a limited pilot: your choice is saved, but an email goes out only after you confirm and once sending is turned on for your account.")}</small>
        </div>
        {sentTo && <p role="status" className="rounded-xl bg-white/80 p-3 text-sm font-bold text-teal-800">{t("שלחנו קישור אל ", "We sent a link to ")}<span dir="ltr">{sentTo}</span>{t(". פתחו אותו באותו דפדפן, ואז תאשרו את ההתראות. בדקו גם בספאם.", ". Open it in this same browser, then confirm your alerts. Check spam too.")}</p>}
        {error && <p role="alert" className="text-sm font-bold text-red-700">{error}</p>}
      </form>
    </section>
  );
}
