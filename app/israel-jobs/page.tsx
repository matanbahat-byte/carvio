import Link from 'next/link';
import type { Metadata } from 'next';
import { ProfessionDirectory } from '@/components/profession-directory';
import { JOBS_HUB, SEO_ORIGIN, jobsAlternates, jobsUrl, seoLanguage } from '@/lib/israel-jobs-seo';
import { professionBySlug } from '@/lib/israel-job-professions';
import { SEO_CITIES, SEO_CITY_PAGES, cityPagePath } from '@/lib/seo-city-paths';
import { ExternalLink, Briefcase, MapPin, ArrowLeft, Building2 } from 'lucide-react';
import { publicIsraelJobsIndex, publicJobInventoryCoverage } from '@/lib/public-israel-jobs-data';
import { searchPublicIsraelJobs, type IndexSince } from '@/lib/israel-jobs-index';
import { SaveIndexedJob } from '@/components/save-indexed-job';
import { FollowCompany } from '@/components/follow-company';
import { relatedReasonText } from '@/lib/role-concepts';
export const dynamic = 'force-dynamic';

type HubSearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({ searchParams }: { searchParams: HubSearchParams }): Promise<Metadata> {
  const params = await searchParams;
  const lang = seoLanguage(params.lang);
  const he = lang === 'he';
  const title = he ? 'משרות בישראל לפי תחום מקצועי | CARVIO' : 'Jobs in Israel by Profession | CARVIO';
  const description = he ? 'עיינו במשרות בישראל לפי תחום, או חפשו תפקיד ועיר. פתחו את המודעות באתרי המעסיקים.' : 'Browse jobs in Israel by profession or search by role and city. Open listings at the employer’s site.';
  const alternates = jobsAlternates(JOBS_HUB, lang);
  const filtered = !!(params.q || params.city || params.since === '24h' || params.since === '7d' || params.page);
  const shareImage = { url: `${SEO_ORIGIN}/carvio-og.png`, width: 1200, height: 630, alt: he ? 'CARVIO — חיפוש עבודה במקום אחד' : 'CARVIO — job search in one place' };
  return { title, description, ...(filtered ? { robots: { index: false, follow: true } } : { alternates }), openGraph: { title, description, url: alternates.canonical, siteName: 'CARVIO', type: 'website', locale: he ? 'he_IL' : 'en_US', images: [shareImage] }, twitter: { card: 'summary_large_image', title, description, images: [shareImage.url] } };
}

