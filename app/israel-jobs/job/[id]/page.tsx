import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { Building2, MapPin, Bookmark, ExternalLink } from 'lucide-react';
import { israelJobsIndex } from '@/lib/israel-jobs-data';
import { SaveIndexedJob } from '@/components/save-indexed-job';
import { MarkJobApplied } from '@/components/mark-job-applied';
import { TailorCvForJob } from '@/components/tailor-cv-for-job';
import { FollowCompany } from '@/components/follow-company';
import { IndexedJobBrowserHelp } from '@/components/indexed-job-browser-help';

const langOf = (v: string | string[] | undefined) => (v === 'en' ? 'en' : 'he');
const findJob = (id: string) => israelJobsIndex.jobs.find(j => j.id === decodeURIComponent(id));

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const job = findJob((await params).id);
  return job ? { title: `${job.title} · ${job.company} | CARVIO`, robots: { index: false } } : {};
}

export default async function JobFlow({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const job = findJob((await params).id); if (!job) notFound();
  const query = await searchParams;
  const language = langOf(query.lang); const he = language === 'he';
  const bounded = (s: string | string[] | undefined) => typeof s === 'string' ? s.trim().slice(0, 80) : '';
  // Carry public search filters only. Never carry the referring URL, auth state or workspace data.
  const role = bounded(query.fromSearch);
  const city = role ? bounded(query.fromCity) : '';
  const returnSearch = role ? `/find?${new URLSearchParams({lang: language, q: role, country: 'Israel', ...(city ? {city} : {})})}` : '';
  const saveWorkspace = `/?${new URLSearchParams({ workspace: '1', lang: language, ...(role ? {findRole: role, findCountry: 'Israel', findCity: city, findLang: language} : {}) })}`;
  const publicJob = `/israel-jobs/job/${encodeURIComponent(job.id)}?${new URLSearchParams({lang: language, ...(role ? {fromSearch: role} : {}), ...(city ? {fromCity: city} : {})})}`;
  const t = (a: string, b: string) => (he ? a : b);
  const step = 'flex items-start gap-3 rounded-2xl border border-[#ccfbf1] bg-white p-4';
  const num = 'flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0f766e] text-sm font-black text-white';
  return <main lang={language} dir={he ? 'rtl' : 'ltr'} className="min-h-screen bg-[#f0faf7] px-4 py-6 text-[#18223c] sm:px-8">
    <div className="mx-auto max-w-2xl space-y-4">
      <nav className="text-sm font-bold text-[#0f766e]"><Link data-indexed-back-to-search className="inline-flex min-h-11 items-center" href={returnSearch || `/israel-jobs?lang=${language}`}>{returnSearch ? t('חזרה לתוצאות החיפוש', 'Back to search results') : `CARVIO · ${t('כל המשרות', 'All jobs')}`}</Link></nav>
      <header className="rounded-2xl bg-white p-5 shadow-sm">
        <h1 className="text-2xl font-black"><bdi>{job.title}</bdi></h1>
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-[#526b63]"><span className="inline-flex items-center gap-1"><Building2 size={15} />{job.company}</span>{job.location && <span className="inline-flex items-center gap-1"><MapPin size={15} /><bdi>{job.location}</bdi></span>}</p>
        <div className="mt-4 grid gap-2">
          <form data-employer-apply action="/api/israel-jobs/open" method="POST"><input type="hidden" name="id" value={job.id} /><input type="hidden" name="q" value={role || job.title} /><input type="hidden" name="city" value={city} /><input type="hidden" name="lang" value={language} /><button type="submit" className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#08766d] px-5 text-sm font-extrabold text-white shadow-md transition-colors hover:bg-[#075b53] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#075b53] sm:w-auto"><ExternalLink aria-hidden="true" size={17} />{t('הגשת מועמדות באתר המעסיק', 'Apply on employer site')}</button></form>
          <p className="text-xs text-[#405a52]">{t('נבדוק שהמשרה פתוחה לפני המעבר לאתר המעסיק.', 'We check the listing before taking you to the employer site.')}</p>
          <div><FollowCompany company={job.company} language={language} /></div>
        </div>
      </header>
      <IndexedJobBrowserHelp language={language} path={publicJob} />
      <ol className="grid gap-3">
        <li className={step}><span className={num}>1</span><div className="grid gap-2"><h2 className="font-black">{t('שמירה למעקב', 'Save to tracking')}</h2><p className="text-sm text-[#526b63]">{t('שמרו את המשרה ברשימת המעקב כדי לחזור אליה ולהחליט על הצעד הבא.', 'Save the job to your tracker so you can return and decide what to do next.')}</p><div><Bookmark className="hidden" /><SaveIndexedJob url={job.url} language={language} firstUse={{ role: job.title, company: job.company, location: job.location, workspaceUrl: saveWorkspace }} /></div></div></li>
        <li className={step}><span className={num}>2</span><div className="grid gap-2"><h2 className="font-black">{t('התאמת קורות חיים', 'Tailor your CV')}</h2><p className="text-sm text-[#526b63]">{t('מעבדת קורות החיים נפתחת עם המשרה הזו נבחרת, בלי לשמור אותה למעקב.', 'The CV lab opens with this job selected, without adding it to your tracker.')}</p><div><TailorCvForJob role={job.title} company={job.company} url={job.url} language={language} /></div></div></li>
        <li className={step}><span className={num}>3</span><div className="grid gap-2"><h2 className="font-black">{t('הגשה באתר החברה', 'Apply at the employer')}</h2><p className="text-sm text-[#526b63]">{t('ההגשה נעשית ישירות באתר הקריירה של החברה. לפני הפתיחה אנחנו בודקים שהמשרה עדיין פתוחה.', 'You apply on the employer career page. We check the job is still open before opening it.')}</p></div></li>
        <li className={step}><span className={num}>4</span><div className="grid gap-2"><h2 className="font-black">{t('מעקב אחרי ההגשה', 'Track the application')}</h2><p className="text-sm text-[#526b63]">{t('אחרי ההגשה, המשרה נכנסת למעקב כ"הוגשה" עם תזכורת למעקב ותובנות על המשפך.', 'After you apply, the job is added to your tracker as Applied, with a follow-up reminder and funnel insights.')}</p><div><MarkJobApplied role={job.title} company={job.company} language={language} /></div></div></li>
      </ol>
    </div>
  </main>;
}
