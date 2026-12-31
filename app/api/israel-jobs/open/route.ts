import { additionalBoards } from '@/lib/additional-boards';
import { verifyFeedJob } from '@/lib/additional-job-feeds';
import { ISRAEL_WORKDAY_BOARDS } from '@/lib/israel-workday-registry';
import { matchesWorkdayPosting, workdayDetail } from '@/lib/workday-jobs';
import { ISRAEL_APPLY_ASHBY_BOARDS, ISRAEL_APPLY_PUBLIC_BOARDS } from '@/lib/israel-apply-board-registry';
import { ISRAEL_JOB_BOARDS } from '@/lib/israel-job-registry';
import { ISRAEL_COMEET_BOARDS } from '@/lib/israel-comeet-registry';
import { ISRAEL_ASHBY_BOARDS } from '@/lib/israel-ashby-registry';
import { ashbyEndpoint, parseAshbyJobs } from '@/lib/ashby-jobs';
import { comeetCareersUrl, parseComeetJobs } from '@/lib/comeet-jobs';
import { israelJobsIndex } from '@/lib/israel-jobs-data';
import { normalizePublicBoardJobs, publicBoardEndpoint } from '@/lib/free-job-sources';
import { guestGateway, guestGatewayRpc } from '@/lib/guest-gateway';
import { guestRateKey, verifiedGuestCookie } from '@/lib/guest-cookie';
import { countryFromEdge } from '@/lib/country-activity';
export const maxDuration = 15;

/**
 * Records the employer exit, then redirects.
 *
 * The row is written by the collector, server-side, so it survives the navigation and does not
 * depend on JavaScript. It is best effort in the strict sense: a collector that is slow, refused or
 * misconfigured must never delay or break the redirect a visitor asked for.
 */
