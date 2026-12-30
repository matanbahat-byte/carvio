import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { Briefcase, Building2, MapPin } from 'lucide-react';
import { publicIsraelJobsIndex } from '@/lib/public-israel-jobs-data';
import { professionBySlug } from '@/lib/israel-job-professions';
import { JOBS_HUB, SEO_ORIGIN, jobsAlternates, jobsUrl, relatedProfessions, seoLanguage } from '@/lib/israel-jobs-seo';
import { cityCopy, cityInventory } from '@/lib/seo-city-pages';
import { SEO_CITIES, SEO_CITY_PAGES, cityPageByPath, cityPagePath, otherCityPages, type CityPage } from '@/lib/seo-city-paths';
import { SaveIndexedJob } from '@/components/save-indexed-job';
import { FollowCompany } from '@/components/follow-company';

// City pages read the committed snapshot only, like the profession pages above them.
export const dynamicParams = false;
export function generateStaticParams() { return SEO_CITY_PAGES.map(page => ({ slug: page.slug, city: page.city })); }

const cityPageFor = (slug: string, city: string): CityPage => {
  const page = cityPageByPath(slug, city);
  if (!page) notFound();
  return page;
};

export async function generateMetadata({ params, searchParams }: { params: Promise<{ slug: string; city: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }): Promise<Metadata> {
  const page = cityPageFor((await params).slug, (await params).city);
  const profession = professionBySlug(page.slug); if (!profession) return {};
  const language = seoLanguage((await searchParams).lang);
  const he = language === 'he';
  const inventory = cityInventory(page);
  const date = new Date(publicIsraelJobsIndex.generatedAt);
  const updatedHe = date.toLocaleDateString('he-IL', { timeZone: 'Asia/Jerusalem', day: 'numeric', month: 'long' });
  const updatedEn = date.toLocaleDateString('en-GB', { timeZone: 'Asia/Jerusalem', day: 'numeric', month: 'long' });
  const copy = cityCopy(page, language, { cityHe: SEO_CITIES[page.city].he, cityEn: SEO_CITIES[page.city].en, professionHe: profession.he, professionEn: profession.en, total: inventory.total, companies: inventory.companies, updatedHe, updatedEn });
  const alternates = jobsAlternates(cityPagePath(page), language);
  const shareImage = { url: `${SEO_ORIGIN}/carvio-og.png`, width: 1200, height: 630, alt: he ? 'CARVIO — חיפוש עבודה במקום אחד' : 'CARVIO — job search in one place' };
  return { title: copy.title, description: copy.description, alternates, openGraph: { title: copy.title, description: copy.description, url: alternates.canonical, siteName: 'CARVIO', type: 'website', locale: he ? 'he_IL' : 'en_US', images: [shareImage] }, twitter: { card: 'summary_large_image', title: copy.title, description: copy.description, images: [shareImage.url] } };
}

export default async function CityJobs({ params, searchParams }: { params: Promise<{ slug: string; city: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const page = cityPageFor((await params).slug, (await params).city);
  const profession = professionBySlug(page.slug); if (!profession) notFound();
  const language = seoLanguage((await searchParams).lang); const he = language === 'he';
  const t = (a: string, b: string) => (he ? a : b);
  const city = SEO_CITIES[page.city];
  const inventory = cityInventory(page);
  const date = new Date(publicIsraelJobsIndex.generatedAt);
  const updated = date.toLocaleDateString(he ? 'he-IL' : 'en-GB', { timeZone: 'Asia/Jerusalem', day: 'numeric', month: 'long' });
  const updatedFull = new Intl.DateTimeFormat(he ? 'he-IL' : 'en-GB', { timeZone: 'Asia/Jerusalem', day: 'numeric', month: 'long', year: 'numeric' }).format(date);
  const copy = cityCopy(page, language, { cityHe: city.he, cityEn: city.en, professionHe: profession.he, professionEn: profession.en, total: inventory.total, companies: inventory.companies, updatedHe: updated, updatedEn: updated });
  const formatNumber = (n: number) => n.toLocaleString(he ? 'he-IL' : 'en-GB');
  const jobDate = (iso: string | null | undefined) => iso ? new Date(iso).toLocaleDateString(he ? 'he-IL' : 'en-GB', { timeZone: 'Asia/Jerusalem', day: 'numeric', month: 'short' }) : '';
  const hub = jobsUrl(JOBS_HUB, language);
  const path = cityPagePath(page);
  const professionPath = `${JOBS_HUB}/${profession.slug}`;
  const professionHref = jobsUrl(professionPath, language);
  const shareUrl = SEO_ORIGIN + jobsUrl(path, language);
  const alternate = he ? 'en' : 'he';
  const displayedJobs = inventory.jobs.slice(0, 50);
  const breadcrumb = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: t('כל המשרות בישראל', 'All jobs in Israel'), item: SEO_ORIGIN + hub },
    { '@type': 'ListItem', position: 2, name: he ? profession.he : profession.en, item: SEO_ORIGIN + professionHref },
    { '@type': 'ListItem', position: 3, name: he ? `ב${city.he}` : `in ${city.en}`, item: shareUrl },
  ] };
  const shareTagged = (channel: string) => { const u = new URL(shareUrl); u.searchParams.set('utm_source', 'share'); u.searchParams.set('utm_medium', channel); u.searchParams.set('utm_campaign', 'city'); return u.toString(); };
  return <main lang={language} dir={he ? 'rtl' : 'ltr'} className="min-h-screen bg-[#f0faf7] px-4 py-6 text-[#18223c] sm:px-8" data-city-page={`${page.slug}:${page.city}`}>
    <div className="mx-auto max-w-4xl space-y-5">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb).replace(/</g, '\\u003c') }} />
      <div className="flex flex-wrap items-center justify-between gap-x-4 text-sm font-bold text-[#0f766e]">
        <nav aria-label={t('נתיב ניווט', 'Breadcrumb')}><ol className="flex flex-wrap items-center gap-x-2">
          <li><a className="inline-flex min-h-11 items-center underline underline-offset-4" href={hub}>{t('כל המשרות בישראל', 'All jobs in Israel')}</a></li>
          <li><span aria-hidden="true">/ </span><a className="inline-flex min-h-11 items-center underline underline-offset-4" href={professionHref}>{he ? profession.he : profession.en}</a></li>
          <li><span aria-hidden="true">/ </span><span aria-current="page">{city.he && he ? city.he : city.en}</span></li>
        </ol></nav>
        <a className="inline-flex min-h-11 items-center underline underline-offset-4" href={jobsUrl(path, alternate)} hrefLang={alternate} lang={alternate}>{he ? 'English' : 'עברית'}</a>
      </div>
      <header>
        <h1 className="text-3xl font-black">{copy.heading}</h1>
        <p className="mt-2 font-semibold text-[#36574e]" data-city-jobs-count={inventory.total}>{t(`${formatNumber(inventory.total)} משרות ב${city.he} מתוך ${formatNumber(inventory.nationwide)} בתחום בישראל, מ־${formatNumber(inventory.companies)} מעסיקים בסריקה האחרונה (${updated}).`, `${formatNumber(inventory.total)} roles in ${city.en} out of ${formatNumber(inventory.nationwide)} nationwide, from ${formatNumber(inventory.companies)} employers in the latest snapshot (${updated}).`)}</p>
        <p className="mt-1 text-sm text-[#526b63]">{t(`ב־7 הימים עד לסריקה פורסמו ${formatNumber(inventory.postedWeek)} משרות בעיר לפי תאריך המעסיק. הזמינות עשויה להשתנות; בפתיחה באתר המעסיק מתבצעת בדיקה נוספת.`, `${formatNumber(inventory.postedWeek)} of the city roles carry an employer posting date inside the seven days before this snapshot. Availability can change; we check again when you open the listing.`)}</p>
        <div className="mt-2 flex flex-wrap gap-x-4 text-sm font-bold text-[#0f766e]">
          {displayedJobs.length > 0 && <a className="inline-flex min-h-11 items-center underline underline-offset-4" href="#city-listings">{t('למשרות', 'See listings')}</a>}
          <a className="inline-flex min-h-11 items-center underline underline-offset-4" href={professionHref}>{t(`כל המשרות בתחום בישראל`, `All ${profession.en} jobs in Israel`)}</a>
        </div>
      </header>
      <section className="space-y-3 rounded-2xl bg-white p-4 leading-relaxed" aria-labelledby="city-guide">
        <h2 id="city-guide" className="font-black">{t('מה לבדוק במודעות', 'What to look for')}</h2>
        <p>{copy.intro}</p>
        {inventory.topEmployers.length > 0 && <p className="text-sm"><strong>{t('מעסיקים עם הכי הרבה משרות בעיר במאגר:', 'Employers with the most city listings in this snapshot:')}</strong>{' '}{inventory.topEmployers.map(([company, n], i) => <span key={company}>{i > 0 && ' · '}<bdi>{company}</bdi> ({n})</span>)}</p>}
        <details className="rounded-lg border border-teal-200 p-2"><summary className="cursor-pointer p-1 font-bold">{copy.question}</summary><p className="p-1">{copy.answer}</p></details>
        <p className="text-xs text-[#526b63]">{t(`המספרים מייצגים את סריקת CARVIO (${updatedFull}), לא את כל שוק העבודה.`, `Counts describe the CARVIO snapshot (${updatedFull}), not the whole job market.`)}</p>
      </section>
      {displayedJobs.length === 0
        ? <p role="status" className="rounded-2xl bg-white p-4 text-sm">{t('אין כרגע משרות פתוחות בעיר הזו במאגר. אפשר לעבור לעמוד המקצוע הארצי.', 'No open roles in this city in the index right now. The nationwide profession page may have more.')} <Link className="font-bold text-[#0f766e]" href={professionHref}>{t('לעמוד המקצוע', 'Open the profession page')}</Link></p>
        : <div id="city-listings" className="scroll-mt-4 space-y-2"><h2 className="font-black">{t('משרות מהמאגר בעיר', 'Listings in the city')}</h2>{inventory.total > displayedJobs.length && <p className="text-sm text-[#526b63]">{t(`מוצגות ${displayedJobs.length} משרות מתוך ${inventory.total}.`, `Showing ${displayedJobs.length} of ${inventory.total} matching listings.`)}</p>}</div>}
      <ul className="grid gap-3">{displayedJobs.map(job => <li key={job.id} data-indexed-job className="rounded-2xl border border-[#ccfbf1] bg-white p-4 shadow-sm sm:p-5">
        <h3 className="flex items-start gap-2 text-lg font-black"><Briefcase size={19} className="mt-1 shrink-0 text-[#0f766e]" /><Link href={`/israel-jobs/job/${encodeURIComponent(job.id)}?lang=${language}`} className="underline-offset-2 hover:underline"><bdi>{job.title}</bdi></Link></h3>
        <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#526b63]"><span className="inline-flex items-center gap-1"><Building2 size={15} /><bdi>{job.company}</bdi></span><span className="inline-flex items-center gap-1"><MapPin size={15} /><bdi>{job.location}</bdi></span></p>
        <p className="mt-1 text-xs text-[#526b63]">{job.postedAt ? t(`פורסמה ${jobDate(job.postedAt)}`, `Posted ${jobDate(job.postedAt)}`) : job.firstSeenAt ? t(`נראתה לראשונה ${jobDate(job.firstSeenAt)}`, `First seen ${jobDate(job.firstSeenAt)}`) : t('תאריך פרסום לא ידוע', 'Posting date unknown')} · {t(`סריקת המאגר: ${updated}`, `Index snapshot: ${updated}`)}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <form action="/api/israel-jobs/open" method="POST"><input type="hidden" name="id" value={job.id} /><input type="hidden" name="q" value={profession.role} /><input type="hidden" name="city" value={city.en} /><input type="hidden" name="lang" value={language} /><button type="submit" className="min-h-11 rounded-xl bg-[#0f766e] px-4 text-sm font-extrabold text-white">{t('פתיחה באתר החברה', 'Open at the employer')}</button></form>
          <SaveIndexedJob url={job.url} language={language} />
          <FollowCompany company={job.company} language={language} />
        </div>
      </li>)}</ul>
      <section className="rounded-2xl bg-white p-4 text-sm"><h2 className="font-black">{t('שיתוף', 'Share')}</h2>
        <div className="mt-2 flex flex-wrap gap-2">
          <a className="rounded-lg border border-[#99f6e4] px-3 py-2 font-bold text-[#0f766e]" rel="noopener noreferrer" target="_blank" href={`https://wa.me/?text=${encodeURIComponent(`${copy.heading} ${shareTagged('whatsapp')}`)}`}>WhatsApp</a>
          <a className="rounded-lg border border-[#99f6e4] px-3 py-2 font-bold text-[#0f766e]" rel="noopener noreferrer" target="_blank" href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareTagged('linkedin'))}`}>LinkedIn</a>
        </div></section>
      <section className="grid gap-2">
        <h2 className="text-sm font-black">{t('המשך חיפוש', 'Keep looking')}</h2>
        <div className="flex flex-wrap gap-2">
          <a data-profession-parent href={professionHref} className="inline-flex min-h-11 items-center rounded-full border border-[#99f6e4] bg-white px-3 text-xs font-bold text-[#0f766e]">{t(`${profession.he} בכל הארץ`, `${profession.en} nationwide`)}</a>
          {otherCityPages(profession.slug).map(other => <a key={other.city} data-city-sibling href={jobsUrl(cityPagePath(other), language)} className="inline-flex min-h-11 items-center rounded-full border border-[#99f6e4] bg-white px-3 text-xs font-bold text-[#0f766e]">{t(`${professionBySlug(other.slug)?.he ?? other.slug} ב${SEO_CITIES[other.city].he}`, `${professionBySlug(other.slug)?.en ?? other.slug} in ${SEO_CITIES[other.city].en}`)}</a>)}
        </div>
        <div className="mt-2 flex flex-wrap gap-2">{relatedProfessions(profession.slug).map(x => <a key={x.slug} data-related-profession href={jobsUrl(`${JOBS_HUB}/${x.slug}`, language)} className="inline-flex min-h-11 items-center rounded-full border border-[#99f6e4] bg-white px-3 text-xs font-bold text-[#0f766e]">{he ? x.he : x.en}</a>)}</div>
      </section>
      <p className="text-xs text-[#526b63]">{t('המשרות נאספות מדפי הקריירה הציבוריים של החברות. לפני הפתיחה אנחנו בודקים שהמשרה עדיין מופיעה אצלן.', 'Jobs come from the companies’ public career pages. Before opening one we check it is still listed.')}</p>
    </div>
  </main>;
}
