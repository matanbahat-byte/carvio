import { NextResponse } from "next/server";
import { createServerSupabaseClient, isServerSupabaseConfigured } from "@/lib/supabase/server";

import { phase1AccountSaveEnabled } from "@/lib/phase1-environment";
import { INDEXED_SAVE_RECEIPT, INDEXED_SAVE_TTL_MS, isIndexedSaveFlow } from "@/lib/phase1-indexed-save";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const flow = url.searchParams.get("save");
  const hasFlow = isIndexedSaveFlow(flow);
  const result = (status: "connected"|"failed"|"unavailable"|"expired") => hasFlow ? `/find?resumeSave=${flow}&saveAuth=${status}` : status === "connected" ? "/?workspace=1&cloud=connected" : `/?auth=${status}`;
  const redirect = (path: string) => {
    const response = new NextResponse(null, {status:307,headers:{Location:path}});
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  };
  if (!isServerSupabaseConfigured() || (hasFlow && !phase1AccountSaveEnabled())) return redirect(result("unavailable"));
  if (!code || url.searchParams.has("error")) return redirect(result("failed"));
  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (hasFlow && error?.code === "flow_state_expired") return redirect(result("expired"));
    if (error || !data.session) return redirect(result("failed"));
    const response = redirect(result("connected"));
    if (hasFlow) response.cookies.set(INDEXED_SAVE_RECEIPT, `${flow}:${data.session.user.id}`, {httpOnly:true,secure:url.protocol==="https:",sameSite:"lax",path:"/api/israel-jobs/account-save",maxAge:INDEXED_SAVE_TTL_MS/1000});
    return response;
  } catch {
    return redirect(result("unavailable"));
  }
}
