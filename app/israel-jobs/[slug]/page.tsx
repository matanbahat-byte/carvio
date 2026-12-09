import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { Briefcase, Building2, MapPin } from 'lucide-react';
import { israelJobsIndex } from '@/lib/israel-jobs-data';
import { searchIsraelJobs } from '@/lib/israel-jobs-index';
import { ISRAEL_PROFESSIONS, professionBySlug } from '@/lib/israel-job-professions';
import { SaveIndexedJob } from '@/components/save-indexed-job';
import { FollowCompany } from '@/components/follow-company';

const BASE = 'https://carvio-pi.vercel.app';
// Pages read the committed snapshot only (no external calls, no database).
export const dynamicParams = false;
export function generateStaticParams() { return ISRAEL_PROFESSIONS.map(p => ({ slug: p.slug })); }
const langOf = (v: string | string[] | undefined) => (v === 'en' ? 'en' : 'he');

export async function generateMetadata({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }): Promise<Metadata> {
  const { slug } = await params; const p = professionBySlug(slug); if (!p) return {};
  const he = langOf((await searchParams).lang) === 'he';
  const n = searchIsraelJobs(israelJobsIndex, { role: p.role, limit: 1, exact: true }).total;
  const title = he ? `משרות ${p.he} בישראל | CARVIO` : `${p.en} jobs in Israel | CARVIO`;
  const description = he ? `${n} משרות ${p.he} פתוחות, ישירות מאתרי הקריירה של החברות בישראל. חינם, בלי הרשמה.` : `${n} open ${p.en} jobs straight from Israeli company career pages. Free, no sign-up.`;
  const url = `${BASE}/israel-jobs/${slug}`;
  return { title, description, alternates: { canonical: he ? url : `${url}?lang=en`, languages: { he: url, en: `${url}?lang=en` } }, openGraph: { title, description, url: he ? url : `${url}?lang=en`, siteName: 'CARVIO', type: 'website', locale: he ? 'he_IL' : 'en_US' }, twitter: { card: 'summary', title, description } };
}

