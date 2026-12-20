import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { Building2, MapPin, Bookmark, ExternalLink } from 'lucide-react';
import { israelJobsIndex } from '@/lib/israel-jobs-data';
import { FindRadar } from '@/components/phase2-find-radar';
import { phase2RadarOfferPreviewEnabled } from '@/lib/phase2-radar-offer';
import { emptySearchProfile } from '@/lib/job-search';
import { PublicMobileNavigation } from '@/components/phase2-public-navigation';
import { PublicJourney } from '@/components/phase2-public-journey';
import { PhaseOneIndexedSave } from '@/components/phase1-indexed-save';
import { IndexedSaveProvider } from '@/components/indexed-save-flow';
import { PhaseOneDetailExposure, PhaseOneSearchLink } from '@/components/phase1-search-feedback';
import { phase1Availability } from '@/lib/phase1-index-availability';
import { phase1AccountSaveEnabled } from '@/lib/phase1-environment';
import { MarkJobApplied } from '@/components/mark-job-applied';
import { ContextualOffer, IndexedCareerTool } from '@/components/phase2-contextual-tool';
import { FollowCompany } from '@/components/follow-company';
import { publicSearchUrl,parseSearchPosted,parseSearchVisible,searchCampaign } from '@/lib/public-search-context';
import { IndexedJobBrowserHelp } from '@/components/indexed-job-browser-help';

const langOf = (v: string | string[] | undefined) => (v === 'en' ? 'en' : 'he');
const findJob = (id: string) => israelJobsIndex.jobs.find(j => j.id === decodeURIComponent(id));

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const job = findJob((await params).id);
  return job ? { title: `${job.title} · ${job.company} | CARVIO`, robots: { index: false } } : {};
}

