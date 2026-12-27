type Query = Record<string, string | string[] | undefined>;
type Lang = 'he' | 'en';

export function indexedJobSearchReturn(query: Query, lang: Lang) {
  const bounded = (s: Query[string]) => typeof s === 'string' ? s.trim().slice(0, 80) : '';
  const role = bounded(query.fromSearch);
  const directory = query.from === 'directory';
  const hasContext = directory || query.from === 'find' || Boolean(role);
  const city = hasContext ? bounded(query.fromCity) : '';
  const since = query.fromSince === '24h' || query.fromSince === '7d' ? query.fromSince : '';
  const page = typeof query.fromPage === 'string' && /^[1-9]\d{0,4}$/.test(query.fromPage) ? query.fromPage : '';
  const fromQuery = { ...(directory ? { from: 'directory' } : query.from === 'find' ? { from: 'find' } : {}), ...(role ? { fromSearch: role } : {}), ...(city ? { fromCity: city } : {}), ...(hasContext && since ? { fromSince: since } : {}), ...(directory && page ? { fromPage: page } : {}), ...(directory && query.fromCountry === 'Israel' ? { fromCountry: 'Israel' } : {}) };
  const params = new URLSearchParams({lang, ...(role ? {q: role} : {}), ...(city ? {city} : {}), ...(since && hasContext ? {since} : {})});
  if (directory) {
    if (query.fromCountry === 'Israel') params.set('country','Israel');
    if (page) params.set('page',page);
    return { role, city, fromQuery, returnHref: `/israel-jobs?${params}#index-results` };
  }
  if (hasContext) {
    params.set('country','Israel');
    return { role, city, fromQuery, returnHref: `/find?${params}` };
  }
  return { role, city, fromQuery, returnHref: '' };
}
