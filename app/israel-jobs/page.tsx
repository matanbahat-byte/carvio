import Link from 'next/link';
import { Briefcase, MapPin, ArrowLeft, Building2 } from 'lucide-react';
import { israelJobsIndex } from '@/lib/israel-jobs-data';
import { searchIsraelJobs, jobsForCompanies, type IndexSince } from '@/lib/israel-jobs-index';
import { PhaseOneIndexedSave } from '@/components/phase1-indexed-save';
import { IndexedSaveProvider, IndexedSaveStatus } from '@/components/indexed-save-flow';
import { phase1Availability } from '@/lib/phase1-index-availability';
import { phase1AccountSaveEnabled } from '@/lib/phase1-environment';
import { FollowCompany } from '@/components/follow-company';
export const dynamic = 'force-dynamic';

export default async function IsraelJobs({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const value = (key: string) => (typeof params[key] === 'string' ? (params[key] as string).trim().slice(0, 80) : '');
  const language = value('lang') === 'en' ? 'en' : 'he';
  const he = language === 'he';
  const t = (a: string, b: string) => (he ? a : b);
  const q = value('q'); const city = value('city'); const company = value('company');
  const since: IndexSince | undefined = value('since') === '24h' ? '24h' : value('since') === '7d' ? '7d' : undefined;
  const availability = phase1Availability();
  const companyJobs = company ? jobsForCompanies(israelJobsIndex, [company], null, 200).jobs.filter(job=>availability.get(job.id)!=='not-published') : null;
  const result = companyJobs ? { jobs:companyJobs.map(job=>({...job,direct:true})), total:companyJobs.length, companies:Number(!!companyJobs.length) } : searchIsraelJobs(israelJobsIndex, { role: q, city, limit: 30, since, availabilityById:availability });
  const chip = (s: IndexSince | '', label: string) => <Link key={s} href={`/israel-jobs?${new URLSearchParams({ lang: language, ...(q ? { q } : {}), ...(city ? { city } : {}), ...(s ? { since: s } : {}) })}`} aria-current={(since || '') === s ? 'true' : undefined} className={`rounded-full border px-3 py-2 text-sm font-bold ${(since || '') === s ? 'border-[#0f766e] bg-[#0f766e] text-white' : 'border-[#99f6e4] bg-white text-[#0f766e]'}`}>{label}</Link>;
  const dateLabel = (iso: string | null | undefined) => iso ? new Date(iso).toLocaleDateString(he ? 'he-IL' : 'en-GB', { timeZone: 'Asia/Jerusalem', day: 'numeric', month: 'short' }) : '';
  const updated = new Date(israelJobsIndex.generatedAt).toLocaleDateString(he ? 'he-IL' : 'en-GB', { timeZone: 'Asia/Jerusalem', day: 'numeric', month: 'long' });
  return <IndexedSaveProvider language={language} enabled={phase1AccountSaveEnabled()}><main lang={language} dir={he ? 'rtl' : 'ltr'} className="min-h-screen bg-[#f0faf7] px-4 py-6 text-[#18223c] sm:px-8">
    <div className="mx-auto max-w-4xl space-y-5">
      <Link href={`/find?${new URLSearchParams({ lang: language, ...(q ? { q } : {}), country: 'Israel', ...(city ? { city } : {}) })}`} className="inline-flex items-center gap-2 text-sm font-bold text-[#0f766e]"><ArrowLeft size={16} className={he ? '' : 'rotate-180'} />{t('חזרה לחיפוש', 'Back to search')}</Link>
      <header>
        <h1 className="text-3xl font-black">{company ? <bdi>{company}</bdi> : t('משרות פתוחות בחברות בישראל', 'Open jobs at companies in Israel')}</h1>
        <p className="mt-2 text-[#526b63]">{t(`${israelJobsIndex.jobs.length.toLocaleString('he-IL')} משרות מ־${israelJobsIndex.companyCount} חברות, ישירות מאתרי הקריירה שלהן. עודכן ${updated}.`, `${israelJobsIndex.jobs.length.toLocaleString('en-GB')} jobs from ${israelJobsIndex.companyCount} companies, straight from their career sites. Updated ${updated}.`)}</p>
      </header>
      <form action="/israel-jobs" method="GET" className="grid gap-3 rounded-2xl border border-white/90 bg-white p-4 sm:grid-cols-[1.5fr_1fr_auto]">
        <input type="hidden" name="lang" value={language} />
        <label className="grid gap-1 text-sm font-bold"><span>{t('תפקיד', 'Role')}</span><input name="q" defaultValue={q} maxLength={80} required placeholder={t('למשל: מנהל מוצר', 'e.g. Product Manager')} className="rounded-xl border-2 border-[#e6e8f3] bg-[#f0fdfa] px-3 py-3 font-normal" /></label>
        <label className="grid gap-1 text-sm font-bold"><span>{t('עיר (לא חובה)', 'City (optional)')}</span><input name="city" defaultValue={city} maxLength={80} placeholder={t('תל אביב', 'Tel Aviv')} className="rounded-xl border-2 border-[#e6e8f3] bg-[#f0fdfa] px-3 py-3 font-normal" /></label>
        <button type="submit" className="min-h-12 self-end rounded-xl bg-[#0f766e] px-6 font-extrabold text-white">{t('חיפוש', 'Search')}</button>
      </form>
      <nav aria-label={t('סינון לפי עדכניות', 'Filter by freshness')} className="flex flex-wrap gap-2">{chip('', t('הכל', 'All'))}{chip('24h', t('24 שעות אחרונות', 'Last 24 hours'))}{chip('7d', t('7 ימים אחרונים', 'Last 7 days'))}<Link href={`/career-today?lang=${language}`} className="inline-flex min-h-11 items-center rounded-full border border-[#99f6e4] bg-white px-3 py-2 text-xs font-bold text-[#0f766e]">{t('הקריירה שלי היום', 'My Career Today')}</Link><Link href={`/israel-jobs/following?lang=${language}`} className="rounded-full border border-[#99f6e4] bg-white px-3 py-2 text-sm font-bold text-[#0f766e]">{t('חברות במעקב', 'Followed companies')}</Link></nav>
      {(q || since || company) && <p role="status" className="text-sm font-bold text-[#0f766e]">{result.total ? t(`נמצאו ${result.total} משרות ב־${result.companies} חברות`, `${result.total} jobs found at ${result.companies} companies`) : t('לא נמצאו משרות תואמות במאגר. נסו תפקיד קרוב או בלי עיר.', 'No matching jobs in the database. Try a related role or no city.')}</p>}
      <IndexedSaveStatus language={language} />
      <ul className="grid gap-3">{result.jobs.map(job => <li key={job.id} data-indexed-job className="rounded-2xl border border-[#ccfbf1] bg-white p-4 shadow-sm sm:p-5">
        <h2 className="flex items-start gap-2 text-lg font-black"><Briefcase size={19} className="mt-1 shrink-0 text-[#0f766e]" /><Link href={`/israel-jobs/job/${encodeURIComponent(job.id)}?lang=${language}`} className="underline-offset-2 hover:underline"><bdi>{job.title}</bdi></Link>{!job.direct && <span data-related-badge className="mt-1 shrink-0 rounded-full bg-[#fff9e8] px-2 py-0.5 text-xs font-bold text-[#6b5310]">{t('תפקיד קרוב', 'Related role')}</span>}</h2>
        <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#526b63]"><span className="inline-flex items-center gap-1"><Building2 size={15} />{job.company}</span><span className="inline-flex items-center gap-1"><MapPin size={15} /><bdi>{job.location}</bdi></span></p>
        <p className="mt-1 text-xs text-[#526b63]" data-job-dates>{job.postedAt ? t(`פורסמה ${dateLabel(job.postedAt)}`, `Posted ${dateLabel(job.postedAt)}`) : job.firstSeenAt ? t(`נראתה לראשונה ${dateLabel(job.firstSeenAt)}`, `First seen ${dateLabel(job.firstSeenAt)}`) : t('תאריך פרסום לא ידוע', 'Posting date unknown')} · {t(`המאגר עודכן ${dateLabel(israelJobsIndex.generatedAt)}`, `Index updated ${dateLabel(israelJobsIndex.generatedAt)}`)}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <form action="/api/israel-jobs/open" method="POST"><input type="hidden" name="id" value={job.id} /><input type="hidden" name="q" value={q} /><input type="hidden" name="city" value={city} /><input type="hidden" name="lang" value={language} /><button type="submit" className="inline-flex min-h-11 items-center rounded-xl bg-[#0f766e] px-4 py-2 text-sm font-bold text-white">{t('פתיחת המשרה באתר החברה', 'Open at the employer')}</button></form>
          <PhaseOneIndexedSave jobId={job.id} url={job.url} role={job.title} company={job.company} location={job.location} language={language} />
          <FollowCompany company={job.company} language={language} />
        </div>
      </li>)}</ul>
      <p className="text-xs text-[#526b63]">{t('המשרות נאספות מדפי הקריירה הציבוריים של החברות. לפני הפתיחה אנחנו בודקים שהמשרה עדיין מופיעה אצלן.', 'Jobs come from the companies\u2019 public career pages. Before opening one, we check that the employer still lists it.')}</p>
    </div>
  </main></IndexedSaveProvider>;
}
