import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { Briefcase, Building2, MapPin } from 'lucide-react';
import { publicIsraelJobsIndex } from '@/lib/public-israel-jobs-data';
import { ISRAEL_PROFESSIONS, professionBySlug } from '@/lib/israel-job-professions';
import { JOBS_HUB, SEO_ORIGIN, PILOT_COPY, jobsAlternates, jobsUrl, relatedProfessions, seoLanguage } from '@/lib/israel-jobs-seo';
import { professionResult } from '@/lib/israel-profession-pilot';
import { isPhase3Slug, isPhase3FollowupSlug, phase3Copy, phase3Inventory, phase3SearchHref, phase3FollowupTip, phase3CityLabels, type Phase3InventorySlug } from '@/lib/seo-phase3';
import { SEO_CITIES, cityPagePath, cityPagesForSlug } from '@/lib/seo-city-paths';

// The committed snapshot cannot change during this process. Only audited role slugs are cached.
const phase3Cache = new Map<Phase3InventorySlug, ReturnType<typeof phase3Inventory>>();
function phase3Result(slug: Phase3InventorySlug) {
  const cached = phase3Cache.get(slug);
  if (cached) return cached;
  const result = phase3Inventory(publicIsraelJobsIndex, slug);
  phase3Cache.set(slug, result);
  return result;
}
import { SaveIndexedJob } from '@/components/save-indexed-job';
import { FollowCompany } from '@/components/follow-company';

// Pages read the committed snapshot only (no external calls, no database).
export const dynamicParams = false;
export function generateStaticParams() { return ISRAEL_PROFESSIONS.map(p => ({ slug: p.slug })); }

export async function generateMetadata({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }): Promise<Metadata> {
  const { slug } = await params; const p = professionBySlug(slug); if (!p) return {};
  const language = seoLanguage((await searchParams).lang);
  const he = language === 'he';
  const copy = isPhase3Slug(p.slug) ? phase3Copy(p.slug, language) : PILOT_COPY[p.slug]?.[language];
  const n = copy ? null : professionResult(p.role, false).total;
  const title = copy?.title ?? (he ? `משרות ${p.he} בישראל | CARVIO` : `${p.en} jobs in Israel | CARVIO`);
  const description = copy?.description ?? (he ? `${n} משרות ${p.he} פתוחות, ישירות מאתרי הקריירה של החברות בישראל. חינם, בלי הרשמה.` : `${n} open ${p.en} jobs straight from Israeli company career pages. Free, no sign-up.`);
  const alternates = jobsAlternates(`${JOBS_HUB}/${p.slug}`, language);
  const shareImage = { url: `${SEO_ORIGIN}/carvio-og.png`, width: 1200, height: 630, alt: he ? 'CARVIO — חיפוש עבודה במקום אחד' : 'CARVIO — job search in one place' };
  return { title, description, alternates, openGraph: { title, description, url: alternates.canonical, siteName: 'CARVIO', type: 'website', locale: he ? 'he_IL' : 'en_US', images: [shareImage] }, twitter: { card: 'summary_large_image', title, description, images: [shareImage.url] } };
}

