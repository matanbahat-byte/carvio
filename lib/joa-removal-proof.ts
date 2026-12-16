// Offline preview proof. No credentials, outbound fetcher, scheduler or deployment wiring.
// Only pass a trusted server-side adapter and persist an entire successful checkpoint atomically.
export const JOA_REMOVAL_FEEDS = ['/v1/jobs/withdrawn', '/v1/jobs/expired'] as const;
type Feed = typeof JOA_REMOVAL_FEEDS[number];
type CursorPair = Record<Feed, string>;
export type RemovalSeed = { cursors: CursorPair; removed: readonly string[] };
export type RemovalCheckpoint = RemovalSeed & { checkedAt: number };
type ReadPage = (feed: Feed, query: URLSearchParams) => Promise<unknown>;
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const time = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/;
const isCursor = (input: unknown): input is string => {
  if (typeof input !== 'string') return false;
  const [ts, id, extra] = input.split('|');
  return extra === undefined && time.test(ts) && Number.isFinite(Date.parse(ts)) && (id === undefined || uuid.test(id));
};
const order = (a: string, b: string) => {
  // Date.parse discards microseconds; preserve the sub-millisecond cursor order.
  const key = (s: string) => {
    const [stamp, id = ''] = s.split('|');
    const [sec, fraction = ''] = stamp.slice(0, -1).split('.');
    return `${sec}.${fraction.padEnd(9, '0')}|${id.toLowerCase()}`;
  };
  return key(a) > key(b);
};
function parsePage(raw: unknown, cursor: string, pageSize: number) {
  if (typeof raw !== 'object' || raw === null) throw Error('Malformed removal page');
  const { data, count, next_since } = raw as Record<string, unknown>;
  if (!Array.isArray(data) || count !== data.length || data.length > pageSize || !isCursor(next_since)) throw Error('Malformed removal page');
  if (data.length === 0 ? next_since !== cursor : !order(next_since, cursor)) throw Error('Invalid removal cursor');
  const ids = data.map(row => {
    if (typeof row !== 'object' || row === null || typeof row.id !== 'string' || !uuid.test(row.id)) throw Error('Invalid removal id');
    return row.id.toLowerCase();
  });
  return { ids, next_since };
}
// Require an empty-page acknowledgement from both feeds, even after a short page.
// A failed or capped run cannot renew the serving window or partially advance either cursor.
export async function reconcileJoaRemovals(seed: RemovalSeed, read: ReadPage, startedAt: number, pageCap = 5): Promise<RemovalCheckpoint> {
  if (!Number.isFinite(startedAt) || !Number.isInteger(pageCap) || pageCap < 1 || pageCap > 10 || seed.removed.some(id => !uuid.test(id))) throw Error('Invalid removal seed');
  const pageSize = 200;
  const updated = await Promise.all(JOA_REMOVAL_FEEDS.map(async feed => {
    let cursor = seed.cursors[feed];
    if (!isCursor(cursor) || Date.parse(cursor.split('|')[0]) > startedAt || (startedAt - Date.parse(cursor.split('|')[0])) > 14 * 86_400_000) throw Error('Removal seed must be recent and not in the future');
    const ids = new Set<string>();
    for (let i = 0; i < pageCap; i++) {
      const page = parsePage(await read(feed, new URLSearchParams({ country: 'IL', since: cursor, limit: String(pageSize) })), cursor, pageSize);
      if (!page.ids.length) return { feed, cursor, ids };
      for (const id of page.ids) ids.add(id);
      cursor = page.next_since;
    }
    throw Error('Removal scan did not catch up');
  }));
  const cursors = { ...seed.cursors };
  const removed = new Set(seed.removed.map(id => id.toLowerCase()));
  for (const result of updated) {
    cursors[result.feed] = result.cursor;
    for (const id of result.ids) removed.add(id);
  }
  // Deliberately retain tombstones across replay; check new eligibility separately before re-admission.
  return { cursors, removed: [...removed], checkedAt: startedAt };
}
export function joaVisibleFromCheckpoint(id: string, checkpoint: RemovalCheckpoint | null, now: number, maxAgeMs: number) {
  return uuid.test(id) && !!checkpoint && Number.isFinite(maxAgeMs) && maxAgeMs > 0 &&
    now >= checkpoint.checkedAt && now - checkpoint.checkedAt < maxAgeMs && !checkpoint.removed.includes(id.toLowerCase());
}
