"use client";

import { useEffect, useRef, useState } from "react";
import { WelcomeAccountAccess } from "@/components/cloud-account";
import { createClient } from "@/lib/supabase/client";
import { PUBLIC_SEARCH_AUTH_RETURN_KEY, searchSignupReturnPath, type PublicSearchSignupContext } from "@/lib/public-search-auth-return";
import { emitProductEvent } from "@/lib/product-analytics";

/** Render only after useful results are present; no modal, accounts, or Radar consent. */
export function PublicSearchSignup({ context }: { context: PublicSearchSignupContext }) {
  const [guest, setGuest] = useState(false);
  const [open, setOpen] = useState(false);
  const viewed = useRef(false);
  const he = context.language === "he";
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
  useEffect(() => { if (shown && !viewed.current) { viewed.current = true; emitProductEvent("signup_cta_viewed"); } }, [shown]);
  if (!shown) return null;
  return <details data-public-search-signup open={open} onToggle={e => { const next = e.currentTarget.open; setOpen(next); if (next) emitProductEvent("signup_cta_clicked"); }} className="mt-4 w-fit max-w-full text-teal-950">
    <summary className="flex min-h-11 w-fit max-w-full cursor-pointer list-none items-center [&::-webkit-details-marker]:hidden rounded-full border border-teal-200 bg-white px-4 font-semibold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4">
      {he ? "התחברות בחינם בלי לאבד את החיפוש" : "Sign in free without losing this search"}
    </summary>
    {open && <div className="mt-2 rounded-xl border border-teal-200 bg-white px-4 pb-4 pt-3"><p className="mb-3 text-sm leading-6">{he ? "פתחו את קישור האימות באותו דפדפן כדי לחזור לחיפוש הזה. אפשר להמשיך לחפש גם בלי חשבון." : "Open the verification link in this same browser to return to this search. You can keep searching without an account."}</p>
      <WelcomeAccountAccess language={context.language} onBeforeSignIn={() => {
        emitProductEvent("signup_started");
        try {
          const pending = JSON.stringify({ ...context, startedAt: Date.now() });
          if (!searchSignupReturnPath(pending)) return false;
          localStorage.setItem(PUBLIC_SEARCH_AUTH_RETURN_KEY, pending);
          return localStorage.getItem(PUBLIC_SEARCH_AUTH_RETURN_KEY) === pending;
        } catch { return false; }
      }} onContinueLocal={() => { try { localStorage.removeItem(PUBLIC_SEARCH_AUTH_RETURN_KEY); } catch {} setOpen(false); }} />
    </div>}
  </details>;
}
