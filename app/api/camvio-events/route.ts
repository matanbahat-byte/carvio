import { NextRequest, NextResponse } from 'next/server';
import { camvioFlags } from '@/lib/camvio';
import { camvioAnalyticsAllowed, camvioProps, isCamvioEvent } from '@/lib/camvio-analytics';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const reply = (status: number, body: Record<string, unknown> = {}) =>
  NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

// CAMVIO's own collector. It shares nothing with the CARVIO guest pipeline: no
// cookie, no visitor table, no account link. Until a sink is configured it writes
// one structured log line, which is what the staging site needs and nothing more.
export async function POST(request: NextRequest) {
  const flags = camvioFlags();
  if (!flags.enabled || !flags.analytics) return reply(404);
  if (request.headers.get('origin') !== new URL(request.url).origin) return reply(403);
  if (request.headers.get('sec-fetch-site') === 'cross-site') return reply(403);
  if (!request.headers.get('content-type')?.startsWith('application/json')) return reply(415);
  if (Number(request.headers.get('content-length')) > 4096) return reply(413);

  let input: unknown;
  try { input = await request.json(); } catch { return reply(400); }
  if (!input || typeof input !== 'object' || Array.isArray(input)) return reply(400);
  const body = input as Record<string, unknown>;
  if (!isCamvioEvent(body.name)) return reply(400);
  if (Object.keys(body).length > 4) return reply(400);

  const userAgent = request.headers.get('user-agent') || '';
  const allowed = camvioAnalyticsAllowed({
    enabled: flags.analytics,
    team: body.team === true,
    test: body.test === true,
    doNotTrack: request.headers.get('dnt') === '1',
    userAgent,
  });
  if (!allowed) return new NextResponse(null, { status: 204 });

  const props = camvioProps(typeof body.props === 'object' && body.props ? (body.props as Record<string, unknown>) : {});
  try {
    console.log(JSON.stringify({ event: 'camvio.event', name: body.name, props }));
  } catch { /* a log line never blocks a page */ }
  return reply(202, { accepted: true });
}
