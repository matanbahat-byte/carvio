'use client';
import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useRef } from 'react';
import {
  camvioAnalyticsAllowed, camvioDevice, camvioProps, eventForPath, newVisitorId,
  type CamvioEvent, type CamvioProps,
} from '@/lib/camvio-analytics';

const VISITOR_KEY = 'camvio.visitor.v1';
// The server decides whether the flag is on; the beacon carries that decision here.
let analyticsOn = false;

export function trackCamvio(name: CamvioEvent, input: Record<string, unknown> = {}) {
  if (typeof window === 'undefined' || !analyticsOn) return;
  const params = new URLSearchParams(window.location.search);
  const team = params.get('camvio_team') === '1' || window.localStorage.getItem('camvio.team') === '1';
  if (team) window.localStorage.setItem('camvio.team', '1');
  let visitor = window.localStorage.getItem(VISITOR_KEY);
  if (!visitor) { visitor = newVisitorId(); window.localStorage.setItem(VISITOR_KEY, visitor); }
  const allowed = camvioAnalyticsAllowed({
    enabled: true, team,
    doNotTrack: navigator.doNotTrack === '1' || (window as unknown as { doNotTrack?: string }).doNotTrack === '1',
    userAgent: navigator.userAgent,
  });
  if (!allowed) return;
  const props: CamvioProps = camvioProps({
    ...input, visitor, device: camvioDevice(navigator.userAgent),
    source: params.get('utm_source') || undefined, campaign: params.get('utm_campaign') || undefined,
  });
  try {
    void fetch('/api/camvio-events', {
      method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name, props }),
    });
  } catch { /* analytics never breaks a page */ }
}

// One beacon per CAMVIO surface. The path decides the event, so a new page cannot
// ship without a page view as long as it lives under /camvio.
export function CamvioBeacon({ surface, enabled }: { surface?: string; enabled: boolean }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const fired = useRef('');
  analyticsOn = enabled;
  useEffect(() => {
    const event = eventForPath(pathname);
    if (!event) return;
    const key = `${event}:${pathname}:${params.toString()}`;
    if (fired.current === key) return;
    fired.current = key;
    const returning = window.localStorage.getItem('camvio.returned') === '1';
    trackCamvio(event, {
      surface: surface || event.replace('camvio_', ''),
      page: pathname,
      university: pathname.split('/')[2] || undefined,
      degree: params.get('degree') || undefined,
      track: params.get('track') || undefined,
      area: params.get('area') || undefined,
      results: params.get('results') || undefined,
      returning,
    });
    if (!returning) window.localStorage.setItem('camvio.returned', '1');
    else trackCamvio('camvio_return_visit', { page: pathname });
  }, [pathname, params, surface, enabled]);
  return null;
}
