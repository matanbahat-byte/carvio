import { HomeUXObserver } from "@/components/home-ux-observer";
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { Briefcase, Building2, MapPin } from 'lucide-react';
import { trustworthyJobDate } from '@/lib/public-job-inventory';
import { isReviewJobIndex, publicIsraelJobsIndex as israelJobsIndex } from '@/lib/israel-jobs-data';
import { ISRAEL_PROFESSIONS, professionBySlug } from '@/lib/israel-job-professions';
import { JOBS_HUB, SEO_ORIGIN, PILOT_COPY, jobsAlternates, jobsUrl, relatedProfessions, seoLanguage } from '@/lib/israel-jobs-seo';
import { professionResult } from '@/lib/israel-profession-pilot';
import { SaveIndexedJob } from '@/components/save-indexed-job';
import { FollowCompany } from '@/components/follow-company';

// Pages read the committed snapshot only (no external calls, no database).
export const dynamicParams = false;
export function generateStaticParams() { return ISRAEL_PROFESSIONS.map(p => ({ slug: p.slug })); }

export async function generateMetadata({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }): Promise<Metadata> {
  const { slug } = await params; const p = professionBySlug(slug); if (!p) return {};
  const language = seoLanguage((await searchParams).lang);
  const he = language === 'he';
  const copy = PILOT_COPY[p.slug]?.[language];
  const n = copy ? 0 : professionResult(p.role, false).total;
  const title = copy?.title ?? (he ? `משרות ${p.he} בישראל | CARVIO` : `${p.en} jobs in Israel | CARVIO`);
  const description = copy?.description ?? (he ? `${n ? `${n} ` : ""}משרות ${p.he} פתוחות, ישירות מאתרי הקריירה של החברות בישראל. חינם, בלי הרשמה.` : `${n ? `${n} ` : ""}open ${p.en} jobs straight from Israeli company career pages. Free, no sign-up.`);
  const alternates = jobsAlternates(`${JOBS_HUB}/${p.slug}`, language);
  return { title, description, alternates, openGraph: { title, description, url: alternates.canonical, siteName: 'CARVIO', type: 'website', locale: he ? 'he_IL' : 'en_US' }, twitter: { card: 'summary', title, description } };
}

