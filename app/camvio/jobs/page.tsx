import Link from 'next/link';
import inventory from '@/data/nyc-openings.json';
import { CamvioResults } from '@/components/camvio-results';
import { CAMVIO_PRODUCT, camvioFlags, inventoryIsCurrent } from '@/lib/camvio';
import { DEGREE_FAMILIES, CAMVIO_LEVELS, type CamvioLevel } from '@/lib/camvio-fit';
import { camvioAreas, camvioTracks, searchCamvioNow } from '@/lib/camvio-search';
import { usSearchSources } from '@/lib/camvio-market';
import type { MetroJob } from '@/lib/nyc-market';

export const metadata = {
  title: 'Student and graduate jobs in New York and New Jersey | CAMVIO',
  description: 'Search internships and entry-level roles by degree, field and area across New York City and New Jersey.',
  robots: { index: false, follow: false },
};

type Params = Record<string, string | string[] | undefined>;

const field = (params: Params, key: string) => (typeof params[key] === 'string' ? String(params[key]).trim().slice(0, 80) : '');
const input = 'mt-1 block min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-slate-900';
const label = 'text-sm font-semibold text-slate-700';

export default async function CamvioJobs({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const flags = camvioFlags();
  const jobs = inventory.jobs as MetroJob[];
  const current = inventoryIsCurrent(inventory.checked);
  const checkedDate = new Date(inventory.checked).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric', timeZone: 'America/New_York',
  });

  const q = field(params, 'q');
  const area = field(params, 'area');
  const track = field(params, 'track');
  const degree = field(params, 'degree');
  const level = field(params, 'level');
  const page = Number(field(params, 'page')) || 1;
  const unstated = field(params, 'unstated') === '1';
  const query: Record<string, string> = {};
  for (const [k, v] of Object.entries({ q, area, track, degree, level })) if (v) query[k] = v;
  if (unstated) query.unstated = '1';

  if (!flags.inventory) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-3xl font-black tracking-tight">Student job search</h1>
        <p className="mt-4 rounded-2xl border border-slate-200 bg-white p-6 text-slate-700">
          The CAMVIO job inventory is not enabled on this environment yet. Nothing is shown rather than showing listings we
          cannot stand behind.
        </p>
      </main>
    );
  }

  const njCities = new Set(jobs.filter(j => j.location.includes(', NJ')).flatMap(j => j.location.split(' / ').map(part => part.split(',')[0])));
  const externalLocation = area === 'NYC' ? 'New York, NY' : area === 'NJ' ? 'New Jersey' : area ? `${area}, ${njCities.has(area) ? 'NJ' : 'NY'}` : 'New York, NY';
  const externalRole = q || (degree ? (DEGREE_FAMILIES.find(f => f.key === degree)?.roles[0] ?? '') : '');
  const external = { role: externalRole, location: externalLocation, sources: usSearchSources({ role: externalRole, location: externalLocation, radiusMiles: 25, datePosted: '7d', entryLevel: true }) };

  const search = current
    ? searchCamvioNow(jobs, { q, area, track, degree, level, page, studentsOnly: !level, includeUnstated: unstated })
    : { total: 0, page: 1, last: 1, size: 20, results: [] };

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-3xl font-black tracking-tight sm:text-4xl">Find your first job</h1>
      <p className="mt-2 text-slate-700">
        Internships, new-graduate programmes and early-career roles across {CAMVIO_PRODUCT.market}. Direct links to the
        employer&apos;s own career page.
      </p>

      <form action="/camvio/jobs" className="mt-6 grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2 lg:grid-cols-3">
        <label className={label}>Job title or employer
          <input name="q" defaultValue={q} maxLength={80} placeholder="Financial analyst" className={input} />
        </label>
        <label className={label}>Area
          <select name="area" defaultValue={area} className={input}>
            <option value="">New York City and New Jersey</option>
            <option value="NYC">New York City</option>
            <option value="NJ">New Jersey</option>
            {camvioAreas(jobs).filter(c => c !== 'New York').map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <label className={label}>Field
          <select name="track" defaultValue={track} className={input}>
            <option value="">All fields</option>
            {camvioTracks(jobs).map(t => <option key={t} value={t}>{t}</option>)}
          </select>
        </label>
        <label className={label}>Major / field of study
          <select name="degree" defaultValue={degree} className={input}>
            <option value="">Any degree</option>
            {DEGREE_FAMILIES.map(f => <option key={f.key} value={f.key}>{f.label}</option>)}
          </select>
        </label>
        <label className={label}>Experience level
          <select name="level" defaultValue={level} className={input}>
            <option value="">Student and early career only</option>
            {(Object.keys(CAMVIO_LEVELS) as CamvioLevel[]).filter(l => l !== 'E').map(l => (
              <option key={l} value={l}>{CAMVIO_LEVELS[l].label}</option>
            ))}
            <option value="E">Eligibility not stated</option>
          </select>
        </label>
        <label className="flex items-start gap-2 text-sm font-semibold text-slate-700 sm:col-span-2">
          <input type="checkbox" name="unstated" value="1" defaultChecked={unstated} className="mt-1 size-5 accent-amber-500" />
          <span>Also show roles that do not state an experience level. Their own listing does not confirm a student or early-career start, so they are held out of the count above.</span>
        </label>
        <div className="flex items-end gap-3">
          <button className="min-h-11 flex-1 rounded-xl bg-amber-500 px-4 font-bold text-slate-900 hover:bg-amber-400">Search</button>
          <Link href="/camvio/jobs" className="min-h-11 rounded-xl border border-slate-300 px-4 py-3 text-sm font-semibold hover:border-slate-400">Reset</Link>
        </div>
      </form>

      <p className="mt-3 text-xs text-slate-500">
        Employer feeds checked {checkedDate}. Experience levels come from the listing text or the employer&apos;s own label;
        confirm requirements and graduation dates in the original posting.
      </p>

      {!current ? (
        <p className="mt-6 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900">
          The job feed has not been refreshed since {checkedDate}, so listings are paused rather than shown stale.
        </p>
      ) : (
        <CamvioResults rows={search.results} total={search.total} page={search.page} last={search.last} query={query} degree={degree} />
      )}

      <section id="other-sites" className="mt-10 rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-xl font-bold">Search these roles on other sites</h2>
        {external.role ? (
          <>
            <p className="mt-2 text-sm text-slate-700">
              Each link opens that site&apos;s own search in English for <strong>{external.role}</strong> around{' '}
              <strong>{external.location}</strong>. Those sites control their own filters, so check the location shown on the
              results page before reading it.
            </p>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {external.sources.map(source => (
                <li key={source.id} className="rounded-xl border border-slate-200 p-4">
                  <a href={source.url} target="_blank" rel="noopener noreferrer" className="font-bold underline underline-offset-4 hover:text-amber-700">
                    {source.name} ↗
                  </a>
                  <p className="mt-1 text-xs text-slate-600">{source.note}</p>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="mt-2 text-sm text-slate-700">
            Add a job title or pick a major above, and this section opens the same search in English on Indeed, LinkedIn,
            Glassdoor, Google Jobs and Handshake.
          </p>
        )}
      </section>

      <section id="alerts" className="mt-12 rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-xl font-bold">Get new jobs by email</h2>
        <p className="mt-2 text-sm text-slate-700">
          CAMVIO Job Radar is not sending yet. When it opens you will get up to 10 matching roles per email, on the schedule
          you choose, and you can pause or unsubscribe from any of them.
        </p>
      </section>
    </main>
  );
}
