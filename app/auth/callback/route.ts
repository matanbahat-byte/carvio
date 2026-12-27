import { AUTH_FLOW_COOKIE, authContinuation, readAuthFlowMarker } from "@/lib/supabase/auth-continuation";
import { readSignupIntent, SIGNUP_INTENT_COOKIE, SIGNUP_RESULT_COOKIE, signupCallbackFailure, signupCallbackSuccess, signupRehearsalEnabled, type SignupCallbackOutcome } from "@/lib/signup-funnel-callback";
import { NextResponse } from "next/server";
import { createServerSupabaseClient, isServerSupabaseConfigured } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const { flow, lang } = readAuthFlowMarker(request.headers.get("cookie"));
  const intent = !flow && signupRehearsalEnabled(url.hostname) && request.headers.get("dnt") !== "1" && request.headers.get("sec-gpc") !== "1"
    ? readSignupIntent(request.headers.get("cookie")) : null;
  const redirect = (result: "connected" | "failed" | "unavailable", outcome?: SignupCallbackOutcome) => {
    const path = authContinuation(flow, lang, result);
    const response = NextResponse.redirect(new URL(path, url.origin));
    response.headers.set("Cache-Control", "private, no-store");
    response.headers.set("Referrer-Policy", "no-referrer");
    response.cookies.set(AUTH_FLOW_COOKIE, "", { path: "/auth/callback", sameSite: "lax", secure: url.protocol === "https:", maxAge: 0 });
    if (intent) {
      try {
        const secure = url.protocol === "https:";
        response.cookies.set(SIGNUP_INTENT_COOKIE, "", { path: "/auth/callback", sameSite: "lax", secure, maxAge: 0 });
        if (outcome) response.cookies.set(SIGNUP_RESULT_COOKIE, `${intent.id}.${outcome}`, { path: "/", sameSite: "strict", secure, maxAge: 30 });
      } catch { /* A missing rehearsal hint must not affect auth or redirect. */ }
    }
    return response;
  };
  if (!isServerSupabaseConfigured()) return redirect("unavailable", "auth_unavailable");
  if (!code || url.searchParams.has("error")) return redirect("failed", intent ? signupCallbackFailure({ code: url.searchParams.get("error_code") ?? url.searchParams.get("error") }) : undefined);
  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error || !data.session) return redirect("failed", intent ? signupCallbackFailure(error) : undefined);
    return redirect("connected", intent ? signupCallbackSuccess(intent.method, data.session.user) : undefined);
  } catch {
    return redirect("unavailable", "auth_unavailable");
  }
}
