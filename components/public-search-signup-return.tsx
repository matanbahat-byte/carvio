"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { PUBLIC_SEARCH_AUTH_RETURN_KEY, searchSignupReturnPath } from "@/lib/public-search-auth-return";

/** Mounted behind the local workspace gate. Resume only after an actual sign-in. */
export function PublicSearchSignupReturn() {
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("cloud") !== "connected") return;
    let active = true;
    const supabase = createClient();
    void supabase?.auth.getSession().then(({ data, error }) => {
      if (!active || error || !data.session) return;
      try {
        const pending = localStorage.getItem(PUBLIC_SEARCH_AUTH_RETURN_KEY);
        const path = searchSignupReturnPath(pending);
        if (pending) localStorage.removeItem(PUBLIC_SEARCH_AUTH_RETURN_KEY);
        if (path) window.location.replace(path);
      } catch { /* Storage may be unavailable. Keep the existing workspace callback. */ }
    }).catch(() => {});
    return () => { active = false; };
  }, []);
  return null;
}
