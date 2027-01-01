import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { Building2, MapPin, Bookmark, ExternalLink } from 'lucide-react';
import { israelJobsIndex } from '@/lib/israel-jobs-data';
import { indexedJobSearchReturn } from '@/lib/indexed-job-search-return';
import { SaveIndexedJob } from '@/components/save-indexed-job';
import { MarkJobApplied } from '@/components/mark-job-applied';
import { JobShare } from "@/components/job-share";
import { TailorCvForJob } from '@/components/tailor-cv-for-job';
import { FollowCompany } from '@/components/follow-company';
import { IndexedJobBrowserHelp } from '@/components/indexed-job-browser-help';
import { JobRadar } from '@/components/job-radar';
import { searchPublicIsraelJobs } from '@/lib/israel-jobs-index';
import { jobsAlternates } from '@/lib/israel-jobs-seo';
import { publicIsraelJobsIndex } from '@/lib/public-israel-jobs-data';

const langOf = (v: string | string[] | undefined) => (v === 'en' ? 'en' : 'he');
// The board an employer uses, named the way a person recognises it. Anything unknown shows as-is.
const SOURCE_LABELS: Record<string, string> = { greenhouse: 'Greenhouse', lever: 'Lever', workday: 'Workday', comeet: 'Comeet', ashby: 'Ashby', smartrecruiters: 'SmartRecruiters', personio: 'Personio', recruitee: 'Recruitee', workable: 'Workable' };
const findJob = (id: string) => israelJobsIndex.jobs.find(j => j.id === decodeURIComponent(id));

export async function generateMetadata({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }): Promise<Metadata> {
  const job = findJob((await params).id);
  if (!job) return {};
  const language = langOf((await searchParams).lang);
  const path = `/israel-jobs/job/${encodeURIComponent(job.id)}`;
  const { canonical, languages } = jobsAlternates(path, language);
  const title = `${job.title} · ${job.company} | CARVIO`;
  // A shared job link has to preview as the job, not as a bare title.
  const description = `${job.title} ב${job.company}${job.location ? ` · ${job.location}` : ''}. פרטים, שמירה למעקב ובדיקת התאמה בחינם ב־CARVIO.`;
  return {
    title,
    description,
    // Owner approval 2026-01-01: this surface is public on purpose, so a job in the pool is
    // indexable. A job that has left the pool is not in the index at all and the page is gone.
    robots: { index: true, follow: true },
    alternates: { canonical, languages },
    openGraph: { title, description, siteName: 'CARVIO', type: 'article', locale: language === 'he' ? 'he_IL' : 'en_US' },
    twitter: { card: 'summary', title, description },
  };
}

