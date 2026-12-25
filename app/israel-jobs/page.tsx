import { HomeUXObserver } from "@/components/home-ux-observer";
import Link from 'next/link';
import type { Metadata } from 'next';
import { ProfessionDirectory } from '@/components/profession-directory';
import { JOBS_HUB, jobsAlternates, jobsUrl, seoLanguage } from '@/lib/israel-jobs-seo';
import { Briefcase, MapPin, ArrowLeft, Building2 } from 'lucide-react';
import { publicIsraelJobsIndex as israelJobsIndex } from '@/lib/israel-jobs-data';
import { searchIsraelJobs, type IndexSince } from '@/lib/israel-jobs-index';
import { SaveIndexedJob } from '@/components/save-indexed-job';
import { countEmployers, intakeJobs, trustworthyJobDate } from '@/lib/public-job-inventory';
import { FollowCompany } from '@/components/follow-company';
export const dynamic = 'force-dynamic';

type HubSearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({ searchParams }: { searchParams: HubSearchParams }): Promise<Metadata> {
  const params = await searchParams;
  const lang = seoLanguage(params.lang);
  const he = lang === 'he';
  const title = he ? 'משרות בישראל לפי תחום מקצועי | CARVIO' : 'Jobs in Israel by Profession | CARVIO';
  const description = he ? 'עיינו במשרות בישראל לפי תחום, או חפשו תפקיד ועיר. פתחו את המודעות באתרי המעסיקים.' : 'Browse jobs in Israel by profession or search by role and city. Open listings at the employer’s site.';
  const alternates = jobsAlternates(JOBS_HUB, lang);
  const filtered = !!(params.q || params.city || params.since === '24h' || params.since === '7d' || params.intake || params.browse);
  return { title, description, ...(filtered ? { robots: { index: false, follow: true } } : { alternates }), openGraph: { title, description, url: alternates.canonical, siteName: 'CARVIO', type: 'website' } };
}