export default async function JobFlow({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const job = findJob((await params).id); if (!job||phase1Availability().get(job.id)==='not-published') notFound();
  const query = await searchParams;
  const language = langOf(query.lang); const he = language === 'he';
  const bounded = (s: string | string[] | undefined) => typeof s === 'string' ? s.trim().slice(0, 80) : '';
  // Carry public search filters only. Never carry the referring URL, auth state or workspace data.
  const role = bounded(query.fromSearch);
  const city = role ? bounded(query.fromCity) : '';
  const returnSearch = role ? publicSearchUrl({language,q:role,country:'Israel',city,posted:parseSearchPosted(query.fromPosted),show:parseSearchVisible(query.fromShow),seniority:bounded(query.fromSeniority),workMode:bounded(query.fromWorkMode),experience:bounded(query.fromExperience),searchedAt:bounded(query.fromSearchedAt),campaign:searchCampaign(query)},{focusJob:job.id}) : '';
  const publicJob = `/israel-jobs/job/${encodeURIComponent(job.id)}?${new URLSearchParams({lang: language, ...(role ? {fromSearch: role} : {}), ...(city ? {fromCity: city} : {})})}`;
  const toolJob = { id: job.id, role: job.title, company: job.company, location: job.location, jobUrl: job.url };
  const t = (a: string, b: string) => (he ? a : b);
  const step = 'flex items-start gap-3 rounded-2xl border border-[#ccfbf1] bg-white p-4';
  const num = 'flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0f766e] text-sm font-black text-white';
  return <IndexedSaveProvider enabled={phase1AccountSaveEnabled()} language={language}><main lang={language} dir={he ? 'rtl' : 'ltr'} className="phase2-bottom-safe min-h-screen bg-[#f0faf7] px-4 py-6 text-[#18223c] sm:px-8">
    <div className="mx-auto max-w-2xl space-y-4">
      <nav className="text-sm font-bold text-[#0f766e]">{returnSearch?<PhaseOneSearchLink eventName="return_to_results" className="inline-flex min-h-11 items-center" href={returnSearch}>{t('חזרה לתוצאות החיפוש', 'Back to search results')}</PhaseOneSearchLink>:<Link className="inline-flex min-h-11 items-center" href={`/israel-jobs?lang=${language}`}>CARVIO · {t('כל המשרות', 'All jobs')}</Link>}</nav>
      <header className="rounded-2xl bg-white p-5 shadow-sm">
        <PhaseOneDetailExposure jobId={job.id} /><PublicJourney jobId={job.id} />
        <h1 className="text-2xl font-black"><bdi>{job.title}</bdi></h1>
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-[#526b63]"><span className="inline-flex items-center gap-1"><Building2 size={15} />{job.company}</span>{job.location && <span className="inline-flex items-center gap-1"><MapPin size={15} /><bdi>{job.location}</bdi></span>}</p>
        <div className="mt-3 flex flex-wrap items-center gap-2"><FollowCompany company={job.company} language={language} /><Link className="inline-flex min-h-11 items-center px-2 font-semibold text-teal-800 underline" href={`/israel-jobs?${new URLSearchParams({ company: job.company, lang: language })}`}>{t('משרות נוספות בחברה', 'More jobs at this company')}</Link></div>
      </header>
      <IndexedJobBrowserHelp language={language} path={publicJob} />
      <ol className="grid gap-3">
        <li className={step}><span className={num}>1</span><div className="grid gap-2"><h2 className="font-black">{t('שמירה למעקב', 'Save to tracking')}</h2><p className="text-sm text-[#526b63]">{t('שמרו את המשרה ברשימת המעקב כדי לחזור אליה ולהחליט על הצעד הבא.', 'Save the job to your tracker so you can return and decide what to do next.')}</p><div><Bookmark className="hidden" /><PhaseOneIndexedSave jobId={job.id} url={job.url} role={job.title} company={job.company} location={job.location} language={language} /></div></div></li>
        <li className={step}><span className={num}>2</span><ContextualOffer id={`detail:${job.id}`} label={t('עד כמה קורות החיים שלך מתאימים למשרה?', 'How well does your CV fit this job?')}><IndexedCareerTool job={toolJob} language={language}/></ContextualOffer></li>
        <li className={step}><span className={num}>3</span><div className="grid gap-2"><h2 className="font-black">{t('הגשה באתר החברה', 'Apply at the employer')}</h2><p className="text-sm text-[#526b63]">{t('ההגשה נעשית ישירות באתר הקריירה של החברה. לפני הפתיחה אנחנו בודקים שהמשרה עדיין פתוחה.', 'You apply on the employer career page. We check the job is still open before opening it.')}</p><form action="/api/israel-jobs/open" method="POST"><input type="hidden" name="id" value={job.id} /><input type="hidden" name="q" value={role || job.title} /><input type="hidden" name="city" value={city} /><input type="hidden" name="lang" value={language} /><button type="submit" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0f766e] px-4 text-sm font-extrabold text-white"><ExternalLink size={16} />{t('פתיחה באתר החברה', 'Open at the employer')}</button></form></div></li>
        <li className={step}><span className={num}>4</span><div className="grid gap-2"><h2 className="font-black">{t('מעקב אחרי ההגשה', 'Track the application')}</h2><p className="text-sm text-[#526b63]">{t('אחרי ההגשה, המשרה נכנסת למעקב כ"הוגשה" עם תזכורת למעקב ותובנות על המשפך.', 'After you apply, the job is added to your tracker as Applied, with a follow-up reminder and funnel insights.')}</p><div><MarkJobApplied role={job.title} company={job.company} url={job.url} location={job.location} language={language} /></div></div></li>
      </ol>
      <FindRadar language={language} profile={emptySearchProfile} successfulSearch={false} preview={phase2RadarOfferPreviewEnabled()} searchedAt='' candidate={null} saveOnly listedJobs={[{id:job.id,role:job.title,country:'Israel',city:job.location,workModel:''}]}/>
    </div>
    <PublicMobileNavigation language={language} searchHref={returnSearch||undefined}/>
  </main></IndexedSaveProvider>;
}
