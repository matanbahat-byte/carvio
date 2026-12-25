import { Languages, Search, ShieldCheck } from 'lucide-react';
import type { ReactNode } from 'react';
import { homeSearchCopy } from '@/lib/home-search';

const languages = ['he', 'en'] as const;
function Localized({ field }: { field: keyof typeof homeSearchCopy.en }) {
  return <>{languages.map(lang => <span key={lang} className={`shell-${lang}`} lang={lang}>{homeSearchCopy[lang][field]}</span>)}</>;
}

/** No session data. Immediate links work while the workspace is still loading. */
export function PublicLandingShell({ discovery }: { discovery?: ReactNode }) {
  return <>
    <main className="home-first-loading">
      <header className="welcome-nav home-first-nav"><strong dir="ltr">CARVIO</strong><div className="home-first-nav-actions">
        {languages.map(lang => <a key={lang} className={`home-first-account-link shell-${lang}`} href="#home-account" lang={lang}>{homeSearchCopy[lang].account}</a>)}
        {/* Full navigation re-runs the document's language bootstrap before workspace hydration. */}
        {/* eslint-disable @next/next/no-html-link-for-pages */}
        <a className="home-first-language-link shell-he" href="/?lang=en" hrefLang="en" lang="en"><Languages size={14} aria-hidden="true" />English</a>
        <a className="home-first-language-link shell-en" href="/?lang=he" hrefLang="he" lang="he"><Languages size={14} aria-hidden="true" />עברית</a>
        {/* eslint-enable @next/next/no-html-link-for-pages */}
      </div></header>
      <section className="home-first-hero">
        <div className="home-first-climb" aria-hidden="true"><div className="hero-climb">
          {/* Same local poster and reserved dimensions as the hydrated landing. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/carvio-summit.webp" alt="" width="1008" height="364" decoding="async" />
        </div></div>
        <h1><Localized field="heading" /></h1><p className="home-search-intro"><Localized field="intro" /></p>
        {languages.map(lang => <a key={lang} className={`home-search-primary home-first-loading-action shell-${lang}`} href={`/find?lang=${lang}`} lang={lang}><Search size={19} aria-hidden="true" />{homeSearchCopy[lang].search}</a>)}
        <p className="home-search-free"><ShieldCheck size={16} aria-hidden="true" /><Localized field="free" /></p>
      </section>
    </main>
    {discovery && <div className="access-shell-discovery px-5">{discovery}</div>}
  </>;
}
