import Link from 'next/link';
import { notFound } from 'next/navigation';
import inventory from '@/data/nyc-openings.json';
import { CAMVIO_PRODUCT, camvioFlags, inventoryIsCurrent } from '@/lib/camvio';
import { degreeFamily, degreeMatch } from '@/lib/camvio-fit';
import { camvioUniversity, CAMVIO_UNIVERSITIES } from '@/lib/camvio-universities';
import type { MetroJob } from '@/lib/nyc-market';

export const dynamicParams = false;

export function generateStaticParams() {
  return CAMVIO_UNIVERSITIES.map(u => ({ university: u.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ university: string }> }) {
  const { university } = await params;
  const campus = camvioUniversity(university);
  if (!campus) return { title: 'CAMVIO' };
  return {
    title: `Jobs for ${campus.name} students and graduates | CAMVIO`,
    description: `Internships and entry-level roles near ${campus.name}, matched to the fields the campus covers.`,
    robots: { index: false, follow: false },
  };
}

export default async function CampusPage({ params }: { params: Promise<{ university: string }> }) {
  const { university } = await params;
  const campus = camvioUniversity(university);
  if (!campus) notFound();
  const flags = camvioFlags();
  const jobs = inventory.jobs as MetroJob[];
  const current = inventoryIsCurrent(inventory.checked) && flags.inventory;

  const ranked = current
    ? jobs
        .filter(j => j.location.split(' / ').some(part => campus.area === 'NJ' ? part.endsWith(', NJ') : part.endsWith(', NY')))
        .map(j => ({ job: j, score: Math.max(...campus.majors.map(m => degreeMatch(j, m).score)) }))
        .filter(r => r.score > 0)
        .sort((a, b) => b.score - a.score || Date.parse(b.job.date) - Date.parse(a.job.date))
        .slice(0, 6)
    : [];

  const tracked = (degree?: string) => {
    const p = new URLSearchParams({ area: campus.area });
    if (degree) p.set('degree', degree);
    p.set('utm_source', 'camvio');
    p.set('utm_medium', 'campus');
    p.set('utm_campaign', campus.slug);
    return `/camvio/jobs?${p.toString()}`;
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <p className="text-xs font-bold uppercase tracking-widest text-amber-700">Campus page</p>
      <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Jobs for {campus.name} students and graduates</h1>
      <p className="mt-2 text-slate-700">
        Entry-level roles and internships around {campus.region}, matched to the fields this page covers.
      </p>

      <section className="mt-8">
        <h2 className="text-xl font-bold">Fields this page covers</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {campus.majors.map(key => {
            const family = degreeFamily(key);
            if (!family) return null;
            return (
              <Link key={key} href={tracked(key)} className="rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-semibold hover:border-amber-400">
                {family.label}
              </Link>
            );
          })}
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-bold">Roles hiring now</h2>
        {!current ? (
          <p className="mt-3 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900">
            Listings are paused until the employer feeds are refreshed. We do not show unverified openings.
          </p>
        ) : ranked.length === 0 ? (
          <p className="mt-3 rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-700">
            No roles in this area carry a matching signal right now. Browse everything instead.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
            {ranked.map(({ job, score }) => (
              <li key={job.url} className="p-4 sm:p-5">
                <a href={job.url} target="_blank" rel="noopener noreferrer" className="text-lg font-bold underline underline-offset-4 hover:text-amber-700">
                  {job.title} ↗
                </a>
                <p className="mt-1 text-slate-700">{job.company} · {job.location}</p>
                <p className="mt-1 text-sm text-slate-600">
                  {job.track} · Posted {job.date.slice(0, 10)}
                  {score === 3 ? ' · Title matches a covered field' : ' · Related job family'}
                </p>
              </li>
            ))}
          </ul>
        )}
        <Link href={tracked()} className="mt-5 inline-block rounded-xl bg-amber-500 px-6 py-3 font-bold text-slate-900 hover:bg-amber-400">
          Search all {campus.short} roles
        </Link>
      </section>

      <section className="mt-12 rounded-2xl border border-slate-200 bg-white p-6">
        <p className="text-sm text-slate-700">{CAMVIO_PRODUCT.disclosure}</p>
        <p className="mt-2 text-xs text-slate-500">
          No university logo, brand asset or partnership claim is used on this page. Degree programmes listed here are the
          fields CAMVIO maps jobs to, not an official statement from the university.
        </p>
      </section>
    </main>
  );
}