export default async function ProfessionJobs({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { slug } = await params; const p = professionBySlug(slug); if (!p) notFound();
  const language = seoLanguage((await searchParams).lang); const he = language === 'he';
  const t = (a: string, b: string) => (he ? a : b);
  const copy = PILOT_COPY[p.slug]?.[language];
  const result = professionResult(p.role, !!copy);
  const displayedJobs = result.jobs.slice(0, 50);
  const updated = new Date(israelJobsIndex.generatedAt).toLocaleDateString(he ? 'he-IL' : 'en-GB', { timeZone: 'Asia/Jerusalem', day: 'numeric', month: 'long' });
  const hasInventory = israelJobsIndex.jobs.length > 0;
  const date = (iso: string | null | undefined) => iso ? new Date(iso).toLocaleDateString(he ? 'he-IL' : 'en-GB', { timeZone: 'Asia/Jerusalem', day: 'numeric', month: 'short' }) : '';
  const formatNumber = (n: number) => n.toLocaleString(he ? 'he-IL' : 'en-GB');
  const hub = jobsUrl(JOBS_HUB, language);
  const url = `${JOBS_HUB}/${p.slug}`;
  const shareUrl = SEO_ORIGIN + jobsUrl(url, language);
  const alternate = he ? 'en' : 'he';
  const JobHeading = copy ? 'h3' : 'h2';
  const heading = copy?.heading ?? t(`משרות ${p.he} בישראל`, `${p.en} jobs in Israel`);
  const directoryLabel = t('כל המשרות בישראל', 'All jobs in Israel');
  const breadcrumb = copy ? { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: directoryLabel, item: SEO_ORIGIN + hub },
    { '@type': 'ListItem', position: 2, name: heading, item: shareUrl },
  ] } : null;
  const isProductDesigner = slug === 'product-designer';
  const designerAlertUrl = `/find?${new URLSearchParams({ lang: language, q: p.role, country: 'Israel', radar: 'profession' })}#job-radar-search`;
  const alertScope = t('עיצוב מוצר (UX/UI)', 'Product Designer (UX/UI)');
  const alertUrl = `/find?${new URLSearchParams({ lang: language, q: p.role, country: 'Israel' })}`;
  const companyExamples = [...new Set(displayedJobs.map(job => job.company))].slice(0, 4);
  const locationExamples = [...new Set(displayedJobs.map(job => job.location))].slice(0, 3);
  return <main lang={language} dir={he ? 'rtl' : 'ltr'} className="min-h-screen bg-[#f0faf7] px-4 py-6 text-[#18223c] sm:px-8" data-profession={slug}>
    <HomeUXObserver surface="directory" />
    <div className="mx-auto max-w-4xl space-y-5">
      {breadcrumb && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb).replace(/</g, '\\u003c') }} />}
      <div className="flex flex-wrap items-center justify-between gap-x-4 text-sm font-bold text-[#0f766e]">
        <nav aria-label={t('נתיב ניווט', 'Breadcrumb')}><ol className="flex flex-wrap items-center gap-x-2">
          <li><a className="inline-flex min-h-11 items-center underline underline-offset-4" href={hub}>{directoryLabel}</a></li>
          {copy && <li><span aria-hidden="true">/ </span><span aria-current="page">{he ? p.he : p.en}</span></li>}
        </ol></nav>
        <a className="inline-flex min-h-11 items-center underline underline-offset-4" href={jobsUrl(url, alternate)} hrefLang={alternate} lang={alternate}>{he ? 'English' : 'עברית'}</a>
      </div>
      <header>
        <h1 className="text-3xl font-black">{heading}</h1>
        {copy ? <>
          {hasInventory && <p className="mt-2 font-semibold text-[#36574e]" data-pilot-jobs-count={result.total}>{t(`${formatNumber(result.total)} משרות תואמות מ־${formatNumber(result.companies)} מעסיקים בסריקה האחרונה (${updated}).`, `${formatNumber(result.total)} matching listings from ${formatNumber(result.companies)} employers in the latest snapshot (${updated}).`)}</p>}
          <p className="mt-1 text-sm text-[#526b63]">{t('הזמינות עשויה להשתנות. בפתיחה באתר המעסיק מתבצעת בדיקה נוספת.', 'Availability can change. We check the listing again when you open it at the employer.')}</p>
          <div className="mt-2 flex flex-wrap gap-x-4 text-sm font-bold text-[#0f766e]">
            {displayedJobs.length > 0 && <a className="inline-flex min-h-11 items-center underline underline-offset-4" href="#profession-listings">{t('למשרות', 'See listings')}</a>}
            {!isProductDesigner && <a className="inline-flex min-h-11 items-center underline underline-offset-4" href={alertUrl} data-pilot-alert-entry>{t('לקבלת התראות דרך Job Radar', 'Get alerts through Job Radar')}</a>}
          </div>
        </> : hasInventory && <p className="mt-2 text-[#526b63]">{t(`${result.total} משרות פתוחות ב־${result.companies} חברות, ישירות מאתרי הקריירה שלהן. עודכן ${updated}.`, `${result.total} open jobs at ${result.companies} companies, straight from their career pages. Updated ${updated}.`)}</p>}
        {isReviewJobIndex && <p className="text-sm text-[#526b63]">{t("מדגם לסביבת הבדיקה", "Review sample")}</p>}
      </header>
      {isProductDesigner && <section className="rounded-2xl border border-teal-200 bg-white p-4 sm:p-5" aria-labelledby="profession-alert-title">
        <h2 id="profession-alert-title" className="font-black text-[#134e4a]">{t('התראות משרות:', 'Job alerts:')} <bdi>{alertScope}</bdi></h2>
        <p className="mt-1 text-sm text-[#526b63]">{t('החיפוש כבר מוגדר. אפשר לבדוק את ההעדפות לפני שמאשרים התראות במייל ב־Job Radar.', 'Your search is prefilled. Review your preferences before opting in to email alerts in Job Radar.')}</p>
        <a className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-[#0f766e] px-4 py-2 text-sm font-extrabold text-white" href={designerAlertUrl} data-pilot-alert-entry>{t('בדיקת העדפות להתראות', 'Review alert preferences')}</a>
      </section>}
      {result.jobs.length === 0 ? <p role="status" className="rounded-2xl bg-white p-4 text-sm">{!hasInventory ? t('נתוני המאגר אינם זמינים כרגע.', 'Inventory data is not available right now.') : t('אין כרגע משרות פתוחות במאגר לתחום הזה. נסו חיפוש חופשי.', 'No open jobs in the database for this field right now. Try a free search.')} <Link className="font-bold text-[#0f766e]" href={hub}>{t('לחיפוש', 'Search')}</Link></p> : null}
      {copy && displayedJobs.length > 0 && <div id="profession-listings" className="scroll-mt-4"><h2 className="font-black">{t('משרות מהמאגר', 'Listings from the index')}</h2>{result.total > displayedJobs.length && <p className="text-sm text-[#526b63]">{t(`מוצגות ${displayedJobs.length} משרות מתוך ${result.total}.`, `Showing ${displayedJobs.length} of ${result.total} matching listings.`)}</p>}</div>}
      <ul className="grid gap-3">{displayedJobs.map(job => { const observedDate = trustworthyJobDate(job, israelJobsIndex.generatedAt); return <li key={job.id} data-indexed-job className="rounded-2xl border border-[#ccfbf1] bg-white p-4 shadow-sm sm:p-5">
        <JobHeading className="flex items-start gap-2 text-lg font-black"><Briefcase size={19} className="mt-1 shrink-0 text-[#0f766e]" /><Link href={`/israel-jobs/job/${encodeURIComponent(job.id)}?lang=${language}`} className="underline-offset-2 hover:underline" data-ux-action="job_open_profession"><bdi>{job.title}</bdi></Link></JobHeading>
        <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#526b63]"><span className="inline-flex items-center gap-1"><Building2 size={15} /><bdi>{job.company}</bdi></span><span className="inline-flex items-center gap-1"><MapPin size={15} /><bdi>{job.location}</bdi></span></p>
        <p className="mt-1 text-xs text-[#526b63]">{observedDate && <>{observedDate.kind === 'posted' ? t('פורסמה ', 'Posted ') : t('נוספה למאגר ', 'Added to the index ')}<time dateTime={observedDate.iso}>{date(observedDate.iso)}</time> · </>}{t(`סריקת המאגר: ${updated}`, `Index snapshot: ${updated}`)}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <form action="/api/israel-jobs/open" method="POST"><input type="hidden" name="id" value={job.id} /><input type="hidden" name="q" value={p.role} /><input type="hidden" name="city" value="" /><input type="hidden" name="lang" value={language} /><button type="submit" className="min-h-11 rounded-xl bg-[#0f766e] px-4 text-sm font-extrabold text-white">{t('פתיחה באתר החברה', 'Open at the employer')}</button></form>
          <SaveIndexedJob url={job.url} language={language} />
          <FollowCompany company={job.company} language={language} />
        </div>
      </li>; })}</ul>
      {copy && <section className="space-y-3 rounded-2xl bg-white p-4 leading-relaxed" aria-labelledby="profession-guide">
        <h2 id="profession-guide" className="font-black">{t('מה לבדוק במודעות', 'What to look for')}</h2>
        <p>{copy.intro}</p>
        {companyExamples.length > 0 && <p className="text-sm"><strong>{t('מעסיקים בדוגמאות המוצגות:', 'Employers in these listings:')}</strong>{' '}{companyExamples.map((v, i) => <span key={v}>{i !== 0 && ' · '}<bdi>{v}</bdi></span>)}</p>}
        {locationExamples.length > 0 && <p className="text-sm"><strong>{t('מיקומים כפי שהופיעו במודעות:', 'Locations as listed by the employers:')}</strong>{' '}{locationExamples.map((v, i) => <span key={v}>{i !== 0 && ' · '}<bdi>{v}</bdi></span>)}</p>}
        <details className="rounded-lg border border-teal-200 p-2"><summary className="cursor-pointer p-1 font-bold">{copy.question}</summary><p className="p-1">{copy.answer}</p></details>
      </section>}
      <section className="rounded-2xl bg-white p-4 text-sm"><h2 className="font-black">{t('שיתוף', 'Share')}</h2>
        <div className="mt-2 flex flex-wrap gap-2">
          <a className="rounded-lg border border-[#99f6e4] px-3 py-2 font-bold text-[#0f766e]" rel="noopener noreferrer" target="_blank" href={`https://wa.me/?text=${encodeURIComponent(`${t(`משרות ${p.he} בישראל`, `${p.en} jobs in Israel`)} ${shareUrl}`)}`}>WhatsApp</a>
          <a className="rounded-lg border border-[#99f6e4] px-3 py-2 font-bold text-[#0f766e]" rel="noopener noreferrer" target="_blank" href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`}>LinkedIn</a>
          <a className="rounded-lg border border-[#99f6e4] px-3 py-2 font-bold text-[#0f766e]" rel="noopener noreferrer" target="_blank" href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`}>Facebook</a>
        </div></section>
      <section className="grid gap-2"><h2 className="text-sm font-black">{t('תחומים נוספים', 'More fields')}</h2><div className="flex flex-wrap gap-2">{relatedProfessions(slug).map(x => <a data-related-profession key={x.slug} href={jobsUrl(`${JOBS_HUB}/${x.slug}`, language)} className="inline-flex min-h-11 items-center rounded-full border border-[#99f6e4] bg-white px-3 text-xs font-bold text-[#0f766e]">{he ? x.he : x.en}</a>)}</div></section>
      <p className="text-xs text-[#526b63]">{t('המשרות נאספות מדפי הקריירה הציבוריים של החברות. לפני הפתיחה אנחנו בודקים שהמשרה עדיין מופיעה אצלן.', 'Jobs come from the companies\u2019 public career pages. Before opening one we check it is still listed.')}</p>
    </div>
  </main>;
}
