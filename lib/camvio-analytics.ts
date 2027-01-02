// CAMVIO analytics (brief §13). Its own event set, its own switch, and a
// property allowlist: a page view can only carry the dimensions we chose, so a
// search box value or a job title can never ride along with an address or a name.
export const CAMVIO_EVENTS = [
  'camvio_landing_view',
  'camvio_university_view',
  'camvio_search_started',
  'camvio_search_completed',
  'camvio_zero_results',
  'camvio_job_opened',
  'camvio_apply_clicked',
  'camvio_job_saved',
  'camvio_signup_started',
  'camvio_signup_completed',
  'camvio_alert_created',
  'camvio_email_sent',
  'camvio_email_clicked',
  'camvio_return_visit',
] as const;
export type CamvioEvent = (typeof CAMVIO_EVENTS)[number];

export function isCamvioEvent(name: unknown): name is CamvioEvent {
  return typeof name === 'string' && (CAMVIO_EVENTS as readonly string[]).includes(name);
}

// The splits the brief asks for. Nothing outside this list is stored.
export const CAMVIO_DIMENSIONS = [
  'university', 'degree', 'major', 'graduationYear', 'location', 'track',
  'source', 'campaign', 'device', 'visitor', 'results', 'page', 'level', 'area', 'surface',
] as const;

export type CamvioProps = Partial<Record<(typeof CAMVIO_DIMENSIONS)[number], string | number | boolean>>;

// Anything that looks like an address, a phone number or a link is dropped rather
// than trimmed: the cheapest way to keep personal data out is to refuse it.
export function looksPersonal(value: string): boolean {
  return /@/.test(value) || /\+?\d[\d\s()-]{6,}/.test(value) || /https?:\/\//i.test(value);
}

export function camvioProps(input: Record<string, unknown> = {}): CamvioProps {
  const out: Record<string, string | number | boolean> = {};
  for (const key of CAMVIO_DIMENSIONS) {
    const value = input[key];
    if (typeof value === 'number' && Number.isFinite(value)) {
      out[key] = Math.max(0, Math.min(1_000_000, Math.round(value)));
    } else if (typeof value === 'boolean') {
      out[key] = value;
    } else if (typeof value === 'string') {
      const clean = value.trim().replace(/\s+/g, ' ').slice(0, 40);
      if (clean && !looksPersonal(clean)) out[key] = clean;
    }
  }
  return out as CamvioProps;
}

export function isBotAgent(userAgent: string): boolean {
  return /bot|crawler|spider|slurp|headlesschrome|phantom|python-requests|curl\/|wget\/|preview|lighthouse/i.test(userAgent || '');
}

export function camvioDevice(userAgent: string): 'mobile' | 'tablet' | 'desktop' {
  const ua = userAgent || '';
  if (/ipad|tablet|playbook|silk/i.test(ua)) return 'tablet';
  if (/mobi|iphone|android/i.test(ua)) return 'mobile';
  return 'desktop';
}

// One gate for every surface: the switch, the team/test flag, Do Not Track, and
// bots. All four have to pass before a single event is recorded.
export function camvioAnalyticsAllowed(input: {
  enabled: boolean; team?: boolean; test?: boolean; doNotTrack?: boolean; userAgent?: string;
}): boolean {
  if (!input.enabled) return false;
  if (input.team || input.test) return false;
  if (input.doNotTrack) return false;
  return !isBotAgent(input.userAgent || '');
}

// A visitor is a random id kept in this browser for this session only. It is not
// an account and it is not a fingerprint: two devices are two visitors.
export function newVisitorId(random: () => number = Math.random): string {
  let id = '';
  for (let i = 0; i < 16; i += 1) id += Math.floor(random() * 16).toString(16);
  return id;
}

export function eventForPath(pathname: string): CamvioEvent | '' {
  if (/^\/camvio\/jobs/.test(pathname)) return 'camvio_search_completed';
  if (/^\/camvio\/[^/]+/.test(pathname)) return 'camvio_university_view';
  if (/^\/camvio\/?$/.test(pathname)) return 'camvio_landing_view';
  return '';
}
