import Link from 'next/link';
import inventory from '@/data/nyc-openings.json';
import { CAMVIO_PRODUCT, inventoryIsCurrent } from '@/lib/camvio';
import { camvioCounts } from '@/lib/camvio-search';
import { CAMVIO_UNIVERSITIES } from '@/lib/camvio-universities';
import type { MetroJob } from '@/lib/nyc-market';

export const metadata = {
  title: 'CAMVIO by CARVIO — From Campus to Career',
  description:
    'Find internships and entry-level jobs in New York City and New Jersey that match your degree, location and graduation date. Free, no signup to search.',
  robots: { index: false, follow: false },
};

export default function CamvioHome() {
  const jobs = inventory.jobs as MetroJob[];
  const current = inventoryIsCurrent(inventory.checked);
  const counts = current ? camvioCounts(jobs, Date.parse(inventory.checked)) : null;
  const checkedDate = new Date(inventory.checked).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric', timeZone: 'America/New_York',
  });

  return (
    <main className="mx-auto max-w-6xl px-4">
      <section className="pt-12 sm:pt-16">
        <p className="inline-flex items-center gap-2 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold uppercase tracking-wider text-amber-800">
          New York City &amp; New Jersey
        </p>
        <h1 className="mt-4 max-w-3xl text-4xl font-black leading-tight tracking-tight sm:text-6xl">
          Your first career starts here.
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-slate-700 sm:text-xl">
          Discover internships and entry-level jobs that match your degree, location and graduation date.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link href="/camvio/jobs" className="rounded-xl bg-amber-500 px-6 py-3 text-base font-bold text-slate-900 hover:bg-amber-400">
            Find my first job
          </Link>
          <Link href="/camvio/jobs#alerts" className="rounded-xl border border-slate-300 bg-white px-6 py-3 text-base font-bold text-slate-800 hover:border-slate-400">
            Get new jobs by email
          </Link>
        </div>
        <p className="mt-3 text-sm text-slate-600">Search without an account. You only sign up when you want alerts or to save a job.</p>
      </section>

      <section className="mt-12 grid gap-4 sm:grid-cols-3">
        {counts ? (
          <>
            <Stat value={counts.openings.toLocaleString('en-US')} label="open roles from employer career pages" />
            <Stat value={counts.employers.toLocaleString('en-US')} label="hiring employers" />
            <Stat value={counts.studentFit.toLocaleString('en-US')} label={`roles with a student or early-career signal, counted from the listings we read on ${checkedDate}`} />
          </>
        ) : (
          <div className="sm:col-span-3 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900">
            The job feed has not been refreshed since {checkedDate}, so counts and listings are paused rather than shown stale.
          </div>
        )}
      </section>
      {counts && (
        <p className="mt-3 text-xs text-slate-500">
          Employer feeds checked {checkedDate} · {counts.nyc.toLocaleString('en-US')} roles list a New York location,{' '}
          {counts.nj.toLocaleString('en-US')} list New Jersey, and a role that lists both is counted in each ·
          Counts come from direct employer career pages, not from aggregator listings.
        </p>
      )}

      <section className="mt-14">
        <h2 className="text-2xl font-bold">How CAMVIO works</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <Step n="1" title="Tell us what you study" body="Pick your degree, field and graduation date. Only the degree and location are needed to start." />
          <Step n="2" title="See roles that actually fit" body="We map your degree to real role families, then show the openings whose own text supports a student or early-career start." />
          <Step n="3" title="Apply at the employer" body="Every listing links straight to the employer's career page. No reposting, no middleman." />
        </div>
      </section>

      <section className="mt-14">
        <h2 className="text-2xl font-bold">Start from your campus</h2>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {CAMVIO_UNIVERSITIES.map(u => (
            <Link key={u.slug} href={`/camvio/${u.slug}`} className="rounded-2xl border border-slate-200 bg-white p-5 hover:border-amber-400">
              <p className="text-lg font-bold">{u.name}</p>
              <p className="mt-1 text-sm text-slate-600">{u.region}</p>
            </Link>
          ))}
        </div>
        <p className="mt-4 text-xs text-slate-500">{CAMVIO_PRODUCT.disclosure}</p>
      </section>

      <section id="alerts" className="mt-14 rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
        <h2 className="text-2xl font-bold">Get new jobs by email</h2>
        <p className="mt-2 max-w-2xl text-slate-700">
          CAMVIO Job Radar sends a short digest of new roles that match your degree and area. Up to 10 jobs, no more than
          the schedule you pick, and you can pause or unsubscribe from every email.
        </p>
        <p className="mt-4 rounded-xl border border-slate-300 bg-slate-50 p-4 text-sm text-slate-700">
          Email alerts open when CAMVIO launches. Nothing is sent to anyone before then, and CARVIO&apos;s own confirmation
          and password emails keep priority over any CAMVIO mail.
        </p>
      </section>
    </main>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <p className="text-3xl font-black tracking-tight">{value}</p>
      <p className="mt-1 text-sm text-slate-600">{label}</p>
    </div>
  );
}

function Step({ n, title, body }: { n: string; title: string; body: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <span className="inline-flex size-8 items-center justify-center rounded-full bg-slate-900 text-sm font-bold text-white">{n}</span>
      <p className="mt-3 font-bold">{title}</p>
      <p className="mt-1 text-sm text-slate-600">{body}</p>
    </div>
  );
}