export default async function IsraelJobs({ searchParams }: { searchParams: HubSearchParams }) {
  const params = await searchParams;
  const value = (key: string) => (typeof params[key] === 'string' ? (params[key] as string).trim().slice(0, 80) : '');
  const language = seoLanguage(params.lang);
  const he = language === 'he';
  const t = (a: string, b: string) => (he ? a : b);
  const q = value('q'); const city = value('city');
  const since: IndexSince | undefined = value('since') === '24h' ? '24h' : value('since') === '7d' ? '7d' : undefined;
  const intake = value('intake');
  const intakeRequested = Boolean(intake);
  const browseActive = value('browse') === 'active';
  const intakeCurrent = intake === israelJobsIndex.generatedAt ? intakeJobs(israelJobsIndex) : null;
  const curated = intakeRequested ? (intakeCurrent?.complete ? intakeCurrent.jobs : []) : browseActive ? israelJobsIndex.jobs : null;
  const switchLanguage = he ? 'en' : 'he';
  const switchParams = new URLSearchParams({ ...(switchLanguage === 'en' ? { lang: 'en' } : {}), ...(q ? { q } : {}), ...(city ? { city } : {}), ...(since ? { since } : {}), ...(intake ? { intake } : {}), ...(browseActive ? { browse: 'active' } : {}) }).toString();
  const result = curated && !q && !city ? { total: curated.length, companies: countEmployers(curated), jobs: curated.slice(0, 30).map(job => ({ ...job, direct: true as const })) } : searchIsraelJobs(israelJobsIndex, { role: q, city, limit: 30, since });
  const chip = (s: IndexSince | '', label: string) => <Link key={s} href={`/israel-jobs?${new URLSearchParams({ lang: language, ...(q ? { q } : {}), ...(city ? { city } : {}), ...(s ? { since: s } : {}) })}`} aria-current={(since || '') === s ? 'true' : undefined} className={`rounded-full border px-3 py-2 text-sm font-bold ${(since || '') === s ? 'border-[#0f766e] bg-[#0f766e] text-white' : 'border-[#99f6e4] bg-white text-[#0f766e]'}`}>{label}</Link>;
  const dateLabel = (iso: string | null | undefined) => iso ? new Date(iso).toLocaleDateString(he ? 'he-IL' : 'en-GB', { timeZone: 'Asia/Jerusalem', day: 'numeric', month: 'short' }) : '';
  const updated = new Date(israelJobsIndex.generatedAt).toLocaleDateString(he ? 'he-IL' : 'en-GB', { timeZone: 'Asia/Jerusalem', day: 'numeric', month: 'long' });
  return <main lang={language} dir={he ? 'rtl' : 'ltr'} className="min-h-screen bg-[#f0faf7] px-4 py-6 text-[#18223c] sm:px-8">
    <HomeUXObserver surface="directory" />
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="flex flex-wrap justify-between gap-x-3">
      <Link href={`/find?${new URLSearchParams({ lang: language, ...(q ? { q } : {}), country: 'Israel', ...(city ? { city } : {}) })}`} className="inline-flex items-center gap-2 text-sm font-bold text-[#0f766e]"><ArrowLeft size={16} className={he ? '' : 'rotate-180'} />{t('חזרה לחיפוש', 'Back to search')}</Link>
      <a href={switchParams ? `${JOBS_HUB}?${switchParams}` : jobsUrl(JOBS_HUB, switchLanguage)} lang={switchLanguage} hrefLang={switchLanguage} className="inline-flex min-h-11 items-center text-sm font-bold text-[#0f766e] underline underline-offset-4">{he ? 'English' : 'עברית'}</a>
      </div>
      <header>
        <h1 className="text-3xl font-black">{intakeRequested ? t('משרות שנוספו למאגר', 'Jobs added to the index') : t('משרות פתוחות בחברות בישראל', 'Open jobs at companies in Israel')}</h1>
        <p className="mt-2 text-[#526b63]">{israelJobsIndex.jobs.length > 0 ? t(`${israelJobsIndex.jobs.length.toLocaleString('he-IL')} משרות מ־${israelJobsIndex.companyCount} חברות, ישירות מאתרי הקריירה שלהן. עודכן ${updated}.`, `${israelJobsIndex.jobs.length.toLocaleString('en-GB')} jobs from ${israelJobsIndex.companyCount} companies, straight from their career sites. Verified in the snapshot dated ${updated}.`) : t('הספירה אינה זמינה כרגע.', 'The inventory count is not available right now.')}</p>
        {intakeRequested && <p className="mt-2 text-sm" data-intake-snapshot>{intakeCurrent?.complete ? t('קליטה ב־24 שעות לפני העדכון האחרון, לא תאריך פרסום.', 'Added in the 24 hours before the last scan, not the posting date.') : t('הסריקה שהקישור הפנה אליה אינה זמינה. אפשר לעיין במאגר המעודכן.', 'That snapshot is not available. You can browse the current index.')} {!intakeCurrent?.complete && <Link href={`/israel-jobs?lang=${language}&browse=active`} className="underline">{t('למשרות במאגר', 'Browse current listings')}</Link>}</p>}
      </header>
      <form action="/israel-jobs" method="GET" className="grid gap-3 rounded-2xl border border-white/90 bg-white p-4 sm:grid-cols-[1.5fr_1fr_auto]">
        <input type="hidden" name="lang" value={language} />
        <label className="grid gap-1 text-sm font-bold"><span>{t('תפקיד', 'Role')}</span><input name="q" defaultValue={q} maxLength={80} required placeholder={t('למשל: מנהל מוצר', 'e.g. Product Manager')} className="rounded-xl border-2 border-[#e6e8f3] bg-[#f0fdfa] px-3 py-3 font-normal" /></label>
        <label className="grid gap-1 text-sm font-bold"><span>{t('עיר (לא חובה)', 'City (optional)')}</span><input name="city" defaultValue={city} maxLength={80} placeholder={t('תל אביב', 'Tel Aviv')} className="rounded-xl border-2 border-[#e6e8f3] bg-[#f0fdfa] px-3 py-3 font-normal" /></label>
        <button type="submit" className="min-h-12 self-end rounded-xl bg-[#0f766e] px-6 font-extrabold text-white">{t('חיפוש', 'Search')}</button>
      </form>
      <div id="professions" className="scroll-mt-4"><ProfessionDirectory language={language} /></div>
      <nav aria-label={t('סינון לפי עדכניות', 'Filter by freshness')} className="flex flex-wrap gap-2">{chip('', t('הכל', 'All'))}{chip('24h', t('24 שעות אחרונות', 'Last 24 hours'))}{chip('7d', t('7 ימים אחרונים', 'Last 7 days'))}<Link href={`/career-today?lang=${language}`} className="inline-flex min-h-11 items-center rounded-full border border-[#99f6e4] bg-white px-3 py-2 text-xs font-bold text-[#0f766e]">{t('הקריירה שלי היום', 'My Career Today')}</Link><Link href={`/israel-jobs/following?lang=${language}`} className="rounded-full border border-[#99f6e4] bg-white px-3 py-2 text-sm font-bold text-[#0f766e]">{t('חברות במעקב', 'Followed companies')}</Link></nav>
      {(q || since || browseActive || (intakeRequested && intakeCurrent?.complete)) && <p role="status" className="text-sm font-bold text-[#0f766e]">{result.total ? t(`נמצאו ${result.total} משרות ב־${result.companies} חברות`, `${result.total} jobs found at ${result.companies} companies`) : t('לא נמצאו משרות תואמות במאגר. נסו תפקיד קרוב או בלי עיר.', 'No matching jobs in the database. Try a related role or no city.')}</p>}
      <ul className="grid gap-3">{result.jobs.map(job => { const date = trustworthyJobDate(job, israelJobsIndex.generatedAt); return <li key={job.id} data-indexed-job className="rounded-2xl border border-[#ccfbf1] bg-white p-4 shadow-sm sm:p-5">
        <h2 className="flex items-start gap-2 text-lg font-black"><Briefcase size={19} className="mt-1 shrink-0 text-[#0f766e]" /><Link href={`/israel-jobs/job/${encodeURIComponent(job.id)}?lang=${language}`} className="underline-offset-2 hover:underline" data-ux-action="job_open_browse"><bdi>{job.title}</bdi></Link>{!job.direct && <span data-related-badge className="mt-1 shrink-0 rounded-full bg-[#fff9e8] px-2 py-0.5 text-xs font-bold text-[#6b5310]">{t('תפקיד קרוב', 'Related role')}</span>}</h2>
        <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#526b63]"><span className="inline-flex items-center gap-1"><Building2 size={15} />{job.company}</span><span className="inline-flex items-center gap-1"><MapPin size={15} /><bdi>{job.location}</bdi></span></p>
        {date && <p className="mt-1 text-xs text-[#526b63]" data-job-dates>{date.kind === 'posted' ? t('פורסמה ', 'Posted ') : t('נוספה למאגר ', 'Added to the index ')}<time dateTime={date.iso}>{dateLabel(date.iso)}</time></p>}
        <div className="mt-3 flex flex-wrap gap-2">
          <form action="/api/israel-jobs/open" method="POST"><input type="hidden" name="id" value={job.id} /><input type="hidden" name="q" value={q} /><input type="hidden" name="city" value={city} /><input type="hidden" name="lang" value={language} /><button type="submit" className="inline-flex min-h-11 items-center rounded-xl bg-[#0f766e] px-4 py-2 text-sm font-bold text-white">{t('פתיחת המשרה באתר החברה', 'Open at the employer')}</button></form>
          <SaveIndexedJob url={job.url} language={language} />
          <FollowCompany company={job.company} language={language} />
        </div>
      </li>; })}</ul>
      <p className="text-xs text-[#526b63]">{t('המשרות נאספות מדפי הקריירה הציבוריים של החברות. לפני הפתיחה אנחנו בודקים שהמשרה עדיין מופיעה אצלן.', 'Jobs come from the companies\u2019 public career pages. Before opening one, we check that the employer still lists it.')}</p>
    </div>
  </main>;
}
