import { NextRequest, NextResponse } from 'next/server';
import { camvioFlags } from '@/lib/camvio';
import { CAMVIO_SIGNUP_REDIRECT, signupRequest, signupStatus } from '@/lib/camvio-signup';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Requests a magic-link sign-in on the shared CARVIO project. It sends nothing
// itself: Supabase Auth sends the message through the project's own SMTP, which is
// where the shared template lives, and the redirect decides which product the person
// lands in. Every answer looks the same, so the form cannot be used to test who has
// an account.
export async function POST(request: NextRequest) {
  const flags = camvioFlags();
  if (!flags.enabled) return NextResponse.json({ error: 'not found' }, { status: 404 });
  if (request.headers.get('origin') !== new URL(request.url).origin) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  if (!request.headers.get('content-type')?.startsWith('application/json')) return NextResponse.json({ error: 'unsupported' }, { status: 415 });
  if (Number(request.headers.get('content-length')) > 4096) return NextResponse.json({ error: 'too large' }, { status: 413 });

  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'invalid' }, { status: 400 }); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return NextResponse.json({ error: 'invalid' }, { status: 400 });
  const input = body as { email?: unknown; consent?: unknown };
  const parsed = signupRequest({ email: typeof input.email === 'string' ? input.email : '', consent: input.consent === true });
  if (!parsed.ok) return NextResponse.json({ error: parsed.reason }, { status: 400 });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const state = signupStatus(Boolean(url && key));
  if (!url || !key) return NextResponse.json({ message: state.message }, { status: state.status });

  try {
    const response = await fetch(`${url}/auth/v1/otp`, {
      method: 'POST',
      headers: { apikey: key, Authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        email: parsed.email,
        create_user: true,
        data: parsed.data,
        redirect_to: `${new URL(request.url).origin}${CAMVIO_SIGNUP_REDIRECT}`,
      }),
      signal: AbortSignal.timeout(8000),
    });
    // The provider's own words are never passed on: only our single answer leaves.
    if (!response.ok && response.status !== 429) {
      console.log(JSON.stringify({ event: 'camvio.signup', outcome: 'provider_rejected', status: response.status }));
    }
  } catch {
    console.log(JSON.stringify({ event: 'camvio.signup', outcome: 'provider_error' }));
  }
  return NextResponse.json({ message: state.message }, { status: 202 });
}
