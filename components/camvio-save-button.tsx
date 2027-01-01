'use client';
import { useEffect, useState } from 'react';
import { CAMVIO_SAVED_KEY, addSaved, isSaved, parseSaved, removeSaved, type SaveInput } from '@/lib/camvio-saved';
import { trackCamvio } from './camvio-analytics';

// Saving keeps the posting in this browser and nowhere else: no account, no
// server row, no email address. That is the whole storage model on purpose.
export function CamvioSaveButton({ job }: { job: SaveInput }) {
  const [saved, setSaved] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setSaved(isSaved(parseSaved(window.localStorage.getItem(CAMVIO_SAVED_KEY)), job.url));
    setReady(true);
  }, [job.url]);

  const toggle = () => {
    const list = parseSaved(window.localStorage.getItem(CAMVIO_SAVED_KEY));
    if (isSaved(list, job.url)) {
      window.localStorage.setItem(CAMVIO_SAVED_KEY, JSON.stringify(removeSaved(list, job.url)));
      setSaved(false);
      return;
    }
    const next = addSaved(list, job, new Date());
    window.localStorage.setItem(CAMVIO_SAVED_KEY, JSON.stringify(next.list));
    setSaved(true);
    if (next.added) trackCamvio('camvio_job_saved', { track: job.track });
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${job.title} from saved jobs` : `Save ${job.title}`}
      className={`rounded-full border px-3 py-1 text-xs font-bold ${saved ? 'border-amber-500 bg-amber-50 text-amber-900' : 'border-slate-300 text-slate-700 hover:border-slate-400'}`}
    >
      {ready && saved ? 'Saved' : 'Save'}
    </button>
  );
}