export default async function JobFlow({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const job = findJob((await params).id); if (!job) notFound();
  const query = await searchParams;
  const language = langOf(query.lang); const he = language === 'he';
  // Carry public search filters only, never raw referring URLs or workspace data.
  const { role, city, fromQuery, returnHref: returnSearch } = indexedJobSearchReturn(query, language);
  const saveWorkspace = `/?${new URLSearchParams({ workspace: '1', lang: language, ...(role ? {findRole: role, findCountry: 'Israel', findCity: city, findLang: language} : {}) })}`;
  // Opening a job is the strongest intent moment the site has, so the alert offer belongs on this
  // page rather than only on the results page. The counts come from the search that brought the
  // person here, or the job's own title when they arrived from somewhere else, and they are real
  // index numbers, so the offer can never promise more than the inventory holds.
  const radarRole = role || job.title;
  const radarMatch = searchPublicIsraelJobs(publicIsraelJobsIndex, { role: radarRole, city, limit: 1 });
  const radarProfile = { role: radarRole, filterRole: radarRole, location: city || job.location || '', country: 'Israel', radius: '', skills: '', seniority: '', workModel: '', employmentType: '', datePosted: '', industry: '', exclude: '' };
  const radarCounts = { direct: radarMatch.directTotal, related: Math.max(0, radarMatch.total - radarMatch.directTotal), covered: true };
  const publicJob = `/israel-jobs/job/${encodeURIComponent(job.id)}?${new URLSearchParams({ lang: language, ...fromQuery })}`;
  const t = (a: string, b: string) => (he ? a : b);
  const publishedAt = Date.parse(job.postedAt || '');
  const dateFormat = new Intl.DateTimeFormat(he ? 'he-IL' : 'en-GB', { dateStyle: 'medium', timeZone: 'UTC' });
  const step = 'flex items-start gap-3 rounded-2xl border border-[#ccfbf1] bg-white p-4';
  const num = 'flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0f766e] text-sm font-black text-white';
  return <main lang={language} dir={he ? 'rtl' : 'ltr'} className="min-h-screen bg-[#f0faf7] px-4 py-6 text-[#18223c] sm:px-8">
    <div className="mx-auto max-w-2xl space-y-4">
      <nav className="text-sm font-bold text-[#0f766e]"><Link data-indexed-back-to-search className="inline-flex min-h-11 items-center" href={returnSearch || `/israel-jobs?lang=${language}`}>{returnSearch ? t('חזרה לתוצאות החיפוש', 'Back to search results') : `CARVIO · ${t('כל המשרות', 'All jobs')}`}</Link></nav>
      <header className="rounded-2xl bg-white p-5 shadow-sm">
        <h1 className="text-2xl font-black"><bdi>{job.title}</bdi></h1>
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-[#526b63]"><span className="inline-flex items-center gap-1"><Building2 size={15} />{job.company}</span>{job.location && <span className="inline-flex items-center gap-1"><MapPin size={15} /><bdi>{job.location}</bdi></span>}</p>
        <div className="mt-3"><FollowCompany company={job.company} language={language} /></div>
        <dl data-job-facts className="mt-3 grid gap-x-4 gap-y-1 text-sm text-[#526b63] sm:grid-cols-2">
          {job.location && <div><dt className="inline font-bold">{t('מיקום: ', 'Location: ')}</dt><dd className="inline"><bdi>{job.location}</bdi></dd></div>}
          {Number.isFinite(publishedAt) && <div><dt className="inline font-bold">{t('פורסמה: ', 'Posted: ')}</dt><dd className="inline">{dateFormat.format(publishedAt)}</dd></div>}
          {job.provider && <div><dt className="inline font-bold">{t('מקור המשרה: ', 'Source: ')}</dt><dd className="inline">{SOURCE_LABELS[job.provider] ?? job.provider}</dd></div>}
          <div><dt className="inline font-bold">{t('סריקת המאגר: ', 'Index snapshot: ')}</dt><dd className="inline">{dateFormat.format(Date.parse(israelJobsIndex.generatedAt))}</dd></div>
        </dl>
        {role && <p data-job-why className="mt-2 text-sm text-[#526b63]">{t(`המשרה הופיעה בחיפוש "${role}"${city ? ` ב${city}` : ''}.`, `This job appeared in the "${role}" search${city ? ` in ${city}` : ''}.`)}</p>}
              {Number.isFinite(publishedAt) && <p className="mt-3 text-sm text-[#526b63]">{t('פורסם:', 'Posted:')} <time dateTime={job.postedAt!}>{dateFormat.format(publishedAt)}</time></p>}
      </header>
      <section id="original-listing" className="grid gap-3 rounded-2xl border border-[#ccfbf1] bg-white p-5" aria-labelledby="listing-details-heading">
        <h2 id="listing-details-heading" className="font-black">{t('פרטי המשרה', 'Job details')}</h2>
        <p className="text-sm leading-6 text-[#526b63]">{t('התיאור והדרישות המלאים אינם מוצגים ב־CARVIO. אפשר לקרוא אותם במודעה המקורית באתר המעסיק. הלחיצה לא שולחת מועמדות.', 'The full description and requirements aren’t shown in CARVIO. Read them in the original posting on the employer’s site. Opening it doesn’t submit an application.')}</p>
        <form action="/api/israel-jobs/open" method="POST" target="_blank" rel="noopener noreferrer"><input type="hidden" name="id" value={job.id} /><input type="hidden" name="q" value={role || job.title} /><input type="hidden" name="city" value={city} /><input type="hidden" name="lang" value={language} /><button type="submit" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0f766e] px-4 text-sm font-extrabold text-white"><ExternalLink size={16} />{t('פתיחה באתר החברה', 'Open at the employer')}</button></form>
        <p className="text-xs text-[#526b63]">{t('הקישור נפתח בלשונית חדשה, והחיפוש שלכם נשאר כאן.', 'The link opens in a new tab and your search stays here.')}</p>
      </section>
      {radarMatch.total > 0 && <section id="job-radar-offer" data-job-radar-offer aria-label={t('התראות על משרות חדשות', 'Alerts for new jobs')}><JobRadar language={language} profile={radarProfile} contextOffer matchCounts={radarCounts} /></section>}
      <IndexedJobBrowserHelp language={language} path={publicJob} />
      <ol className="grid gap-3">
        <li className={step}><span className={num}>1</span><div className="grid gap-2"><h2 className="font-black">{t('שמירה למעקב', 'Save to tracking')}</h2><p className="text-sm text-[#526b63]">{t('שמרו את המשרה ברשימת המעקב כדי לחזור אליה ולהחליט על הצעד הבא.', 'Save the job to your tracker so you can return and decide what to do next.')}</p><div><Bookmark className="hidden" /><SaveIndexedJob url={job.url} language={language} firstUse={{ role: job.title, company: job.company, location: job.location, workspaceUrl: saveWorkspace }} /></div></div></li>
        <li className={step}><span className={num}>2</span><div className="grid gap-2"><h2 className="font-black">{t('רוצה לדעת עד כמה המשרה הזאת מתאימה לך?', 'Want to know how well this job fits you?')}</h2><p className="text-sm text-[#526b63]">{t('מעבדת קורות החיים נפתחת עם המשרה הזו כבר נבחרת: אתם רואים מה חסר בקורות החיים למשרה הזאת ומה כדאי לשנות לפני ההגשה. בלי לשמור אותה למעקב ובלי לשלוח מועמדות.', 'The CV lab opens with this job already selected: you see what your CV is missing for this job and what to change before applying. Nothing is saved to your tracker and no application is sent.')}</p><div><TailorCvForJob role={job.title} company={job.company} url={job.url} jobId={job.id} language={language} /></div></div></li>
        <li className={step}><span className={num}>3</span><div className="grid gap-2"><h2 className="font-black">{t('הגשה באתר החברה', 'Apply at the employer')}</h2><p className="text-sm text-[#526b63]">{t('ההגשה נעשית ישירות באתר הקריירה של החברה. לפני הפתיחה אנחנו בודקים שהמשרה עדיין פתוחה.', 'You apply on the employer career page. We check the job is still open before opening it.')}</p><a className="inline-flex min-h-11 items-center font-bold text-[#0f665b] underline underline-offset-4" href="#original-listing">{t('למודעה המקורית', 'Go to the original posting')}</a></div></li>
        <li className={step}><span className={num}>4</span><div className="grid gap-2"><h2 className="font-black">{t('מעקב אחרי ההגשה', 'Track the application')}</h2><p className="text-sm text-[#526b63]">{t('אחרי ההגשה, המשרה נכנסת למעקב כ"הוגשה" עם תזכורת למעקב ותובנות על המשפך.', 'After you apply, the job is added to your tracker as Applied, with a follow-up reminder and funnel insights.')}</p><div><MarkJobApplied role={job.title} company={job.company} language={language} /></div></div></li>
      </ol>
      <JobShare language={language} title={`${job.title} · ${job.company}`} campaign="job" />
    </div>
  </main>;
}
