import { AUTH_FLOW_COOKIE, authContinuation, readAuthFlowMarker } from "@/lib/supabase/auth-continuation";
import { NextResponse } from "next/server";
import { createServerSupabaseClient, isServerSupabaseConfigured } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const { flow, lang, returnPath } = readAuthFlowMarker(request.headers.get("cookie"));
  const redirect = (result: "connected" | "failed" | "unavailable") => {
    const path = authContinuation(flow, lang, result, returnPath);
    const response = NextResponse.redirect(new URL(path, url.origin));
    response.headers.set("Cache-Control", "private, no-store");
    response.headers.set("Referrer-Policy", "no-referrer");
    response.cookies.set(AUTH_FLOW_COOKIE, "", { path: "/auth/callback", sameSite: "lax", secure: url.protocol === "https:", maxAge: 0 });
    return response;
  };
  if (!isServerSupabaseConfigured()) return redirect("unavailable");
  if (!code || url.searchParams.has("error")) return redirect("failed");
  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error || !data.session) return redirect("failed");
    return redirect("connected");
  } catch {
    return redirect("unavailable");
  }
}
