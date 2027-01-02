import Link from 'next/link';
import { CAMVIO_PRODUCT } from '@/lib/camvio';

export const metadata = {
  title: 'Check your inbox | CAMVIO',
  robots: { index: false, follow: false },
};

// The landing page after a sign-in link is requested. It says nothing about whether
// the address has an account, because the request does not either.
export default function CamvioWelcome() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-16">
      <h1 className="text-3xl font-black tracking-tight">Check your inbox</h1>
      <p className="mt-4 text-slate-700">
        If that address can be used, a sign-in link is on its way. The link opens CAMVIO
        and signs you in.
      </p>
      <p className="mt-4 text-sm text-slate-600">
        {CAMVIO_PRODUCT.brand} is built by CARVIO and shares one account with it. Signing in
        here does not sign you up for CARVIO email, and signing in to CARVIO does not send
        you CAMVIO alerts.
      </p>
      <Link href="/camvio/jobs" className="mt-8 inline-block rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold hover:border-slate-400">
        Back to the job search
      </Link>
    </main>
  );
}
