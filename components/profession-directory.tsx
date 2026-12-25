"use client";

import { ArrowUpRight, BriefcaseBusiness } from 'lucide-react';
import { emitProductEvent } from '@/lib/product-analytics';
import { directoryProfessions, JOBS_HUB, jobsUrl, type SeoLanguage } from '@/lib/israel-jobs-seo';

export function ProfessionDirectory({ language, featured = false, homepage = false, shell = false }: { shell?: boolean; language: SeoLanguage; featured?: boolean; homepage?: boolean }) {
  const he = language === 'he';
  const heading = he ? 'משרות לפי תחום' : 'Browse jobs by profession';
  const top = directoryProfessions(featured);
  const others = homepage && featured ? directoryProfessions(false).filter(p => !top.some(q => q.slug === p.slug)) : [];
  const track = (method: string) => { if (homepage) emitProductEvent('landing_cta_clicked', { method, screen: 'home' }); };
  const list = (professions: typeof top) => <ul className={homepage ? 'home-profession-grid' : 'mt-1 flex flex-wrap gap-x-2 gap-y-1'}>{professions.map(p => <li key={p.slug}><a className={homepage ? 'home-profession-link' : 'inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-semibold underline decoration-[#78a49a] underline-offset-4 hover:bg-teal-50'} href={jobsUrl(`${JOBS_HUB}/${p.slug}`, language)} onClick={() => track('profession_page')}>
    {homepage && <BriefcaseBusiness aria-hidden="true" size={15} />}<span>{he ? p.he : p.en}</span>{homepage && <ArrowUpRight aria-hidden="true" size={14} />}
  </a></li>)}</ul>;
  return <nav id={homepage && !shell ? "home-professions" : undefined} aria-label={heading} className={homepage ? 'home-profession-card' : 'mx-auto my-4 w-full max-w-5xl rounded-2xl border border-[#b9e5dc] bg-white px-4 py-3 text-start text-[#134e4a]'} lang={language} dir={he ? 'rtl' : 'ltr'} data-home-section={homepage ? 'professions' : undefined} data-profession-directory={featured ? 'featured' : 'all'}>
    <div className="flex flex-wrap items-center justify-between gap-x-3">
      <h2 className={homepage ? '' : 'text-base font-extrabold'}>{heading}</h2>
      {featured && <a className="inline-flex min-h-11 items-center text-sm font-bold underline underline-offset-4" href={`${jobsUrl(JOBS_HUB, language)}#professions`} onClick={() => track('profession_directory')}>{he ? 'לכל התחומים' : 'All professions'}</a>}
    </div>
    {list(top)}
    {others.length > 0 && <details className="home-profession-more"><summary>{he ? 'עוד תחומים' : 'More professions'}</summary>{list(others)}</details>}
  </nav>;
}
