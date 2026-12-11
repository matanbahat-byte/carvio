import { indexedJobDates } from '@/lib/indexed-job-dates';

export function IndexedJobDates({ job, language, asOf }: {
  job: Parameters<typeof indexedJobDates>[0]; language: 'en' | 'he'; asOf: number;
}) {
  const dates = indexedJobDates(job, asOf);
  const he = language === 'he';
  const format = new Intl.DateTimeFormat(he ? 'he-IL' : 'en-GB', { timeZone: 'Asia/Jerusalem', day: 'numeric', month: 'short', year: 'numeric' });
  const time = (iso: string) => <time dateTime={iso}>{format.format(new Date(iso))}</time>;
  return <p className="mt-1 text-xs text-[#526b63]" data-job-dates>
    {dates.published ? <>{he ? 'פורסמה' : 'Posted'} {time(dates.published)}</> : he ? 'תאריך פרסום לא ידוע' : 'Posting date unknown'}
    {!dates.published && dates.firstSeen && <> · {he ? 'נראתה לראשונה' : 'First seen'} {time(dates.firstSeen)}</>}
    {dates.verified && <> · {he ? 'אומתה לאחרונה' : 'Last verified'} {time(dates.verified)}</>}
  </p>;
}
