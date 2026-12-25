export const AUTH_SEARCH_RETURN = 'carvio.auth-search-return.v1';
const KEYS = ['lang', 'q', 'country', 'city', 'searchedAt'] as const;
export function cleanSearchReturn(path: unknown, now = Date.now()) {
  if (typeof path !== 'string' || !path.startsWith('/find?') || path.length > 1500) return null;
  const url = new URL(path, 'https://local.invalid');
  if (url.pathname !== '/find' || !url.searchParams.get('q')?.trim()) return null;
  const p=new URLSearchParams();
  for (const key of KEYS) {
    const value = url.searchParams.get(key);
    if (!value || value.length > 80) continue;
    if (key === 'lang' && !['en','he'].includes(value)) continue;
    if (key === 'searchedAt' && (!Number.isFinite(Date.parse(value)) || Date.parse(value)>now+30_000 || now-Date.parse(value)>3_600_000)) continue;
    p.set(key,value);
  }
  return p.has('q') ? `/find?${p}#find-indexed-heading` : null;
}
export function rememberSearchReturn(storage: Pick<Storage,'setItem'>, path: string, now=Date.now()) {
  const target=cleanSearchReturn(path,now);
  if(!target) return false;
  try { storage.setItem(AUTH_SEARCH_RETURN, JSON.stringify({ target, expires: now + 45*60_000 })); return true; } catch { return false; }
}
export function consumeSearchReturn(storage: Pick<Storage,'getItem'|'removeItem'>, now=Date.now()) {
  try {
    const raw=storage.getItem(AUTH_SEARCH_RETURN); storage.removeItem(AUTH_SEARCH_RETURN);
    if(!raw || raw.length>1700) return null;
    const data=JSON.parse(raw);
    return typeof data.expires==='number' && data.expires>=now && data.expires<=now+45*60_000 ? cleanSearchReturn(data.target,now) : null;
  } catch { return null; }
}
