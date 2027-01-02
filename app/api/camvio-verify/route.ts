import { NextRequest, NextResponse } from 'next/server';
import { camvioFlags } from '@/lib/camvio';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Verifies a sign-in token on a button press, not on page load: a mail scanner that
// fetches the link cannot consume it. The token is exchanged with the auth provider
// and never echoed back.
export async function POST(request: NextRequest) {
  const flags = camvioFlags();
  if (!flags.enabled) return NextResponse.json({ error: 'not found' }, { status: 404 });
  if (request.headers.get('origin') !== new URL(request.url).origin) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  if (!request.headers.get('content-type')?.startsWith('application/json')) return NextResponse.json({ error: 'unsupported' }, { status: 415 });

  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'invalid' }, { status: 400 }); }
  const token = typeof (body as { token?: unknown })?.token === 'string' ? String((body as { token: string }).token) : '';
  if (!/^[A-Za-z0-9_-]{10,200}$/.test(token)) return NextResponse.json({ error: 'invalid token' }, { status: 400 });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.json({ error: 'not configured' }, { status: 503 });

  try {
    const response = await fetch(`${url}/auth/v1/verify`, {
      method: 'POST',
      headers: { apikey: key, 'content-type': 'application/json' },
      body: JSON.stringify({ type: 'email', token_hash: token }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return NextResponse.json({ error: 'link is invalid or expired' }, { status: 400 });
    const session = await response.json().catch(() => ({}));
    // Only what the page needs to say hello. The session itself is not stored here yet.
    return NextResponse.json({ ok: true, email: typeof session?.user?.email === 'string' ? session.user.email : '' });
  } catch {
    return NextResponse.json({ error: 'the sign-in service did not answer' }, { status: 503 });
  }
}
