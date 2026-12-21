import Link from 'next/link';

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

export default function NotFound() {
  return (
    <main className="access-shell grid min-h-svh place-items-center bg-[#f0faf7] px-5 py-12 text-[#18223c]">
      <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-sm sm:p-10">
        <p className="mb-3 text-sm font-bold tracking-wide text-[#0f766e]">CARVIO · 404</p>
        {(['en', 'he'] as const).map((lang) => {
          const copy = content[lang];
          const query = `?lang=${lang}`;
          return (
            <section key={lang} lang={lang} dir={lang === 'he' ? 'rtl' : 'ltr'} className={`shell-${lang}`}>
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
            </section>
          );
        })}
      </div>
    </main>
  );
}