export default async function IsraelJobs({ searchParams }: { searchParams: HubSearchParams }) {
  const params = await searchParams;
  const value = (key: string) => (typeof params[key] === 'string' ? (params[key] as string).trim().slice(0, 80) : '');
  const language = seoLanguage(params.lang);
  const he = language === 'he';
  const t = (a: string, b: string) => (he ? a : b);
  const q = value('q'); const city = value('city');
  const country = value('country') === 'Israel' ? 'Israel' : '';
  const requestedPage = /^\d{1,5}$/.test(value('page')) ? Math.max(1, Number(value('page'))) : 1;
  const pageSize = 30;
  const since: IndexSince | undefined = value('since') === '24h' ? '24h' : value('since') === '7d' ? '7d' : undefined;
  const switchLanguage = he ? 'en' : 'he';
  const switchParams = new URLSearchParams({ ...(switchLanguage === 'en' ? { lang: 'en' } : {}), ...(q ? { q } : {}), ...(city ? { city } : {}), ...(since ? { since } : {}), ...(country ? { country } : {}), ...(requestedPage > 1 ? { page: String(requestedPage) } : {}) }).toString();
  const result = searchPublicIsraelJobs(publicIsraelJobsIndex, { role: q, city, limit: pageSize, offset: (requestedPage - 1) * pageSize, since });
  const pages = Math.max(1, Math.ceil(result.total / pageSize));
  const page = Math.min(requestedPage, pages);
  const detailContext = new URLSearchParams({
    lang: language, from: 'directory', ...(q ? { fromSearch: q } : {}), ...(city ? { fromCity: city } : {}),
    ...(country ? { fromCountry: country } : {}),
    ...(since ? { fromSince: since } : {}), ...(page > 1 ? { fromPage: String(page) } : {}),
  });
  const pageHref = (target: number) => `/israel-jobs?${new URLSearchParams({ lang: language, q, ...(city ? { city } : {}), ...(country ? { country } : {}), ...(since ? { since } : {}), page: String(target) })}#index-results`;
  const chip = (s: IndexSince | '', label: string) => <Link key={s} href={`/israel-jobs?${new URLSearchParams({ lang: language, ...(q ? { q } : {}), ...(city ? { city } : {}), ...(s ? { since: s } : {}), ...(country ? { country } : {}) })}`} aria-current={(since || '') === s ? 'true' : undefined} className={`rounded-full border px-3 py-2 text-sm font-bold ${(since || '') === s ? 'border-[#0f766e] bg-[#0f766e] text-white' : 'border-[#99f6e4] bg-white text-[#0f766e]'}`}>{label}</Link>;
  const dateLabel = (iso: string | null | undefined) => iso ? new Date(iso).toLocaleDateString(he ? 'he-IL' : 'en-GB', { timeZone: 'Asia/Jerusalem', day: 'numeric', month: 'short' }) : '';
  const updated = new Date(publicIsraelJobsIndex.generatedAt).toLocaleDateString(he ? 'he-IL' : 'en-GB', { timeZone: 'Asia/Jerusalem', day: 'numeric', month: 'long' });
  return <main lang={language} dir={he ? 'rtl' : 'ltr'} className="min-h-screen bg-[#f0faf7] px-4 py-6 text-[#18223c] sm:px-8">
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="flex flex-wrap justify-between gap-x-3">
      <Link href={`/find?${new URLSearchParams({ lang: language, ...(q ? { q } : {}), country: 'Israel', ...(city ? { city } : {}), ...(since ? { since } : {}) })}#find-results`} className="inline-flex items-center gap-2 text-sm font-bold text-[#0f766e]"><ArrowLeft size={16} className={he ? '' : 'rotate-180'} />{t('חזרה לחיפוש', 'Back to search')}</Link>
      <a href={switchParams ? `${JOBS_HUB}?${switchParams}` : jobsUrl(JOBS_HUB, switchLanguage)} lang={switchLanguage} hrefLang={switchLanguage} className="inline-flex min-h-11 items-center text-sm font-bold text-[#0f766e] underline underline-offset-4">{he ? 'English' : 'עברית'}</a>
      </div>
      <header>
        <h1 className="text-3xl font-black">{t('משרות פתוחות בחברות בישראל', 'Open jobs at companies in Israel')}</h1>
        <p className="mt-2 text-[#526b63]" data-public-inventory>{t(`${publicIsraelJobsIndex.jobs.length.toLocaleString('he-IL')} משרות מ־${publicIsraelJobsIndex.companyCount} חברות בסריקה האחרונה. עודכן `, `${publicIsraelJobsIndex.jobs.length.toLocaleString('en-GB')} jobs from ${publicIsraelJobsIndex.companyCount} companies in the latest refresh. Updated `)}<time dateTime={publicIsraelJobsIndex.generatedAt}>{updated}</time>.</p>
        {publicJobInventoryCoverage.carryForward > 0 && <p className="mt-1 text-sm text-[#526b63]">{t(`${publicJobInventoryCoverage.carryForward.toLocaleString('he-IL')} משרות מסריקות קודמות לא נכללות כי הלוחות שלהן לא נענו בסריקה האחרונה.`, `${publicJobInventoryCoverage.carryForward.toLocaleString('en-GB')} older listings are excluded because their boards did not respond in the latest refresh.`)}</p>}
      </header>
      <form action="/israel-jobs" method="GET" className="grid gap-3 rounded-2xl border border-white/90 bg-white p-4 sm:grid-cols-[1.5fr_1fr_auto]">
        <input type="hidden" name="lang" value={language} />
        {country && <input type="hidden" name="country" value={country} />}
        {since && <input type="hidden" name="since" value={since} />}
        <label className="grid gap-1 text-sm font-bold"><span>{t('תפקיד', 'Role')}</span><input name="q" defaultValue={q} maxLength={80} required placeholder={t('למשל: מנהל מוצר', 'e.g. Product Manager')} className="rounded-xl border-2 border-[#e6e8f3] bg-[#f0fdfa] px-3 py-3 font-normal" /></label>
        <label className="grid gap-1 text-sm font-bold"><span>{t('עיר (לא חובה)', 'City (optional)')}</span><input name="city" defaultValue={city} maxLength={80} placeholder={t('תל אביב', 'Tel Aviv')} className="rounded-xl border-2 border-[#e6e8f3] bg-[#f0fdfa] px-3 py-3 font-normal" /></label>
        <button type="submit" className="min-h-12 self-end rounded-xl bg-[#0f766e] px-6 font-extrabold text-white">{t('חיפוש', 'Search')}</button>
      </form>
      <div id="professions" className="scroll-mt-4"><ProfessionDirectory language={language} /></div>
      {SEO_CITY_PAGES.length > 0 && <section className="grid gap-2"><h2 className="text-sm font-black">{t('משרות לפי עיר', 'Jobs by city')}</h2><div className="flex flex-wrap gap-2">{SEO_CITY_PAGES.map(page => { const p = professionBySlug(page.slug); return p ? <a key={`${page.slug}-${page.city}`} data-city-page href={jobsUrl(cityPagePath(page), language)} className="inline-flex min-h-11 items-center rounded-full border border-[#99f6e4] bg-white px-3 text-xs font-bold text-[#0f766e]">{t(`${p.he} ב${SEO_CITIES[page.city].he}`, `${p.en} in ${SEO_CITIES[page.city].en}`)}</a> : null; })}</div></section>}
      <nav aria-label={t('סינון לפי עדכניות', 'Filter by freshness')} className="flex flex-wrap gap-2">{chip('', t('הכל', 'All'))}{chip('24h', t('24 שעות אחרונות', 'Last 24 hours'))}{chip('7d', t('7 ימים אחרונים', 'Last 7 days'))}<Link href={`/career-today?lang=${language}`} className="inline-flex min-h-11 items-center rounded-full border border-[#99f6e4] bg-white px-3 py-2 text-xs font-bold text-[#0f766e]">{t('הקריירה שלי היום', 'My Career Today')}</Link><Link href={`/israel-jobs/following?lang=${language}`} className="rounded-full border border-[#99f6e4] bg-white px-3 py-2 text-sm font-bold text-[#0f766e]">{t('חברות במעקב', 'Followed companies')}</Link></nav>
      <div id="index-results" className="scroll-mt-4">
      {(q || since) && <p role="status" data-match-count={result.total} data-company-count={result.companies} data-direct-count={result.directTotal} className="text-sm font-bold text-[#0f766e]">{result.total ? t(`נמצאו ${result.total} משרות ב־${result.companies} חברות`, `${result.total} jobs found at ${result.companies} companies`) : t('לא נמצאו משרות תואמות במאגר. נסו תפקיד קרוב או בלי עיר.', 'No matching jobs in the database. Try a related role or no city.')}</p>}
      </div>
      <ul className="grid gap-3">{result.jobs.map(job => <li key={job.id} data-indexed-job className="rounded-2xl border border-[#ccfbf1] bg-white p-4 shadow-sm sm:p-5">
        <h2 className="flex items-start gap-2 text-lg font-black"><Briefcase size={19} className="mt-1 shrink-0 text-[#0f766e]" /><Link href={`/israel-jobs/job/${encodeURIComponent(job.id)}?${detailContext}`} className="underline-offset-2 hover:underline"><bdi>{job.title}</bdi></Link>{job.direct ? <span data-direct-badge className="mt-1 shrink-0 rounded-full bg-[#e6fffb] px-2 py-0.5 text-xs font-bold text-[#0f766e] ring-1 ring-inset ring-[#99f6e4]">{t('התאמה ישירה', 'Direct match')}</span> : <span data-related-badge title={relatedReasonText(job.reason ?? null, language)} className="mt-1 shrink-0 rounded-full bg-[#fff9e8] px-2 py-0.5 text-xs font-bold text-[#6b5310]">{relatedReasonText(job.reason ?? null, language)}</span>}</h2>
        <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#526b63]"><span className="inline-flex items-center gap-1"><Building2 size={15} />{job.company}</span><span className="inline-flex items-center gap-1"><MapPin size={15} /><bdi>{job.location}</bdi></span></p>
        <p className="mt-1 text-xs text-[#526b63]" data-job-dates>{job.postedAt ? t(`פורסמה ${dateLabel(job.postedAt)}`, `Posted ${dateLabel(job.postedAt)}`) : job.firstSeenAt ? t(`נראתה לראשונה ${dateLabel(job.firstSeenAt)}`, `First seen ${dateLabel(job.firstSeenAt)}`) : t('תאריך פרסום לא ידוע', 'Posting date unknown')} · {t(`סריקת המאגר: ${dateLabel(publicIsraelJobsIndex.generatedAt)}`, `Index snapshot: ${dateLabel(publicIsraelJobsIndex.generatedAt)}`)}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <form action="/api/israel-jobs/open" method="POST" target="_blank" rel="noopener noreferrer"><input type="hidden" name="id" value={job.id} /><input type="hidden" name="q" value={q} /><input type="hidden" name="city" value={city} /><input type="hidden" name="lang" value={language} /><button type="submit" className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[#0f766e] px-4 py-2 text-sm font-bold text-white">{t('פתיחת המשרה באתר החברה', 'Open at the employer')}<ExternalLink size={14} aria-hidden="true" /></button></form>
          <SaveIndexedJob url={job.url} language={language} />
          <FollowCompany company={job.company} language={language} />
        </div>
      </li>)}</ul>
      {pages > 1 && <nav aria-label={t('עמודי תוצאות', 'Results pages')} className="flex flex-wrap items-center justify-center gap-3 text-sm">
        {page > 1 && <Link className="inline-flex min-h-11 items-center rounded-lg border border-teal-200 bg-white px-4 font-bold text-teal-800" href={pageHref(page - 1)}>{t('הקודם', 'Previous')}</Link>}
        <span aria-current="page">{t(`עמוד ${page} מתוך ${pages}`, `Page ${page} of ${pages}`)}</span>
        {page < pages && <Link className="inline-flex min-h-11 items-center rounded-lg border border-teal-200 bg-white px-4 font-bold text-teal-800" href={pageHref(page + 1)}>{t('הבא', 'Next')}</Link>}
      </nav>}
      <p className="text-xs text-[#526b63]">{t('המשרות נאספות מדפי הקריירה הציבוריים של החברות. לפני הפתיחה אנחנו בודקים שהמשרה עדיין מופיעה אצלן.', 'Jobs come from the companies\u2019 public career pages. Before opening one, we check that the employer still lists it.')}</p>
    </div>
  </main>;
}
