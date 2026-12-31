import { emitSignupStarted, flushSignupStarted } from "../signup-intent.ts";

export type AuthFlow = 'alert-review' | 'search-return' | 'capture-return';

// Keep Auth's existing callback and PKCE exchange. Only fixed workflow/language values
// and a whitelisted public return path may influence continuation; never put draft
// contents, identity or session data here.
export const AUTH_FLOW_COOKIE = 'carvio_auth_flow';
export function authCallbackUrl(origin: string) {
  return new URL('/auth/callback', origin).toString();
}

/** A public page a signed-out visitor may be sent back to. Never an arbitrary URL. */
export function safeAuthReturnPath(value: string | null | undefined): string | null {
  if (!value || value.length > 400) return null;
  let url: URL;
  try { url = new URL(value, 'https://carvio.invalid'); } catch { return null; }
  if (url.origin !== 'https://carvio.invalid') return null;
  const isJob = /^\/israel-jobs\/job\/[\w.:%-]{1,220}$/.test(url.pathname);
  if (!isJob && url.pathname !== '/find' && url.pathname !== '/israel-jobs') return null;
  const safe = new URL(url.pathname, 'https://carvio.invalid');
  for (const key of ['lang', 'q', 'country', 'city', 'since', 'page', 'from', 'fromSearch', 'fromCity', 'fromCountry', 'fromSince', 'fromPage']) {
    const item = url.searchParams.get(key);
    if (item && item.length <= 160) safe.searchParams.set(key, item);
  }
  return safe.pathname + safe.search;
}

/** Carry the public page a visitor came from into the workspace entry that may lock it. */
export function withAuthReturn(target: string, back: string) {
  const url = new URL(target, 'https://carvio.invalid');
  const safe = safeAuthReturnPath(back);
  if (safe) url.searchParams.set('return', safe);
  return url.pathname + url.search;
}

export function authFlowMarker(language: 'he' | 'en', flow?: AuthFlow, returnPath?: string | null) {
  if (flow === 'alert-review') return `alert-review.${language}`;
  const target = safeAuthReturnPath(returnPath);
  // capture-return always lands on the workspace: a save was requested before sign-in and has to finish there.
  if (flow === 'capture-return') return `capture-return.${language}${target ? `.${encodeURIComponent(target)}` : ''}`;
  return flow === 'search-return' && target ? `search-return.${language}.${encodeURIComponent(target)}` : '';
}

export function readAuthFlowMarker(cookie: string | null): { flow: AuthFlow | null; lang: 'he' | 'en' | null; returnPath: string | null } {
  const marker = cookie?.split(';').map(value => value.trim()).find(value => value.startsWith(`${AUTH_FLOW_COOKIE}=`))?.slice(AUTH_FLOW_COOKIE.length + 1);
  if (marker === 'alert-review.en' || marker === 'alert-review.he') return { flow: 'alert-review', lang: marker.endsWith('.en') ? 'en' : 'he', returnPath: null };
  if (marker && (marker.startsWith('search-return.') || marker.startsWith('capture-return.'))) {
    const parts = marker.split('.');
    const flow: AuthFlow = parts[0] === 'capture-return' ? 'capture-return' : 'search-return';
    const lang = parts[1] === 'en' ? 'en' : 'he';
    let decoded = '';
    try { decoded = decodeURIComponent(parts.slice(2).join('.')); } catch { decoded = ''; }
    const target = safeAuthReturnPath(decoded);
    if (flow === 'capture-return') return { flow, lang, returnPath: target };
    if (target) return { flow, lang, returnPath: target };
  }
  return { flow: null, lang: null, returnPath: null };
}

export function markBrowserAuthFlow(language: 'he' | 'en', flow?: AuthFlow, returnPath?: string | null) {
  const marker = authFlowMarker(language, flow, returnPath);
  document.cookie = `${AUTH_FLOW_COOKIE}=${marker}; Path=/auth/callback; SameSite=Lax; Max-Age=${marker ? 2700 : 0}${location.protocol === 'https:' ? '; Secure' : ''}`;
  // Every sign-in start goes through here, right before the browser leaves for the identity
  // provider or the magic link is requested, so this is where the intent is recorded. Signed-in
  // account switching lands here too; the guest queue drops it, because it only collects guests.
  emitSignupStarted(flow ? `auth_flow_${flow}` : 'auth_flow');
  flushSignupStarted();
}

export function authContinuation(flow: string | null, lang: string | null, result: 'connected' | 'failed' | 'unavailable', returnPath?: string | null) {
  if (flow === 'alert-review') return `/radar/preferences?${new URLSearchParams({ action: 'review', lang: lang === 'en' ? 'en' : 'he', auth: result })}`;
  // The pending save is committed by the workspace, so a signed-in visitor lands there and not on the search page.
  if (flow === 'capture-return') {
    const params = new URLSearchParams({ workspace: '1', captureReview: '1', lang: lang === 'en' ? 'en' : 'he', auth: result === 'connected' ? 'connected' : result });
    const back = safeAuthReturnPath(returnPath);
    if (back) params.set('return', back);
    return `/?${params}`;
  }
  const target = flow === 'search-return' ? safeAuthReturnPath(returnPath) : null;
  if (target) {
    const url = new URL(target, 'https://carvio.invalid');
    url.searchParams.set('auth', result === 'connected' ? 'connected' : result);
    return url.pathname + url.search;
  }
  return result === 'connected' ? '/?workspace=1&cloud=connected' : `/?auth=${result}`;
}

export function isEmbeddedAuthBrowser(ua: string) {
  return /Instagram|WhatsApp|LinkedInApp|\bLinkedIn\/|FBAN|FBAV|;\s*wv\)/i.test(ua);
}

export function publicAuthStartUrl(href: string) {
  const url = new URL(href);
  const allowed = url.pathname === '/find' || /^\/israel-jobs\/job\/[\w.:%-]{1,220}$/.test(url.pathname);
  const safe = new URL(allowed ? url.pathname : '/', url.origin);
  for (const key of ['lang', 'q', 'country', 'city', 'fromSearch', 'fromCity']) {
    if (key !== 'lang' && !allowed) continue;
    const value = url.searchParams.get(key);
    if (value && value.length <= 120) safe.searchParams.set(key, value);
  }
  return safe.toString();
}
