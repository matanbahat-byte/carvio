"use client";

import { useState } from "react";
import { Bell } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { ALERT_PENDING_KEY, alertFrequencyLabel, searchResultsPending } from "@/lib/job-alerts";
import { emitProductEvent } from "@/lib/product-analytics";
import { WelcomeAccountAccess } from "@/components/cloud-account";

// Search-results entry to Job Radar. Click keeps the current search criteria on this device only,
// then a guest signs in here (existing sign-in) and lands on the existing Job Radar confirmation,
// prefilled. Nothing is subscribed until the person confirms there.
export function RadarResultsCta({ language, role, country, city }: { language: "he" | "en"; role: string; country: string; city: string }) {
  const he = language === "he";
  const t = (a: string, b: string) => (he ? a : b);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const draft = searchResultsPending({ role, country, city }, true);
  if (!draft) return null;

  async function start() {
    if (busy) return;
    setBusy(true); setError("");
    let signedIn = false;
    try {
      const client = createClient();
      const user = client ? (await client.auth.getUser()).data.user : null;
      signedIn = Boolean(user?.email_confirmed_at && !user.is_anonymous);
    } catch { signedIn = false; }
    const pending = searchResultsPending({ role, country, city }, !signedIn);
    try { localStorage.setItem(ALERT_PENDING_KEY, JSON.stringify(pending)); localStorage.setItem("carvio.language.v1", JSON.stringify(language)); }
    catch { setBusy(false); setError(t("לא ניתן לשמור את החיפוש במכשיר. אפשרו אחסון בדפדפן ונסו שוב.", "Could not keep this search on your device. Allow browser storage and try again.")); return; }
    emitProductEvent("job_alert_join_clicked", { method: "search_results", screen: "find_results", intent: signedIn ? "signed_in" : "guest" });
    if (signedIn) { window.location.assign(`/?workspace=1&findLang=${language}`); return; }
    setBusy(false); setOpen(true);
  }
  function cancel() { try { localStorage.removeItem(ALERT_PENDING_KEY); } catch { /* Nothing to clear. */ } setOpen(false); }

  return <section data-radar-results-cta aria-label="Job Radar" className="mx-auto mt-4 max-w-5xl rounded-2xl border-2 border-[#0f766e] bg-white/95 p-3 text-[#134e4a] sm:p-5">
    <button type="button" disabled={busy} aria-expanded={open} onClick={() => void start()} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0f766e] px-4 py-3 text-base font-extrabold text-white disabled:opacity-60"><Bell size={19} aria-hidden="true" />{t("קבלו משרות חדשות שמתאימות לחיפוש הזה", "Get new jobs that match this search")}</button>
    {error && <p role="status" className="mt-2 text-sm">{error}</p>}
    {open && <div data-radar-results-panel className="mt-3 grid gap-3">
      <p className="font-bold">{t("תקבלו משרות חדשות עבור החיפוש הזה:", "You will get new jobs for this search:")}</p>
      <p className="break-words rounded-lg bg-[#f0fdfa] px-3 py-2"><bdi>{draft.role}</bdi> · <bdi>{draft.city || draft.country}</bdi> · {alertFrequencyLabel(draft.frequency, he)}</p>
      <p className="text-sm">{t("אפשר לערוך את הפרטים לפני האישור. ההצטרפות נשמרת רק אחרי שתאשרו אותה במסך הבא. כדי לאשר צריך חשבון עם מייל מאומת.", "You can edit the details before confirming. Joining is saved only after you confirm it on the next screen, which needs an account with a verified email.")}</p>
      <WelcomeAccountAccess language={language} onContinueLocal={cancel} />
      <button type="button" onClick={cancel} className="min-h-11 rounded-xl border border-[#0f766e] px-4 py-2 font-bold">{t("לא עכשיו", "Not now")}</button>
    </div>}
  </section>;
}
