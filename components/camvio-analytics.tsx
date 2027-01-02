'use client';
import { usePathname, useSearchParams } from 'next/navigation';
import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react';
import {
  camvioAnalyticsAllowed, camvioDevice, camvioProps, eventForPath, newVisitorId,
  type CamvioEvent, type CamvioProps,
} from '@/lib/camvio-analytics';

const VISITOR_KEY = 'camvio.visitor.v1';

// The server decides whether the flag is on and passes the decision down, so a
// component never has to guess and nothing is stored in module scope.
const AnalyticsEnabled = createContext(false);

export function CamvioAnalyticsProvider({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  return <AnalyticsEnabled.Provider value={enabled}>{children}</AnalyticsEnabled.Provider>;
}

export function trackCamvio(name: CamvioEvent, input: Record<string, unknown> = {}, enabled = false) {
  if (typeof window === 'undefined' || !enabled) return;
  const params = new URLSearchParams(window.location.search);
  const team = params.get('camvio_team') === '1' || window.localStorage.getItem('camvio.team') === '1';
  if (team) window.localStorage.setItem('camvio.team', '1');
  let visitor = window.localStorage.getItem(VISITOR_KEY);
  if (!visitor) { visitor = newVisitorId(); window.localStorage.setItem(VISITOR_KEY, visitor); }
  const allowed = camvioAnalyticsAllowed({
    enabled, team,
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

export function useCamvioTrack() {
  const enabled = useContext(AnalyticsEnabled);
  return (name: CamvioEvent, props: Record<string, unknown> = {}) => trackCamvio(name, props, enabled);
}

// One beacon per CAMVIO surface. The path decides the event, so a new page cannot
// ship without a page view as long as it lives under /camvio.
export function CamvioBeacon({ surface }: { surface?: string }) {
  const enabled = useContext(AnalyticsEnabled);
  const pathname = usePathname();
  const params = useSearchParams();
  const fired = useRef('');

  useEffect(() => {
    if (!enabled) return;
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
    }, enabled);
    if (returning) trackCamvio('camvio_return_visit', { page: pathname }, enabled);
    else window.localStorage.setItem('camvio.returned', '1');
  }, [pathname, params, surface, enabled]);
  return null;
}

// A search that found nothing is the most useful signal on the page: it says the
// filters are too tight or the inventory is short in that area.
export function CamvioZeroResults({ surface }: { surface: string }) {
  const enabled = useContext(AnalyticsEnabled);
  const fired = useRef(false);
  useEffect(() => {
    if (!enabled || fired.current) return;
    fired.current = true;
    trackCamvio('camvio_zero_results', { surface }, enabled);
  }, [enabled, surface]);
  return null;
}