export default async function ProfessionJobs({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { slug } = await params; const p = professionBySlug(slug); if (!p) notFound();
  const language = seoLanguage((await searchParams).lang); const he = language === 'he';
  const t = (a: string, b: string) => (he ? a : b);
  const copy = isPhase3Slug(p.slug) ? phase3Copy(p.slug, language) : PILOT_COPY[p.slug]?.[language];
  const phase3Slug = isPhase3Slug(p.slug) ? p.slug : null;
  const followupSlug = isPhase3FollowupSlug(p.slug) ? p.slug : null;
  const inventorySlug = phase3Slug ?? followupSlug;
  const market = inventorySlug ? phase3Result(inventorySlug) : null;
  const result = market ? { ...market, companies: market.companies.length } : professionResult(p.role, !!copy);
  const displayedJobs = result.jobs.slice(0, 50);
  const updated = new Date(publicIsraelJobsIndex.generatedAt).toLocaleDateString(he ? 'he-IL' : 'en-GB', { timeZone: 'Asia/Jerusalem', day: 'numeric', month: 'long' });
  const date = (iso: string | null | undefined) => iso ? new Date(iso).toLocaleDateString(he ? 'he-IL' : 'en-GB', { timeZone: 'Asia/Jerusalem', day: 'numeric', month: 'short' }) : '';
  const formatNumber = (n: number) => n.toLocaleString(he ? 'he-IL' : 'en-GB');
  const hub = jobsUrl(JOBS_HUB, language);
  const url = `${JOBS_HUB}/${p.slug}`;
  const shareUrl = SEO_ORIGIN + jobsUrl(url, language);
  // Share links carry a campaign tag; the canonical in the structured data stays clean.
  const shareTagged = (channel: string) => { const u = new URL(shareUrl); u.searchParams.set('utm_source','share'); u.searchParams.set('utm_medium',channel); u.searchParams.set('utm_campaign','profession'); return u.toString(); };
  const alternate = he ? 'en' : 'he';
  const JobHeading = copy ? 'h3' : 'h2';
  const heading = copy?.heading ?? t(`משרות ${p.he} בישראל`, `${p.en} jobs in Israel`);
  const directoryLabel = t('כל המשרות בישראל', 'All jobs in Israel');
  // Every profession page is a child of the Israel jobs directory, so the breadcrumb holds with or without pilot copy.
  const breadcrumb = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: directoryLabel, item: SEO_ORIGIN + hub },
    { '@type': 'ListItem', position: 2, name: heading, item: shareUrl },
  ] };
  const phase3Search = phase3Slug ? phase3SearchHref(phase3Slug, language, false) : null;
  const phase3Alert = phase3Slug ? phase3SearchHref(phase3Slug, language, true) : null;
  const alertUrl = `/find?${new URLSearchParams({ lang: language, q: p.role, country: 'Israel' })}`;
  const marketSearch = phase3Search ?? alertUrl;
  const updatedFull = new Intl.DateTimeFormat(he ? 'he-IL' : 'en-GB', { timeZone: 'Asia/Jerusalem', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(publicIsraelJobsIndex.generatedAt));
  const companyExamples = [...new Set(displayedJobs.map(job => job.company))].slice(0, 4);
  const locationExamples = [...new Set(displayedJobs.map(job => job.location))].slice(0, 3);
  return <main lang={language} dir={he ? 'rtl' : 'ltr'} className="min-h-screen bg-[#f0faf7] px-4 py-6 text-[#18223c] sm:px-8" data-profession={slug}>
    <div className="mx-auto max-w-4xl space-y-5">
      {breadcrumb && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb).replace(/</g, '\\u003c') }} />}
      <div className="flex flex-wrap items-center justify-between gap-x-4 text-sm font-bold text-[#0f766e]">
        <nav aria-label={t('נתיב ניווט', 'Breadcrumb')}><ol className="flex flex-wrap items-center gap-x-2">
          <li><a className="inline-flex min-h-11 items-center underline underline-offset-4" href={hub}>{directoryLabel}</a></li>
          <li><span aria-hidden="true">/ </span><span aria-current="page">{he ? p.he : p.en}</span></li>
        </ol></nav>
        <a className="inline-flex min-h-11 items-center underline underline-offset-4" href={jobsUrl(url, alternate)} hrefLang={alternate} lang={alternate}>{he ? 'English' : 'עברית'}</a>
      </div>
      <header>
        <h1 className="text-3xl font-black">{heading}</h1>
        {copy ? <>
          <p className="mt-2 font-semibold text-[#36574e]" data-pilot-jobs-count={result.total}>{t(`${formatNumber(result.total)} משרות תואמות מ־${formatNumber(result.companies)} מעסיקים בסריקה האחרונה (${updated}).`, `${formatNumber(result.total)} matching listings from ${formatNumber(result.companies)} employers in the latest snapshot (${updated}).`)}</p>
          <p className="mt-1 text-sm text-[#526b63]">{t('הזמינות עשויה להשתנות. בפתיחה באתר המעסיק מתבצעת בדיקה נוספת.', 'Availability can change. We check the listing again when you open it at the employer.')}</p>
          <div className="mt-2 flex flex-wrap gap-x-4 text-sm font-bold text-[#0f766e]">
            {displayedJobs.length > 0 && <a className="inline-flex min-h-11 items-center underline underline-offset-4" href="#profession-listings">{t('למשרות', 'See listings')}</a>}
            {!market && <a className="inline-flex min-h-11 items-center underline underline-offset-4" href={alertUrl} data-pilot-alert-entry>{t('לקבלת התראות דרך Job Radar', 'Get alerts through Job Radar')}</a>}
          </div>
        </> : <p className="mt-2 text-[#526b63]">{t(`${result.total} משרות פתוחות ב־${result.companies} חברות, ישירות מאתרי הקריירה שלהן. עודכן ${updated}.`, `${result.total} open jobs at ${result.companies} companies, straight from their career pages. Updated ${updated}.`)}</p>}
      </header>
      {market && <section aria-labelledby="profession-market-title" className="space-y-3 rounded-2xl border border-teal-200 bg-white p-4 sm:p-5">
        <h2 id="profession-market-title" className="font-black text-[#134e4a]">{t('תמונת מצב במאגר', 'What is in the index')}</h2>
        <p className="text-sm" data-phase3-freshness><time dateTime={publicIsraelJobsIndex.generatedAt}>{updatedFull}</time>{' · '}{t(`ב־7 הימים עד לסריקה: ${market.postedWeek} פורסמו לפי תאריך המעסיק; ${market.discoveredWeek} נוספות זוהו לראשונה במאגר ואין להן תאריך פרסום.`, `In the seven days ending at this snapshot: ${market.postedWeek} with an employer posting date in that window; ${market.discoveredWeek} more first seen in our index without a posting date.`)}</p>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm font-bold">
          <a className="inline-flex min-h-11 items-center text-[#0f766e] underline" href={marketSearch} data-phase3-followup-search={followupSlug ? true : undefined}>{t('פתיחת חיפוש מתאים בישראל', 'Open this search in Israel')}</a>
          {phase3Alert && <a className="inline-flex min-h-11 items-center text-[#0f766e] underline" href={phase3Alert} data-pilot-alert-entry>{t('עדכון על משרות חדשות', 'Get new job updates')}</a>}
        </div>
        {phase3Alert && <p className="text-xs text-[#526b63]">{t('החיפוש ב־Job Radar ייפתח עם המקצוע וישראל. לחיצה כאן אינה מפעילה התראות. השליחה עדיין בפיילוט מוגבל.', 'Job Radar opens with the role and Israel prefilled. This link does not enable alerts. Email delivery is still in a limited pilot.')}</p>}
        {followupSlug && <p className="text-sm" data-phase3-followup-tip>{phase3FollowupTip(followupSlug, language)}</p>}
        <details className="rounded-lg border border-teal-200 p-2 text-sm" data-phase3-breakdown>
          <summary className="cursor-pointer p-1 font-bold">{t('מעסיקים, מיקומים ונתונים חסרים', 'Employers, locations and data gaps')}</summary>
          {market.companies.length > 0 && <p className="mt-2"><strong>{t('מעסיקים עם משרות במאגר:', 'Employers with listings in this snapshot:')}</strong>{' '}{market.companies.slice(0, 4).map(([company, n], i) => <span key={company}>{i > 0 && ' · '}<bdi>{company}</bdi> ({n})</span>)}</p>}
          {market.cities.length > 0 && <p className="mt-2"><strong>{t('מיקומים שזוהו:', 'Identified locations:')}</strong>{' '}{market.cities.slice(0, 4).map(([city, n], i) => <span key={city}>{i > 0 && ' · '}{he ? phase3CityLabels[city] : city} ({n})</span>)}{' · '}{t(`לא זוהתה עיר יחידה ל־${market.unknownCity} מודעות.`, `No single recognized city for ${market.unknownCity} listings.`)}</p>}
          {market.knownLevels >= 10 && market.knownLevels * 2 >= market.total ? <p className="mt-2">{t('רמת ניסיון, רק לפי סימון מפורש בכותרת:', 'Seniority, only where explicit in the title:')}{' '}{market.levels.map(([k, n], i) => <span key={k}>{i > 0 && ' · '}{k === 'senior' ? t('בכיר / מוביל', 'Senior / lead') : t('ג׳וניור / התמחות', 'Junior / intern')} ({n})</span>)}{' · '}{t(`${market.total - market.knownLevels} לא סווגו.`, `${market.total - market.knownLevels} unclassified.`)}</p> : <p className="mt-2">{t('אין מספיק כותרות שמציינות רמת ניסיון במפורש כדי להציג התפלגות.', 'Too few titles name a seniority level to show a breakdown.')}</p>}
          {market.knownModels >= 10 && market.knownModels * 2 >= market.total ? <p className="mt-2">{t('מודל עבודה מפורש בשדה המיקום:', 'Work model explicitly stated in the location:')}{' '}{market.models.map(([k, n], i) => <span key={k}>{i > 0 && ' · '}{k === 'hybrid' ? t('היברידי', 'Hybrid') : k === 'remote' ? t('מרחוק', 'Remote') : t('מהמשרד', 'On-site')} ({n})</span>)}{' · '}{t(`${market.total - market.knownModels} לא סווגו.`, `${market.total - market.knownModels} unclassified.`)}</p> : <p className="mt-2">{t('המידע על עבודה היברידית, מרחוק או מהמשרד אינו מלא, ולכן לא מוצגת התפלגות.', 'Work model coverage is too sparse for a hybrid, remote or on-site breakdown.')}</p>}
          <p className="mt-2 text-xs text-[#526b63]">{t('המספרים מייצגים את סריקת CARVIO, לא את כל שוק העבודה. הזמינות במודעת המעסיק עשויה להשתנות.', 'Counts describe the CARVIO snapshot, not the whole job market. Availability can change at the employer.')}</p>
        </details>
      </section>}
      {result.jobs.length === 0 ? <p role="status" className="rounded-2xl bg-white p-4 text-sm">{t('אין כרגע משרות פתוחות במאגר לתחום הזה. נסו חיפוש חופשי.', 'No open jobs in the database for this field right now. Try a free search.')} <Link className="font-bold text-[#0f766e]" href={hub}>{t('לחיפוש', 'Search')}</Link></p> : null}
      {copy && displayedJobs.length > 0 && <div id="profession-listings" className="scroll-mt-4"><h2 className="font-black">{t('משרות מהמאגר', 'Listings from the index')}</h2>{result.total > displayedJobs.length && <p className="text-sm text-[#526b63]">{t(`מוצגות ${displayedJobs.length} משרות מתוך ${result.total}.`, `Showing ${displayedJobs.length} of ${result.total} matching listings.`)}</p>}</div>}
      <ul className="grid gap-3">{displayedJobs.map(job => <li key={job.id} data-indexed-job className="rounded-2xl border border-[#ccfbf1] bg-white p-4 shadow-sm sm:p-5">
        <JobHeading className="flex items-start gap-2 text-lg font-black"><Briefcase size={19} className="mt-1 shrink-0 text-[#0f766e]" /><Link href={`/israel-jobs/job/${encodeURIComponent(job.id)}?lang=${language}`} className="underline-offset-2 hover:underline"><bdi>{job.title}</bdi></Link></JobHeading>
        <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#526b63]"><span className="inline-flex items-center gap-1"><Building2 size={15} /><bdi>{job.company}</bdi></span><span className="inline-flex items-center gap-1"><MapPin size={15} /><bdi>{job.location}</bdi></span></p>
        <p className="mt-1 text-xs text-[#526b63]">{job.postedAt ? t(`פורסמה ${date(job.postedAt)}`, `Posted ${date(job.postedAt)}`) : job.firstSeenAt ? t(`נראתה לראשונה ${date(job.firstSeenAt)}`, `First seen ${date(job.firstSeenAt)}`) : t('תאריך פרסום לא ידוע', 'Posting date unknown')} · {t(`סריקת המאגר: ${updated}`, `Index snapshot: ${updated}`)}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <form action="/api/israel-jobs/open" method="POST"><input type="hidden" name="id" value={job.id} /><input type="hidden" name="q" value={p.role} /><input type="hidden" name="city" value="" /><input type="hidden" name="lang" value={language} /><button type="submit" className="min-h-11 rounded-xl bg-[#0f766e] px-4 text-sm font-extrabold text-white">{t('פתיחה באתר החברה', 'Open at the employer')}</button></form>
          <SaveIndexedJob url={job.url} language={language} />
          <FollowCompany company={job.company} language={language} />
        </div>
      </li>)}</ul>
      {copy && <section className="space-y-3 rounded-2xl bg-white p-4 leading-relaxed" aria-labelledby="profession-guide">
        <h2 id="profession-guide" className="font-black">{t('מה לבדוק במודעות', 'What to look for')}</h2>
        <p>{copy.intro}</p>
        {companyExamples.length > 0 && <p className="text-sm"><strong>{t('מעסיקים בדוגמאות המוצגות:', 'Employers in these listings:')}</strong>{' '}{companyExamples.map((v, i) => <span key={v}>{i !== 0 && ' · '}<bdi>{v}</bdi></span>)}</p>}
        {locationExamples.length > 0 && <p className="text-sm"><strong>{t('מיקומים כפי שהופיעו במודעות:', 'Locations as listed by the employers:')}</strong>{' '}{locationExamples.map((v, i) => <span key={v}>{i !== 0 && ' · '}<bdi>{v}</bdi></span>)}</p>}
        <details className="rounded-lg border border-teal-200 p-2"><summary className="cursor-pointer p-1 font-bold">{copy.question}</summary><p className="p-1">{copy.answer}</p></details>
      </section>}
      <section className="rounded-2xl bg-white p-4 text-sm"><h2 className="font-black">{t('שיתוף', 'Share')}</h2>
        <div className="mt-2 flex flex-wrap gap-2">
          <a className="rounded-lg border border-[#99f6e4] px-3 py-2 font-bold text-[#0f766e]" rel="noopener noreferrer" target="_blank" href={`https://wa.me/?text=${encodeURIComponent(`${t(`משרות ${p.he} בישראל`, `${p.en} jobs in Israel`)} ${shareTagged("whatsapp")}`)}`}>WhatsApp</a>
          <a className="rounded-lg border border-[#99f6e4] px-3 py-2 font-bold text-[#0f766e]" rel="noopener noreferrer" target="_blank" href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareTagged("linkedin"))}`}>LinkedIn</a>
          <a className="rounded-lg border border-[#99f6e4] px-3 py-2 font-bold text-[#0f766e]" rel="noopener noreferrer" target="_blank" href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareTagged("facebook"))}`}>Facebook</a>
        </div></section>
      <section className="grid gap-2"><h2 className="text-sm font-black">{t('תחומים נוספים', 'More fields')}</h2><div className="flex flex-wrap gap-2">{relatedProfessions(slug).map(x => <a data-related-profession key={x.slug} href={jobsUrl(`${JOBS_HUB}/${x.slug}`, language)} className="inline-flex min-h-11 items-center rounded-full border border-[#99f6e4] bg-white px-3 text-xs font-bold text-[#0f766e]">{he ? x.he : x.en}</a>)}</div></section>
      {cityPagesForSlug(slug).length > 0 && <section className="grid gap-2"><h2 className="text-sm font-black">{t('לפי עיר', 'By city')}</h2><div className="flex flex-wrap gap-2">{cityPagesForSlug(slug).map(page => <a data-city-page key={page.city} href={jobsUrl(cityPagePath(page), language)} className="inline-flex min-h-11 items-center rounded-full border border-[#99f6e4] bg-white px-3 text-xs font-bold text-[#0f766e]">{t(`${p.he} ב${SEO_CITIES[page.city].he}`, `${p.en} in ${SEO_CITIES[page.city].en}`)}</a>)}</div></section>}
      <p className="text-xs text-[#526b63]">{t('המשרות נאספות מדפי הקריירה הציבוריים של החברות. לפני הפתיחה אנחנו בודקים שהמשרה עדיין מופיעה אצלן.', 'Jobs come from the companies\u2019 public career pages. Before opening one we check it is still listed.')}</p>
    </div>
  </main>;
}
