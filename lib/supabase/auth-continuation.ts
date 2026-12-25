export type AuthFlow = 'alert-review' | 'search-return';

// Keep Auth's existing callback and PKCE exchange. Only fixed workflow/language values
// may influence continuation; never put draft contents, identity or session data here.
export const AUTH_FLOW_COOKIE = 'carvio_auth_flow';
export function authCallbackUrl(origin: string) {
  return new URL('/auth/callback', origin).toString();
}

export function authFlowMarker(language: 'he' | 'en', flow?: AuthFlow) {
  return flow === 'alert-review' || flow === 'search-return' ? `${flow}.${language}` : '';
}

export function readAuthFlowMarker(cookie: string | null): { flow: AuthFlow | null; lang: 'he' | 'en' | null } {
  const marker = cookie?.split(';').map(value => value.trim()).find(value => value.startsWith(`${AUTH_FLOW_COOKIE}=`))?.slice(AUTH_FLOW_COOKIE.length + 1);
  if (marker === 'alert-review.en' || marker === 'alert-review.he') return { flow: 'alert-review', lang: marker.endsWith('.en') ? 'en' : 'he' };
  if (marker === 'search-return.en' || marker === 'search-return.he') return { flow: 'search-return', lang: marker.endsWith('.en') ? 'en' : 'he' };
  return { flow: null, lang: null };
}

export function markBrowserAuthFlow(language: 'he' | 'en', flow?: AuthFlow) {
  const marker = authFlowMarker(language, flow);
  document.cookie = `${AUTH_FLOW_COOKIE}=${marker}; Path=/auth/callback; SameSite=Lax; Max-Age=${marker ? 2700 : 0}${location.protocol === 'https:' ? '; Secure' : ''}`;
}

export function authContinuation(flow: string | null, lang: string | null, result: 'connected' | 'failed' | 'unavailable') {
  if (flow === 'alert-review') return `/radar/preferences?${new URLSearchParams({ action: 'review', lang: lang === 'en' ? 'en' : 'he', auth: result })}`;
  if (flow === 'search-return') return `/auth/search-return?${new URLSearchParams({ lang: lang === 'en' ? 'en' : 'he', auth: result })}`;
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
