"use client";

import { useId, useLayoutEffect, useRef, useState } from 'react';
import { Search, ShieldCheck } from 'lucide-react';
import { countryLabel, countryOptions } from '@/lib/country-options';
import { chooseHomeCountry, HOME_COUNTRY_PREF, homeFeaturedFields, homeInventoryStatus, homeSearchCopy } from '@/lib/home-search';
import { PublicSearchForm } from '@/components/public-search-form';

const roleSuggestions = [
  ['Software Engineer', 'מהנדס תוכנה'], ['Product Manager', 'מנהל מוצר'], ['Data Analyst', 'אנליסט נתונים'],
  ['Project Manager', 'מנהל פרויקטים'], ['Customer Support', 'תמיכת לקוחות'], ['Sales', 'מכירות'],
  ['Operations Manager', 'מנהל תפעול'], ['HR Business Partner', 'משאבי אנוש'], ['Finance', 'כספים'],
  ['Supply Chain Manager', 'מנהל שרשרת אספקה'], ['QA Engineer', 'בודק תוכנה'], ['Marketing', 'שיווק'],
];
const cities = { 'תל אביב': 'Tel Aviv', 'ירושלים': 'Jerusalem', 'חיפה': 'Haifa', 'הרצליה': 'Herzliya', 'רמת גן': 'Ramat Gan', 'פתח תקווה': 'Petah Tikva', 'באר שבע': 'Beer Sheva', 'נתניה': 'Netanya' };

