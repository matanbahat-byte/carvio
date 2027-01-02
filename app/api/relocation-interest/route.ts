import { createServerSupabaseClient } from "@/lib/supabase/server";
import { relocationPilotEnabled } from "@/lib/relocation-flag";
import { RELOCATION_DESTINATIONS } from "@/lib/relocation-destinations";

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/;

export async function POST(request: Request) {
  if (!relocationPilotEnabled()) return new Response(null, { status: 404 });
  const form = await request.formData();
  const email = String(form.get("email") || "").trim().toLowerCase();
  const role = String(form.get("roleText") || form.get("role") || "").trim().slice(0, 120);
  const destination = String(form.get("destination") || "").trim();
  const consent = form.get("consent") === "1";
  if (!EMAIL.test(email) || !consent) return new Response(null, { status: 400 });
  if (destination && !RELOCATION_DESTINATIONS.some(d => d.id === destination)) return new Response(null, { status: 400 });

  const client = await createServerSupabaseClient();
  const { error } = await client.rpc("carvio_record_relocation_interest", {
    p_email: email,
    p_role: role,
    p_destination: destination || null,
    p_consent: consent,
  });
  if (error) return new Response(null, { status: 503 });

  const back = new URL("/relocation", request.url);
  back.searchParams.set("saved", "1");
  if (role) back.searchParams.set("role", role);
  if (destination) back.searchParams.set("destination", destination);
  return Response.redirect(back.toString(), 303);
}