export default async function ProfessionJobs({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { slug } = await params; const p = professionBySlug(slug); if (!p) notFound();
  const language = langOf((await searchParams).lang); const he = language === 'he';
  const t = (a: string, b: string) => (he ? a : b);
  const result = searchIsraelJobs(israelJobsIndex, { role: p.role, limit: 50, exact: true });
  const updated = new Date(israelJobsIndex.generatedAt).toLocaleDateString(he ? 'he-IL' : 'en-GB', { timeZone: 'Asia/Jerusalem', day: 'numeric', month: 'long' });
  const date = (iso: string | null | undefined) => iso ? new Date(iso).toLocaleDateString(he ? 'he-IL' : 'en-GB', { timeZone: 'Asia/Jerusalem', day: 'numeric', month: 'short' }) : '';
  const shareUrl = `${BASE}/israel-jobs/${slug}${he ? '' : '?lang=en'}`;
  return <main lang={language} dir={he ? 'rtl' : 'ltr'} className="min-h-screen bg-[#f0faf7] px-4 py-6 text-[#18223c] sm:px-8">
    <div className="mx-auto max-w-4xl space-y-5">
      <nav className="flex flex-wrap items-center justify-between gap-2 text-sm font-bold text-[#0f766e]"><Link href={`/israel-jobs?lang=${language}`}>CARVIO · {t('כל המשרות', 'All jobs')}</Link><Link href={`/israel-jobs/${slug}?lang=${he ? 'en' : 'he'}`}>{he ? 'English' : 'עברית'}</Link></nav>
      <header>
        <h1 className="text-3xl font-black">{t(`משרות ${p.he} בישראל`, `${p.en} jobs in Israel`)}</h1>
        <p className="mt-2 text-[#526b63]">{t(`${result.total} משרות פתוחות ב־${result.companies} חברות, ישירות מאתרי הקריירה שלהן. עודכן ${updated}.`, `${result.total} open jobs at ${result.companies} companies, straight from their career pages. Updated ${updated}.`)}</p>
      </header>
      {result.jobs.length === 0 ? <p role="status" className="rounded-2xl bg-white p-4 text-sm">{t('אין כרגע משרות פתוחות במאגר לתחום הזה. נסו חיפוש חופשי.', 'No open jobs in the database for this field right now. Try a free search.')} <Link className="font-bold text-[#0f766e]" href={`/israel-jobs?lang=${language}`}>{t('לחיפוש', 'Search')}</Link></p> : null}
      <ul className="grid gap-3">{result.jobs.map(job => <li key={job.id} data-indexed-job className="rounded-2xl border border-[#ccfbf1] bg-white p-4 shadow-sm sm:p-5">
        <h2 className="flex items-start gap-2 text-lg font-black"><Briefcase size={19} className="mt-1 shrink-0 text-[#0f766e]" /><Link href={`/israel-jobs/job/${encodeURIComponent(job.id)}?lang=${language}`} className="underline-offset-2 hover:underline"><bdi>{job.title}</bdi></Link></h2>
        <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#526b63]"><span className="inline-flex items-center gap-1"><Building2 size={15} />{job.company}</span><span className="inline-flex items-center gap-1"><MapPin size={15} /><bdi>{job.location}</bdi></span></p>
        <p className="mt-1 text-xs text-[#526b63]">{job.postedAt ? t(`פורסמה ${date(job.postedAt)}`, `Posted ${date(job.postedAt)}`) : job.firstSeenAt ? t(`נראתה לראשונה ${date(job.firstSeenAt)}`, `First seen ${date(job.firstSeenAt)}`) : t('תאריך פרסום לא ידוע', 'Posting date unknown')} · {t(`אומתה ${updated}`, `Verified ${updated}`)}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <form action="/api/israel-jobs/open" method="POST"><input type="hidden" name="id" value={job.id} /><input type="hidden" name="q" value={p.role} /><input type="hidden" name="city" value="" /><input type="hidden" name="lang" value={language} /><button type="submit" className="min-h-11 rounded-xl bg-[#0f766e] px-4 text-sm font-extrabold text-white">{t('פתיחה באתר החברה', 'Open at the employer')}</button></form>
          <SaveIndexedJob url={job.url} language={language} />
          <FollowCompany company={job.company} language={language} />
        </div>
      </li>)}</ul>
      <section className="rounded-2xl bg-white p-4 text-sm"><h2 className="font-black">{t('שיתוף', 'Share')}</h2>
        <div className="mt-2 flex flex-wrap gap-2">
          <a className="rounded-lg border border-[#99f6e4] px-3 py-2 font-bold text-[#0f766e]" rel="noopener noreferrer" target="_blank" href={`https://wa.me/?text=${encodeURIComponent(`${t(`משרות ${p.he} בישראל`, `${p.en} jobs in Israel`)} ${shareUrl}`)}`}>WhatsApp</a>
          <a className="rounded-lg border border-[#99f6e4] px-3 py-2 font-bold text-[#0f766e]" rel="noopener noreferrer" target="_blank" href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`}>LinkedIn</a>
          <a className="rounded-lg border border-[#99f6e4] px-3 py-2 font-bold text-[#0f766e]" rel="noopener noreferrer" target="_blank" href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`}>Facebook</a>
        </div></section>
      <section className="grid gap-2"><h2 className="text-sm font-black">{t('תחומים נוספים', 'More fields')}</h2><div className="flex flex-wrap gap-2">{ISRAEL_PROFESSIONS.filter(x => x.slug !== slug).map(x => <Link key={x.slug} href={`/israel-jobs/${x.slug}${he ? '' : '?lang=en'}`} className="rounded-full border border-[#99f6e4] bg-white px-3 py-2 text-xs font-bold text-[#0f766e]">{he ? x.he : x.en}</Link>)}</div></section>
      <p className="text-xs text-[#526b63]">{t('המשרות נאספות מדפי הקריירה הציבוריים של החברות. לפני הפתיחה אנחנו בודקים שהמשרה עדיין מופיעה אצלן.', 'Jobs come from the companies\u2019 public career pages. Before opening one we check it is still listed.')}</p>
    </div>
  </main>;
}
