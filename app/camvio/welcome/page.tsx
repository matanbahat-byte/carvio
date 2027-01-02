import Link from 'next/link';
import { CAMVIO_PRODUCT } from '@/lib/camvio';
import { CamvioConfirm } from '@/components/camvio-confirm';

export const metadata = {
  title: 'Check your inbox | CAMVIO',
  robots: { index: false, follow: false },
};

// The landing page for a sign-in link. With a token it shows a button, so a mail
// scanner that opens the link cannot spend it; without one it says what to expect.
export default async function CamvioWelcome({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const token = typeof params.th === 'string' ? params.th : '';
  return (
    <main className="mx-auto max-w-2xl px-4 py-16">
      <h1 className="text-3xl font-black tracking-tight">{token ? 'One tap to sign in' : 'Check your inbox'}</h1>
      {token ? (
        <CamvioConfirm token={token} />
      ) : (
        <p className="mt-4 text-slate-700">
          If that address can be used, a sign-in link is on its way. The link opens CAMVIO
          and signs you in.
        </p>
      )}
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