async function redirectToEmployer(request: Request, url: string, headers: Record<string, string>) {
  const config = guestGateway();
  const visitor = config ? verifiedGuestCookie(config.secret, request.headers.get('cookie')?.match(/(?:^|;\s*)carvio_guest=([^;]+)/)?.[1]) : null;
  if (config && visitor) {
    const ip = request.headers.get('x-vercel-forwarded-for') || 'unknown';
    const geoEnabled = process.env.NEXT_PUBLIC_COUNTRY_ACTIVITY_ENABLED === 'true';
    try {
      await guestGatewayRpc(config, geoEnabled ? 'carvio_collect_guest_country' : 'carvio_collect_guest', {
        p_guest: visitor.id, p_action: 'employer_open', p_events: [], p_ip: guestRateKey(config.secret, ip), p_test: config.isTest, p_expected: null,
        ...(geoEnabled ? { p_country: countryFromEdge(request.headers, process.env.VERCEL_ENV) } : {}),
      });
    } catch { /* Measurement never blocks the redirect. */ }
  }
  return new Response(null, { status: 303, headers: { ...headers, Location: url } });
}
// Opens an indexed job only after the employer board still lists it. The destination always comes
// from the live board response, never from browser input or the stored snapshot.
export async function POST(request: Request) {
  const headers = { 'Cache-Control': 'no-store' };
  const text = await request.text();
  if (text.length > 1000) return new Response('Invalid input', { status: 400, headers });
  const data = new URLSearchParams(text);
  const id = (data.get('id') || '').trim().slice(0, 200);
  const he = data.get('lang') !== 'en';
  const back = '/israel-jobs?' + new URLSearchParams({ q: (data.get('q') || '').slice(0, 80), city: (data.get('city') || '').slice(0, 80), lang: he ? 'he' : 'en' });
  const known = israelJobsIndex.jobs.find(j => j.id === id);
  if (known && additionalBoards.includes(id.split(':', 2).join(':'))) {
    try {
      if (await verifyFeedJob(known)) return redirectToEmployer(request, known.url, headers);
      return html(he, back, 410, he ? 'המשרה אינה זמינה להגשה' : 'Posting unavailable', he ? 'חזרו למשרות דומות.' : 'Return to similar jobs.', headers);
    } catch {
      return html(he, back, 503, he ? 'לא הצלחנו לבדוק את המשרה' : 'Unable to verify posting', he ? 'אפשר לבדוק באתר המעסיק אם המשרה עדיין פתוחה.' : 'Check availability on the employer’s website.', headers, known.url);
    }
  }
  const wd = known && ISRAEL_WORKDAY_BOARDS.find(b => id.startsWith('workday:' + b.tenant + ':'));
  if (known && wd) {
    const endpoint = workdayDetail(wd, known);
    if (!endpoint) return new Response('Invalid job', { status: 400, headers });
    try {
      const response = await fetch(endpoint, { cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(8000), headers: { Accept: 'application/json' } });
      if (!response.ok && response.status !== 404) throw new Error('Unavailable');
      if (response.ok && matchesWorkdayPosting(wd, known, await response.json())) {
        return redirectToEmployer(request, known.url, headers);
      }
      return html(he, back, 410, he ? 'המשרה אינה זמינה להגשה' : 'Posting unavailable', he ? 'חזרו למשרות דומות.' : 'Return to similar jobs.', headers);
    } catch {
      return html(he, back, 503, he ? 'לא הצלחנו לבדוק את המשרה' : 'Unable to verify posting', he ? 'אפשר לבדוק באתר המעסיק אם המשרה עדיין פתוחה.' : 'Check availability on the employer’s website.', headers, known.url);
    }
  }
  const comeet = known && id.startsWith('comeet:') ? ISRAEL_COMEET_BOARDS.find(b => id.startsWith(`comeet:${b.slug}:`)) : undefined;
  if (comeet) {
    try {
      const res = await fetch(comeetCareersUrl(comeet), { cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(8000), headers: { 'User-Agent': 'Mozilla/5.0 (compatible; CARVIO job index)' } });
      if (!res.ok) throw new Error('unavailable');
      const live = parseComeetJobs(comeet, await res.text()).jobs.find(j => j.id === id);
      if (live) return redirectToEmployer(request, live.url, headers);
      return html(he, back, 410, he ? 'המשרה כבר לא מופיעה באתר החברה' : 'This job is no longer listed by the employer', he ? 'אולי נסגרה. חזרו לתוצאות כדי לראות משרות דומות.' : 'It may have closed. Go back to the results for similar jobs.', headers);
    } catch { return html(he, back, 503, he ? 'לא הצלחנו לבדוק את המשרה כרגע' : 'We could not check this job right now', he ? 'נסו שוב בעוד רגע.' : 'Try again in a moment.', headers); }
  }
  const ashby = known && id.startsWith('ashby:') ? [...ISRAEL_ASHBY_BOARDS, ...ISRAEL_APPLY_ASHBY_BOARDS].find(b => id.startsWith(`ashby:${b.token}:`)) : undefined;
  if (ashby) {
    try {
      const res = await fetch(ashbyEndpoint(ashby), { cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(8000), headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error('unavailable');
      const live = parseAshbyJobs(ashby, await res.json()).find(j => j.id === id);
      if (live) return redirectToEmployer(request, live.url, headers);
      return html(he, back, 410, he ? 'המשרה כבר לא מופיעה באתר החברה' : 'This job is no longer listed by the employer', he ? 'אולי נסגרה. חזרו לתוצאות כדי לראות משרות דומות.' : 'It may have closed. Go back to the results for similar jobs.', headers);
    } catch { return html(he, back, 503, he ? 'לא הצלחנו לבדוק את המשרה כרגע' : 'We could not check this job right now', he ? 'נסו שוב בעוד רגע.' : 'Try again in a moment.', headers); }
  }
  const board = known && [...ISRAEL_JOB_BOARDS, ...ISRAEL_APPLY_PUBLIC_BOARDS].find(b => id.startsWith(`${b.provider}:${b.token}:`));
  if (!known || !board) return new Response('Invalid input', { status: 400, headers });
  try {
    const res = await fetch(publicBoardEndpoint(board), { cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(8000), headers: { Accept: 'application/json' } });
    if (!res.ok || !res.headers.get('content-type')?.includes('json')) throw new Error('unavailable');
    const live = normalizePublicBoardJobs(board, await res.json()).find(j => j.id === id);
    if (live) return redirectToEmployer(request, live.url, headers);
    return html(he, back, 410, he ? 'המשרה כבר לא מופיעה באתר החברה' : 'This job is no longer listed by the employer', he ? 'אולי נסגרה. חזרו לתוצאות כדי לראות משרות דומות.' : 'It may have closed. Go back to the results for similar jobs.', headers);
  } catch { return html(he, back, 503, he ? 'לא הצלחנו לבדוק את המשרה כרגע' : 'We could not check this job right now', he ? 'נסו שוב בעוד רגע.' : 'Try again in a moment.', headers); }
}
const esc = (s: string) => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
function html(he: boolean, back: string, status: number, title: string, note: string, headers: Record<string, string>, employerUrl?: string) {
  return new Response(`<!doctype html><html lang="${he ? 'he' : 'en'}" dir="${he ? 'rtl' : 'ltr'}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>CARVIO</title><main style="font-family:sans-serif;max-width:32rem;margin:3rem auto;padding:0 1rem"><h1>${esc(title)}</h1><p>${esc(note)}</p>${employerUrl ? `<p><a rel="noreferrer" href="${esc(employerUrl)}">${he ? 'בדיקה באתר המעסיק' : 'Check employer posting'}</a></p>` : ''}<a href="${esc(back)}">${he ? 'חזרה לתוצאות' : 'Back to results'}</a></main></html>`, { status, headers: { ...headers, 'Content-Type': 'text/html; charset=utf-8' } });
}
