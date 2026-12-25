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
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/carvio-summit.webp" alt="" width="1008" height="364" decoding="async" />
        </div></div>
        <h1><Localized field="heading" /></h1>
        {languages.map(lang => {
          const he = lang === 'he', copy = homeSearchCopy[lang];
          return <div className={`home-search home-loading-form shell-${lang}`} lang={lang} key={lang}>
            <p className="home-search-intro">{copy.intro}</p>
            <p className="home-search-inventory">{he ? 'חפשו לפי תפקיד ומדינה' : 'Find jobs by role and country'}</p>
            <div className="home-search-form">
              <div className="home-search-fields">
                <label className="home-search-role" aria-hidden="true">{copy.role}<input type="search" disabled placeholder={he ? 'למשל: מנהל מוצר' : 'e.g. Product Manager'} /></label>
                <label aria-hidden="true">{he ? 'מדינה' : 'Country'}<select disabled><option>{he ? 'בחירת מדינה' : 'Select'}</option></select></label>
                <label aria-hidden="true">{he ? 'עיר (לא חובה)' : 'City (optional)'}<input disabled placeholder={he ? 'כל הערים' : 'Any city'} /></label>
                <a className="home-search-primary home-first-loading-action" href={`/find?lang=${lang}`}><Search size={19} aria-hidden="true" /><span className="home-search-cta-label">{copy.search}</span><span className="home-search-cta-pending" aria-hidden="true">{he ? 'מחפשים…' : 'Searching…'}</span></a>
              </div>
              <p className="home-search-free"><ShieldCheck size={16} aria-hidden="true" />{copy.free}</p>
              <div className="home-search-quick-slot" aria-hidden="true" />
            </div>
          </div>;
        })}
      </section>
    </main>
    {discovery && <div className="access-shell-discovery px-5">{discovery}</div>}
  </>;
}
