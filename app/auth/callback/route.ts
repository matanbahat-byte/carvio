import { indexedSaveAfterAuthPath } from "@/lib/indexed-save-intent";
import { NextResponse } from "next/server";
import { createServerSupabaseClient, isServerSupabaseConfigured } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const saveFlow = url.searchParams.get("save");
  const failed = indexedSaveAfterAuthPath(false, saveFlow);
  const redirect = (path: string) => {
    const response = NextResponse.redirect(new URL(path, url.origin));
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  };
  if (!isServerSupabaseConfigured()) return redirect("/?auth=unavailable");
  if (!code || url.searchParams.has("error")) return redirect(failed);
  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error || !data.session) return redirect(failed);
    return redirect(indexedSaveAfterAuthPath(true, saveFlow));
  } catch {
    return redirect("/?auth=unavailable");
  }
}
