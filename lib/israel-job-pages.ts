export const JOB_PAGE_SIZE = 50;

export function jobPageNumber(value: string | string[] | undefined) {
  if (typeof value !== 'string' || !/^[1-9]\d{0,5}$/.test(value)) return 1;
  return Number(value);
}

export function jobPageBounds(total: number, page: number) {
  const last = Math.max(1, Math.ceil(total / JOB_PAGE_SIZE));
  if (page > last) return null;
  const start = (page - 1) * JOB_PAGE_SIZE;
  return { start, end: Math.min(start + JOB_PAGE_SIZE, total), last };
}

export function professionPageHref(slug: string, lang: 'en' | 'he', page: number) {
  const params = new URLSearchParams();
  if (lang === 'en') params.set('lang', 'en');
  if (page > 1) params.set('page', String(page));
  const suffix = params.toString();
  return `/israel-jobs/${slug}${suffix ? '?' + suffix : ''}`;
}
