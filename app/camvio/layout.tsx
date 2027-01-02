import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense, type ReactNode } from 'react';
import { CamvioAnalyticsProvider, CamvioBeacon } from '@/components/camvio-analytics';
import { CAMVIO_PRODUCT, camvioFlags } from '@/lib/camvio';
import { CAMVIO_UNIVERSITIES } from '@/lib/camvio-universities';

const TITLE = 'CAMVIO by CARVIO: From Campus to Career';
const DESCRIPTION = 'Internships and entry-level jobs in New York City and New Jersey, matched to your degree, location and graduation date.';

// The root layout's metadata is bilingual CARVIO copy. Every social and search
// surface under /camvio must be English, so the fields are replaced here.
export const metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: '/camvio' },
  openGraph: { title: TITLE, description: DESCRIPTION, url: '/camvio', siteName: 'CAMVIO', type: 'website' as const },
  twitter: { card: 'summary_large_image' as const, title: TITLE, description: DESCRIPTION },
  robots: { index: false, follow: false },
};

export default function CamvioLayout({ children }: { children: ReactNode }) {
  const flags = camvioFlags();
  if (!flags.enabled) notFound();
  return (
    <div lang={CAMVIO_PRODUCT.locale} dir={CAMVIO_PRODUCT.dir} className="min-h-screen bg-slate-50 text-slate-900">
      <CamvioAnalyticsProvider enabled={flags.analytics}>
        <Suspense fallback={null}><CamvioBeacon /></Suspense>
      </CamvioAnalyticsProvider>
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4">
          <Link href="/camvio" className="flex items-baseline gap-2">
            <span className="text-xl font-black tracking-tight text-slate-900">CAMVIO</span>
            <span className="hidden text-xs font-medium uppercase tracking-widest text-amber-600 sm:inline">{CAMVIO_PRODUCT.tagline}</span>
          </Link>
          <nav className="flex items-center gap-3 text-sm font-semibold">
            <Link href="/camvio/jobs" className="rounded-lg px-3 py-2 text-slate-700 hover:bg-slate-100">Browse jobs</Link>
            <Link href="/camvio/jobs#alerts" className="rounded-lg bg-amber-500 px-3 py-2 text-slate-900 hover:bg-amber-400">Get job alerts</Link>
          </nav>
        </div>
      </header>
      {children}
      <footer className="mt-16 border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-8 text-sm text-slate-600">
          <p className="font-semibold text-slate-900">CAMVIO · {CAMVIO_PRODUCT.tagline}</p>
          <p className="mt-1">{CAMVIO_PRODUCT.poweredBy}</p>
          <p className="mt-4 max-w-3xl">{CAMVIO_PRODUCT.disclosure}</p>
          <p className="mt-2 max-w-3xl">
            Job listings link to the employer&apos;s own career page. Experience levels come from the listing text or the
            employer&apos;s own label; always confirm requirements and graduation dates in the original posting.
          </p>
          <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2">
            {CAMVIO_UNIVERSITIES.map(u => (
              <Link key={u.slug} href={`/camvio/${u.slug}`} className="underline underline-offset-4 hover:text-slate-900">
                {u.short}
              </Link>
            ))}
            <Link href="/" className="underline underline-offset-4 hover:text-slate-900">CARVIO</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
