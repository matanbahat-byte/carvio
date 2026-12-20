export const SEARCH_FIRST_PAGE = 3;
export const SEARCH_PAGE_SIZE = 6;
export const SEARCH_MAX_VISIBLE = 120;
export const SEARCH_UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'] as const;
export type SearchCampaign = Partial<Record<typeof SEARCH_UTM_KEYS[number], string>>;
export type PublicSearchContext = { language: 'en' | 'he'; q: string; country: string; city: string; posted: '' | '24h' | '7d'; show: number; searchedAt?: string; seniority?:string; experience?: string; workMode?: string; campaign?: SearchCampaign };
export const boundedPublicText = (v: unknown, max = 80) => typeof v === 'string' ? v.trim().slice(0, max) : '';
export function parseSearchVisible(v: unknown) {
  const value = boundedPublicText(v, 8);
  return /^\d{1,4}$/.test(value) ? Math.max(SEARCH_FIRST_PAGE, Math.min(SEARCH_MAX_VISIBLE, Number(value))) : SEARCH_FIRST_PAGE;
}
export const parseSearchPosted = (v: unknown): PublicSearchContext['posted'] => v === '24h' || v === '7d' ? v : '';
export function searchCampaign(input: Record<string, unknown>): SearchCampaign {
  return Object.fromEntries(SEARCH_UTM_KEYS.flatMap(k => { const v = boundedPublicText(input[k], 120); return v ? [[k, v]] : []; }));
}
export const searchJobAnchor = (id: string) => `job-${encodeURIComponent(id)}`;
export function publicSearchUrl(c: PublicSearchContext, o?: { shared?: boolean; focusJob?: string }) {
  const p = new URLSearchParams({ lang: c.language });
  for (const k of ['q','country','city','posted','seniority','experience','workMode'] as const) { if(c[k]) p.set(k,c[k]); }
  if (o?.shared) { p.set('utm_source','share'); p.set('utm_medium','public_search'); }
  else {
    if (c.show > SEARCH_FIRST_PAGE) p.set('show', String(c.show));
    if (c.searchedAt) p.set('searchedAt', c.searchedAt);
    for (const k of SEARCH_UTM_KEYS) { if(c.campaign?.[k]) p.set(k,c.campaign[k]); }
  }
  if(o?.focusJob) p.set('focusJob',o.focusJob);
  return `/find?${p}`;
}