export function HomePublicSearch({ language, previousCountry }: { language: 'he' | 'en'; previousCountry: string }) {
  const he = language === 'he';
  const copy = homeSearchCopy[language];
  const [inventory, setInventory] = useState<ReturnType<typeof homeInventoryStatus>>(null);
  const [featured, setFeatured] = useState<ReturnType<typeof homeFeaturedFields>>([]);
  const place = useRef<HTMLSelectElement>(null);
  const [destination, setDestination] = useState('');
  const countryTouched = useRef(false);
  const roleSuggestionId = useId();
  const citySuggestions = useId();
  const freeNote = useId();
  const examplesNote = useId();
  useLayoutEffect(() => {
    const controller = new AbortController();
    let preference = '';
    try { preference = localStorage.getItem(HOME_COUNTRY_PREF) ?? ''; } catch { /* No storage required. */ }
    function setInitialCountry(israeliHint: boolean) {
      if (!place.current || countryTouched.current) return;
      const country = chooseHomeCountry(preference, previousCountry, israeliHint);
      if (place.current.value && country.selection !== 'restored') return;
      place.current.value = country.value;
      setDestination(place.current.value);
      place.current.dataset.countrySelection = country.selection;
    }
    // Restore a saved destination immediately. Hebrew and the browser time zone
    // describe the interface/device, not where someone wants to work.
    setInitialCountry(false);
    fetch('/api/israel-jobs/inventory?home=1', { signal: controller.signal }).then(r => r.ok ? r.json() : null).then(data => {
      if (controller.signal.aborted) return;
      setInitialCountry(data?.countryHint === 'Israel');
      const current = homeInventoryStatus(data?.inventory, data?.sample === true);
      setInventory(current);
      setFeatured(current?.jobs ? homeFeaturedFields(data?.featuredFields) : []);
    }).catch(() => { /* Search works without inventory or geolocation. */ });
    return () => controller.abort();
  }, [previousCountry]);

  const showInventory = inventory?.jobs && (!destination || destination === 'Israel');
  const locale = he ? 'he-IL' : 'en-GB';
  const date = inventory && new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'Asia/Jerusalem' }).format(new Date(inventory.generatedAt));
  return <div className="home-search" data-home-public-search>
    <p className="home-search-intro">{copy.intro}</p>
    <p className="home-search-inventory" data-home-section="trust" data-has-intake={Boolean(showInventory && inventory?.new24h)} data-home-inventory={showInventory ? (inventory.jobs ? 'verified' : 'dated') : undefined}>
      {showInventory && inventory ? <>
        {inventory.jobs && <span className="home-search-counts">
          {!inventory.sample && <i data-fresh={inventory.fresh} className="home-search-fresh-dot" aria-hidden="true" />}
          <strong>{inventory.jobs.toLocaleString(locale)}</strong>{inventory.sample ? (he ? ' משרות במדגם בישראל' : ' jobs in Israel sample') : (he ? ' משרות פעילות בסריקה' : ' active listings at scan')}
          {inventory.companies && <> · <b>{inventory.companies.toLocaleString(locale)}</b>{he ? ' חברות' : ' companies'}</>}
        </span>}
        <span className="home-search-checked">{he ? 'עודכן ב־' : 'Updated ' }<time dateTime={inventory.generatedAt}>{date}</time></span>
        {inventory.new24h && <a className="home-search-new" data-home-intake data-ux-action="new_jobs_home" href={`/israel-jobs?${new URLSearchParams({ lang: language, intake: inventory.generatedAt })}`}><strong>{inventory.new24h.toLocaleString(locale)}</strong>{he ? ' נוספו למאגר ב־24 הש׳ שלפני העדכון' : ' added to the index in the 24h before this scan'}<span aria-hidden="true"> ↗</span></a>}
      </> : <span>{he ? 'חפשו לפי תפקיד ומדינה' : 'Find jobs by role and country'}</span>}
    </p>
    <PublicSearchForm surface="home" className="home-search-form" countries={{}} cities={cities} hasExplicitSearch={false} resumeLabel={he ? 'המשך החיפוש האחרון' : 'Continue your last search'} resumeBelow>
      <input type="hidden" name="lang" value={language} />
      <div className="home-search-fields" data-home-section="search">
        <label className="home-search-role">{copy.role}
          <input name="q" type="search" dir="auto" list={roleSuggestionId} required maxLength={80} autoComplete="off" placeholder={he ? 'למשל: מנהל מוצר' : 'e.g. Product Manager'} />
        </label>
        <datalist id={roleSuggestionId}>{roleSuggestions.flat().map(role => <option key={role} value={role} />)}</datalist>
        <label>{he ? 'מדינה' : 'Country'}
          <select ref={place} name="country" required defaultValue="" onChange={event => {
            countryTouched.current = true;
            setDestination(event.currentTarget.value);
            // Remember only the public search country, separately from private workspace data.
            try { localStorage.setItem(HOME_COUNTRY_PREF, event.currentTarget.value); } catch { /* Optional preference. */ }
          }}>
            <option value="">{he ? 'בחירת מדינה' : 'Select'}</option>
            {countryOptions.map(country => <option key={country} value={country}>{countryLabel(country, language).replace(/^[\u{1F1E6}-\u{1F1FF}]{2} /u, '')}</option>)}
          </select>
        </label>
        <label>{he ? 'עיר (לא חובה)' : 'City (optional)'}
          <input name="city" dir="auto" list={destination === 'Israel' ? citySuggestions : undefined} maxLength={80} autoComplete="off" placeholder={he ? 'כל הערים' : 'Any city'} />
        </label>
        <datalist id={citySuggestions}>{Object.entries(cities).map(([local, en]) => <option key={en} value={he ? local : en} />)}</datalist>
        <button className="home-search-primary" type="submit" aria-label={copy.search} aria-describedby={freeNote} data-landing-action="search"><Search size={19} aria-hidden="true" /><span className="home-search-cta-label">{copy.search}</span><span className="home-search-cta-pending" aria-hidden="true">{he ? "מחפשים…" : "Searching…"}</span></button>
      </div>
      <p className="home-search-free" id={freeNote} data-home-section="free-search"><ShieldCheck size={16} aria-hidden="true" />{copy.free}</p>
      <div className="home-search-quick-slot" data-home-section="quick-search"><div className="home-search-featured">
        <span className="home-search-featured-title">{he ? 'חיפוש מהיר' : 'Quick search'}</span>
        {featured.length > 0 ? <><ul>{featured.map(field => <li key={field.slug}>
          <button type="button" data-ux-action="quick_search_home" aria-describedby={examplesNote} onClick={event => {
            const form = event.currentTarget.form;
            const country = place.current;
            const role = form?.elements.namedItem('q');
            if (!form || !country || !(role instanceof HTMLInputElement)) return;
            role.value = field.role;
            // A shortcut supplies the role, never the user's destination.
            if (!country.value) {
              country.focus();
              return;
            }
            form.requestSubmit();
          }}>{he ? field.he : field.en}</button>
        </li>)}</ul>
        <p id={examplesNote} className="home-search-featured-hint">{he ? 'בחרו מדינה כדי להתחיל בחיפוש.' : 'Choose a country to start searching.'}</p></> : <a className="home-search-browse-link" href="#home-professions">{he ? 'עיון במשרות לפי תחום' : 'Browse jobs by profession'}</a>}
      </div></div>
    </PublicSearchForm>
  </div>;
}
