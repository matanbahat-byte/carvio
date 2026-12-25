"use client";

import { useState } from "react";
import { Bell, ChevronDown } from "lucide-react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { markBrowserAuthFlow } from "@/lib/supabase/auth-continuation";
import { authErrorMessage } from "@/lib/supabase/auth-feedback";
import { emitProductEvent } from "@/lib/product-analytics";
import { ALERT_PENDING_KEY, alertFrequencyLabel, type AlertFrequency } from "@/lib/job-alerts";

// Landing-page entry to job alerts. It collects preferences only. Consent is given and recorded
// after sign-in with a verified email, in the Job Radar settings form.
export function JobAlertsLanding({ language, lastSearch }: { language: "he" | "en"; lastSearch?: { role: string; country: string; location: string } }) {
  const he = language === "he";
  const t = (a: string, b: string) => (he ? a : b);
  const [roleEdit, setRole] = useState<string | null>(null);
  const role = roleEdit ?? lastSearch?.role ?? "";
  const [countryEdit, setCountryEdit] = useState<string | null>(null);
  const country = countryEdit ?? lastSearch?.country ?? "";
  const [cityEdit, setCity] = useState<string | null>(null);
  const city = cityEdit ?? lastSearch?.location ?? "";
  const [frequency, setFrequency] = useState<AlertFrequency>(7);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState("");
  const [error, setError] = useState("");
  const field = "min-h-11 w-full min-w-0 rounded-xl border border-teal-700/40 bg-white px-3 text-[#134e4a]";
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    try { localStorage.setItem(ALERT_PENDING_KEY, JSON.stringify({ role, country, city, frequency })); } catch { /* Sign-in can still continue; the form is simply not prefilled. */ }
    const supabase = isSupabaseConfigured() ? createClient() : null;
    if (!supabase || !email.trim()) { window.location.assign(`/?workspace=1&findLang=${language}`); return; }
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
    <section id="job-alerts" aria-labelledby="home-radar-heading" dir={he ? "rtl" : "ltr"} className="home-radar-card" data-home-section="radar">
      <div className="home-radar-kicker"><Bell aria-hidden="true" size={16} /> Job Radar <span>{t("בחינם", "Free")}</span></div>
      <h2 id="home-radar-heading">{t("משרות חדשות שמתאימות לך, ישירות למייל", "Get relevant jobs delivered to your inbox")}</h2>
      <p>{t("השליחה בפיילוט מוגבל. אפשר לשמור העדפות בחינם; מיילים יישלחו רק לחשבונות שהופעלו ואישרו קבלה.", "Email delivery is in a limited pilot. Save preferences for free; only eligible accounts that opt in receive emails.")}</p>
      <details onToggle={event => { if (event.currentTarget.open) emitProductEvent("landing_cta_clicked", { method: "job_radar_open", screen: "home" }); }}>
      <summary className="home-radar-open">{t("הגדרת התראות", "Set up alerts")} <ChevronDown aria-hidden="true" size={16} /></summary>
      <form className="mt-5 grid min-w-0 gap-4" onSubmit={submit}>
        <div className="grid min-w-0 gap-3 sm:grid-cols-3">
          <label className="grid min-w-0 gap-1 text-sm font-bold">{t("תפקיד", "Role")}<input className={field} required maxLength={120} value={role} onChange={e => setRole(e.target.value)} /></label>
          <label className="grid min-w-0 gap-1 text-sm font-bold">{t("מדינה", "Country")}<input className={field} required maxLength={120} value={country} onChange={e => { setCountryEdit(e.target.value); setCity(""); }} /></label>
          <label className="grid min-w-0 gap-1 text-sm font-bold">{t("עיר (לא חובה)", "City (optional)")}<input className={field} maxLength={120} value={city} onChange={e => setCity(e.target.value)} /></label>
        </div>
        <label className="grid min-w-0 gap-1 text-sm font-bold">{t("המייל שלכם", "Your email")}<input className={field} type="email" autoComplete="email" inputMode="email" maxLength={200} dir="ltr" value={email} onChange={e => setEmail(e.target.value)} placeholder="name@example.com" /></label>
        <fieldset className="flex flex-wrap gap-3">
          <legend className="mb-2 text-sm font-bold">{t("כמה פעמים לקבל משרות?", "How often?")}</legend>
          {([7, 1] as AlertFrequency[]).map(value => (
            <label key={value} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-4 font-bold ${frequency === value ? "border-teal-700 bg-teal-700 text-white" : "border-teal-700/40 bg-white"}`}>
              <input className="sr-only" type="radio" name="job-alert-frequency" checked={frequency === value} onChange={() => setFrequency(value)} />{alertFrequencyLabel(value, he)}
            </label>
          ))}
        </fieldset>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="min-h-12 rounded-2xl bg-teal-700 px-6 py-3 font-extrabold text-white shadow-lg transition hover:bg-teal-800">{busy ? t("שולחים...", "Sending...") : email.trim() ? t("שלחו לי קישור לאישור", "Email me a confirmation link") : t("להמשיך להפעלת ההתראות", "Continue to turn on alerts")}</button>
          <small className="text-[#526b63]">{t("נדרש חשבון עם מייל מאומת. שליחת המיילים עדיין בפיילוט מוגבל: ההעדפות נשמרות, אבל מייל יישלח רק אחרי האישור שלכם וכשהשליחה תופעל עבור החשבון שלכם.", "Needs an account with a verified email. Email sending is still a limited pilot: your choice is saved, but an email goes out only after you confirm and once sending is turned on for your account.")}</small>
        </div>
        {sentTo && <p role="status" className="rounded-xl bg-white/80 p-3 text-sm font-bold text-teal-800">{t("שלחנו קישור אל ", "We sent a link to ")}<span dir="ltr">{sentTo}</span>{t(". פתחו אותו באותו דפדפן, ואז תאשרו את ההתראות. בדקו גם בספאם.", ". Open it in this same browser, then confirm your alerts. Check spam too.")}</p>}
        {error && <p role="alert" className="text-sm font-bold text-red-700">{error}</p>}
      </form>
      </details>
    </section>
  );
}
