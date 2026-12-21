'use client';

import Link from 'next/link';
import { useSyncExternalStore } from 'react';

const content = {
  en: {
    heading: 'Page not found',
    description: 'This link may be out of date, or the job may no longer be listed.',
    home: 'Back to CARVIO home',
    jobs: 'Browse open jobs',
  },
  he: {
    heading: 'הדף לא נמצא',
    description: 'ייתכן שהקישור לא מעודכן או שהמשרה כבר לא מופיעה באתר.',
    home: 'חזרה לדף הבית של CARVIO',
    jobs: 'למשרות הפתוחות',
  },
};

type Language = keyof typeof content;
const subscribe = () => () => {};
const serverLanguage = (): Language => 'en';

function browserLanguage(): Language {
  const query = new URLSearchParams(window.location.search).get('lang');
  if (query === 'he' || query === 'en') return query;
  try {
    const saved = window.localStorage.getItem('carvio.language.v1');
    if (saved === 'he' || saved === 'en') return saved;
  } catch {
    // Browser storage may be unavailable. Fall back to the browser language.
  }
  return /^(he|iw)\b/i.test(window.navigator.language) ? 'he' : 'en';
}

export default function NotFound() {
  const lang = useSyncExternalStore(subscribe, browserLanguage, serverLanguage);
  const copy = content[lang];
  const query = `?lang=${lang}`;
  return (
    <main lang={lang} dir={lang === 'he' ? 'rtl' : 'ltr'} className="access-shell grid min-h-svh place-items-center px-5 py-12" style={{ direction: lang === 'he' ? 'rtl' : 'ltr', textAlign: 'start' }}>
      <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-sm sm:p-10">
        <p className="mb-3 text-sm font-bold tracking-wide text-[#0f766e]" dir="ltr">CARVIO · 404</p>
        <h1 className="text-3xl font-black">{copy.heading}</h1>
        <p className="mt-3 leading-relaxed text-[#526b63]">{copy.description}</p>
        <nav className="access-shell-actions">
          <Link className="access-shell-action access-shell-action-primary px-4 text-center" href={`/${query}`}>
            {copy.home}
          </Link>
          <Link className="access-shell-action px-4 text-center" href={`/israel-jobs${query}`}>
            {copy.jobs}
          </Link>
        </nav>
      </div>
    </main>
  );
}
