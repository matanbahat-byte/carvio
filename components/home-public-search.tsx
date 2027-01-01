"use client";

import { useEffect, useId, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { countryLabel, countryOptions, countryOptionsFor } from '@/lib/country-options';
import type { JobInventorySummary } from '@/lib/daily-alert-inventory';
import { PublicSearchForm } from '@/components/public-search-form';
import { HomeProductDemo } from '@/components/home-product-demo';
import './home-short-phone.css';

const roleSuggestions = [
  ['Software Engineer', 'מהנדס תוכנה'], ['Product Manager', 'מנהל מוצר'], ['Data Analyst', 'אנליסט נתונים'],
  ['Project Manager', 'מנהל פרויקטים'], ['Customer Support', 'תמיכת לקוחות'], ['Sales', 'מכירות'],
  ['Operations Manager', 'מנהל תפעול'], ['HR Business Partner', 'משאבי אנוש'], ['Finance', 'כספים'],
  ['Supply Chain Manager', 'מנהל שרשרת אספקה'], ['QA Engineer', 'בודק תוכנה'], ['Marketing', 'שיווק'],
];
const cities = { 'תל אביב': 'Tel Aviv', 'ירושלים': 'Jerusalem', 'חיפה': 'Haifa', 'הרצליה': 'Herzliya', 'רמת גן': 'Ramat Gan', 'פתח תקווה': 'Petah Tikva', 'באר שבע': 'Beer Sheva', 'נתניה': 'Netanya' };

export function HomePublicSearch({ language }: { language: 'he' | 'en' }) {
  const he = language === 'he';
  const t = (a: string, b: string) => he ? a : b;
  const [inventory, setInventory] = useState<JobInventorySummary | null>(null);
  const [needCountry, setNeedCountry] = useState(false);
  const [needRole, setNeedRole] = useState(false);
  const place = useRef<HTMLSelectElement>(null);
  const countryTouched = useRef(false);
  const suggestions = useId();
  const citySuggestions = useId();
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/israel-jobs/inventory', { signal: controller.signal }).then(r => r.ok ? r.json() : null).then(data => {
      if (data?.inventory && Number.isInteger(data.inventory.jobs) && Number.isInteger(data.inventory.companies) && Number.isFinite(Date.parse(data.inventory.generatedAt))) setInventory(data.inventory);
      if (place.current && !countryTouched.current && !place.current.value && data?.countryHint === 'Israel') place.current.value = 'Israel';
    }).catch(() => { /* Search works without the optional inventory or country hint. */ });
    return () => controller.abort();
  }, []);
  const locale = he ? 'he-IL' : 'en-GB';
  return <div className="p0-search-hero" data-home-public-search>
    <PublicSearchForm surface="home" className="p0-search-form" countries={{}} cities={cities} hasExplicitSearch={false} resumeLabel={t('המשך החיפוש האחרון', 'Continue your last search')}>
      <input type="hidden" name="lang" value={language} />
      <label className="p0-role">{t('איזה תפקיד אתם מחפשים?', 'What role are you looking for?')}
        <input name="q" type="search" list={suggestions} required maxLength={80} autoComplete="off" placeholder={t('למשל: מנהל מוצר', 'e.g. Product Manager')} className={needRole ? 'border-[#a3271f]' : undefined} aria-invalid={needRole || undefined} aria-describedby={needRole ? 'home-role-error' : undefined} onChange={() => { if (needRole) setNeedRole(false); }} onInvalid={event => { event.preventDefault(); setNeedRole(true); }} />
        {needRole && <span id="home-role-error" role="alert" className="mt-1 block text-[.78rem] font-[650] leading-[1.3] text-[#a3271f]">{t('כתבו תפקיד כדי להתחיל לחפש.', 'Type a role to start searching.')}</span>}
      </label>
      <datalist id={suggestions}>{roleSuggestions.flatMap(([en, local]) => [en, local]).map(role => <option key={role} value={role} />)}</datalist>
      <label>{t('מדינה', 'Country')}
        <select ref={place} name="country" required defaultValue={he ? 'Israel' : ''} className={needCountry ? 'border-[#a3271f]' : undefined} aria-invalid={needCountry || undefined} aria-describedby={needCountry ? 'home-country-error' : undefined} onInvalid={event => { event.preventDefault(); setNeedCountry(true); }} onChange={() => { countryTouched.current = true; setNeedCountry(false); }}>
          <option value="">{t('בחרו מדינה', 'Choose')}</option>
          {countryOptionsFor(language).map(country => <option key={country} value={country}>{countryLabel(country, language).replace(/^[\u{1F1E6}-\u{1F1FF}]{2} /u, "")}</option>)}
        </select>
        {needCountry && <span id="home-country-error" role="alert" className="mt-1 block text-[.78rem] font-[650] leading-[1.3] text-[#a3271f]">{t('בחרו מדינה כדי להתחיל לחפש.', 'Choose a country to start searching.')}</span>}
      </label>
      <label>{t('עיר (לא חובה)', 'City (optional)')}
        <input name="city" list={citySuggestions} maxLength={80} autoComplete="off" placeholder={t('למשל: תל אביב', 'e.g. Tel Aviv')} />
      </label>
      <datalist id={citySuggestions}>{Object.entries(cities).map(([local, en]) => <option key={en} value={he ? local : en} />)}</datalist>
      <button className="welcome-search-primary" type="submit" data-landing-action="search"><Search size={19} aria-hidden="true" />{t('חיפוש משרות', 'Search jobs')}</button>
    </PublicSearchForm>
    <p className="p0-search-note">{t('אפשר לחפש בלי הרשמה.', 'No account needed to search.')}</p>
    <HomeProductDemo language={language} />
    {inventory && <p className="p0-index-note" data-home-inventory>
      {t(`${inventory.jobs.toLocaleString(locale)} משרות מ-${inventory.companies.toLocaleString(locale)} חברות במאגר הישראלי`, `${inventory.jobs.toLocaleString(locale)} jobs from ${inventory.companies.toLocaleString(locale)} companies in the Israel index`)}
      {' · '}<time dateTime={inventory.generatedAt}>{new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeZone: 'Asia/Jerusalem' }).format(new Date(inventory.generatedAt))}</time>
      <span>{t(' · בדקו זמינות באתר המעסיק.', ' · Check availability with the employer.')}</span>
    </p>}
  </div>;
}
