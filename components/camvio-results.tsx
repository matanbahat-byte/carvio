import Link from 'next/link';
import { CamvioZeroResults } from '@/components/camvio-analytics';
import { CamvioJobLink } from '@/components/camvio-job-link';
import { CamvioSaveButton } from '@/components/camvio-save-button';
import { camvioLevelLabel, degreeFamily } from '@/lib/camvio-fit';
import type { CamvioRow } from '@/lib/camvio-search';

// A posting date with its year, read the same way on every card. The feed dates are
// ISO strings, so the day is taken as written rather than re-interpreted in a timezone.
const postedOn = (value: string) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return 'an unknown date';
  const month = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][Number(match[2]) - 1] || match[2];
  return `${month} ${Number(match[3])}, ${match[1]}`;
};

export function CamvioResults({ rows, total, page, last, query, degree }: {
  rows: CamvioRow[]; total: number; page: number; last: number;
  query: Record<string, string>; degree?: string;
}) {
  const href = (n: number) => '/camvio/jobs?' + new URLSearchParams({ ...query, page: String(n) }).toString();
  const family = degree ? degreeFamily(degree) : undefined;

  return (
    <div>
      <p className="mt-4 text-sm font-semibold text-slate-700">
        {total.toLocaleString('en-US')} {total === 1 ? 'role' : 'roles'}
        {family ? <> matching <span className="text-slate-900">{family.label}</span></> : null}
      </p>
      {rows.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-6">
          <CamvioZeroResults surface="results" />
          <p className="font-bold">No roles match these filters yet.</p>
          <p className="mt-2 text-sm text-slate-600">
            Try a wider area, a different field, or clear the degree filter. We do not pad results with roles that do not fit.
          </p>
          <Link href="/camvio/jobs" className="mt-4 inline-block rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold hover:border-slate-400">
            Clear all filters
          </Link>
        </div>
      ) : (
        <ul className="mt-3 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
          {rows.map(({ job, level, degreeScore }) => (
            <li key={job.url} className="p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <CamvioJobLink href={job.url} title={job.title} track={job.track} level={level} />
                <CamvioSaveButton job={{ url: job.url, title: job.title, company: job.company, location: job.location, track: job.track, date: job.date }} />
              </div>
              <p className="mt-1 text-slate-700">{job.company} · {job.location}</p>
              <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-600">
                <span>{job.track}</span>
                <span>Posted {postedOn(job.date)}</span>
                {level !== 'E' && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900">
                    {camvioLevelLabel(level)}
                  </span>
                )}
                {degreeScore === 3 && <span className="text-xs font-semibold text-slate-700">Title matches this field</span>}
                {degreeScore === 2 && <span className="text-xs font-semibold text-slate-700">Related job family</span>}
              </p>
            </li>
          ))}
        </ul>
      )}
      {last > 1 && (
        <div className="mt-4 flex items-center gap-3">
          {page > 1 && <Link href={href(page - 1)} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold hover:border-slate-400">Previous</Link>}
          <span className="text-sm text-slate-600">Page {page} of {last}</span>
          {page < last && <Link href={href(page + 1)} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold hover:border-slate-400">Next</Link>}
        </div>
      )}
    </div>
  );
}
