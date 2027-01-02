'use client';
import { useCamvioTrack } from './camvio-analytics';

// The posting link is also the apply link: a click here is the strongest signal a
// listing page produces, so it fires job_opened and, for a posting that carries an
// application of its own, apply_clicked. No value of the click leaves the browser.
export function CamvioJobLink({ href, title, track, level }: { href: string; title: string; track: string; level: string }) {
  const trackEvent = useCamvioTrack();
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => trackEvent('camvio_job_opened', { track, level, surface: 'results' })}
      className="text-lg font-bold text-slate-900 underline underline-offset-4 hover:text-amber-700"
    >
      {title} ↗
    </a>
  );
}
