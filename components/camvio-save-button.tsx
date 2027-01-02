'use client';
import { useMemo, useSyncExternalStore } from 'react';
import { CAMVIO_SAVED_KEY, addSaved, isSaved, parseSaved, removeSaved, type SaveInput } from '@/lib/camvio-saved';
import { useCamvioTrack } from './camvio-analytics';

const listeners = new Set<() => void>();
const notify = () => { for (const listener of listeners) listener(); };

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  window.addEventListener('storage', onChange);
  return () => { listeners.delete(onChange); window.removeEventListener('storage', onChange); };
}

const read = () => (typeof window === 'undefined' ? '' : window.localStorage.getItem(CAMVIO_SAVED_KEY) ?? '');
const serverSnapshot = () => '';

// Saving keeps the posting in this browser and nowhere else: no account, no
// server row, no email address. That is the whole storage model on purpose.
export function CamvioSaveButton({ job }: { job: SaveInput }) {
  const raw = useSyncExternalStore(subscribe, read, serverSnapshot);
  const list = useMemo(() => parseSaved(raw), [raw]);
  const saved = isSaved(list, job.url);
  const track = useCamvioTrack();

  const toggle = () => {
    const current = parseSaved(read());
    if (isSaved(current, job.url)) {
      window.localStorage.setItem(CAMVIO_SAVED_KEY, JSON.stringify(removeSaved(current, job.url)));
      notify();
      return;
    }
    const next = addSaved(current, job, new Date());
    window.localStorage.setItem(CAMVIO_SAVED_KEY, JSON.stringify(next.list));
    notify();
    if (next.added) track('camvio_job_saved', { track: job.track });
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${job.title} from saved jobs` : `Save ${job.title}`}
      className={`rounded-full border px-3 py-1 text-xs font-bold ${saved ? 'border-amber-500 bg-amber-50 text-amber-900' : 'border-slate-300 text-slate-700 hover:border-slate-400'}`}
    >
      {saved ? 'Saved' : 'Save'}
    </button>
  );
}
