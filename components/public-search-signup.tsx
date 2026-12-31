"use client";

import { useEffect, useRef, useState } from "react";
import { WelcomeAccountAccess } from "@/components/cloud-account";
import { createClient } from "@/lib/supabase/client";
import { PUBLIC_SEARCH_AUTH_RETURN_KEY, searchSignupReturnPath, type PublicSearchSignupContext } from "@/lib/public-search-auth-return";
import { emitProductEvent } from "@/lib/product-analytics";
import { emitSignupStarted } from "@/lib/signup-intent";

/**
 * The account offer on the search results page.
 *
 * It stays a quiet inline disclosure, never a modal and never a gate: a visitor who ignores it
 * keeps every result and every link. It appears only after the results themselves are on screen,
 * it names the search the visitor just ran, and it states what signing in keeps - the search,
 * saved jobs and new-match notices - instead of only warning about losing the search.
 */
export function PublicSearchSignup({ context }: { context: PublicSearchSignupContext }) {
  const [guest, setGuest] = useState(false);
  const [open, setOpen] = useState(false);
  const viewed = useRef(false);
  const he = context.language === "he";
  const role = context.role.trim();
  const place = [context.city, context.country].filter(Boolean).join(" · ");
  const total = Number.isFinite(context.total) ? Number(context.total) : 0;
  const fresh = Number.isFinite(context.freshWeek) ? Number(context.freshWeek) : 0;
  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;
    let active = true, changed = false;
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) { changed = true; setGuest(session === null); }
    });
    void supabase.auth.getSession().then(({ data, error }) => {
      if (active && !changed) setGuest(!error && !data.session);
    }).catch(() => {});
    return () => { active = false; data.subscription.unsubscribe(); };
  }, []);
  const shown = guest && Boolean(context.role.trim()) && Boolean(context.country.trim());
  useEffect(() => { if (shown && !viewed.current) { viewed.current = true; emitProductEvent("signup_cta_viewed", { screen: "find_offer" }); } }, [shown]);
  if (!shown) return null;
  const kept = total > 0
    ? (he ? `${total} משרות בחיפוש הזה${fresh > 0 ? ` · ${fresh} חדשות מהשבוע האחרון` : ""}` : `${total} jobs in this search${fresh > 0 ? ` · ${fresh} new in the last week` : ""}`)
    : "";
  return <details data-public-search-signup open={open} onToggle={e => { const next = e.currentTarget.open; setOpen(next); if (next) emitProductEvent("signup_cta_clicked", { screen: "find_offer" }); }} className="mt-4 w-fit max-w-full text-teal-950">
    <summary className="flex min-h-11 w-fit max-w-full cursor-pointer list-none items-center rounded-full border border-teal-200 bg-white px-4 font-semibold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4">
      <bdi>{he ? `שמירת החיפוש: ${role}` : `Save this search: ${role}`}</bdi>
    </summary>
    {open && <div className="mt-2 max-w-xl rounded-xl border border-teal-200 bg-white px-4 pb-4 pt-3">
      {kept && <p data-signup-offer-value className="text-sm font-bold text-[#134e4a]"><bdi>{kept}</bdi>{place && <> · <bdi>{place}</bdi></>}</p>}
      <ul className="mb-3 mt-2 space-y-1 text-sm leading-6 text-[#18223c]">
        <li>{he ? "החיפוש נשמר, והכניסה הבאה נפתחת בדיוק כאן" : "The search is kept, and your next visit opens right here"}</li>
        <li>{he ? "שמירת משרות וקורות חיים מותאמים לכל משרה" : "Save jobs and tailor your CV to each one"}</li>
        <li>{he ? "עדכון כשנפתחות משרות חדשות שמתאימות לחיפוש" : "A note when new jobs match this search"}</li>
      </ul>
      <WelcomeAccountAccess language={context.language} onBeforeSignIn={() => {
        emitSignupStarted("find_offer");
        try {
          const pending = JSON.stringify({ ...context, startedAt: Date.now() });
          if (!searchSignupReturnPath(pending)) return false;
          localStorage.setItem(PUBLIC_SEARCH_AUTH_RETURN_KEY, pending);
          return localStorage.getItem(PUBLIC_SEARCH_AUTH_RETURN_KEY) === pending;
        } catch { return false; }
      }} onContinueLocal={() => { try { localStorage.removeItem(PUBLIC_SEARCH_AUTH_RETURN_KEY); } catch {} setOpen(false); }} />
      <p className="mt-2 text-xs leading-5 text-[#526b63]">{he ? "אפשר להמשיך לחפש ולפתוח כל משרה גם בלי חשבון. הכניסה נדרשת רק כדי לשמור." : "You can keep searching and open every job without an account. Signing in is only needed to save."}</p>
    </div>}
  </details>;
}
