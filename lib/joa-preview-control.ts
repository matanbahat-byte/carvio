import { JOA_REMOVAL_FEEDS, reconcileJoaRemovals, type RemovalSeed } from './joa-removal-proof.ts';

export const JOA_HARD_SERVE_WINDOW_MS = 60 * 60_000;
export const JOA_CHECK_DEADLINE_MS = 45_000;
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const employerKey = /^[a-z0-9][a-z0-9-]{0,120}$/;
const messageId = /^[a-zA-Z0-9][a-zA-Z0-9._-]{5,199}$/;

type Phase = 'unqualified' | 'checking' | 'ready' | 'failed';
type Notice = { messageId: string; receivedAt: number; affectedIds: readonly string[]; employerKeys: readonly string[] };
export type JoaControl = {
  revision: number; phase: Phase; seed: RemovalSeed; startedAt: number | null; completedAt: number | null;
  notices: readonly Notice[];
};
// Atomic on one private Preview control row. No runtime/table/secret is wired by this module.
export interface JoaPreviewStore {
  read(): Promise<JoaControl | null>;
  replace(expectedRevision: number, next: JoaControl): Promise<boolean>;
}
export type JoaReadPage = (feed: (typeof JOA_REMOVAL_FEEDS)[number], query: URLSearchParams, signal: AbortSignal) => Promise<unknown>;
export type TrustedRemovalEvidence = { authority: 'operator-verified-joa'; account: 'carvio'; receivedAt: number;
  messageId: string; affectedIds: readonly string[]; employerKeys: readonly string[] };

const time = (v: unknown): v is number => Number.isSafeInteger(v) && Number(v) > 0;
const lower = (xs: readonly string[]) => [...new Set(xs.map(x => x.toLowerCase()))].sort();
const validNotice = (n: Notice) => !!n && typeof n.messageId === 'string' && messageId.test(n.messageId) && time(n.receivedAt) &&
  Array.isArray(n.affectedIds) && n.affectedIds.length <= 500 && n.affectedIds.every(id => typeof id === 'string' && uuid.test(id)) &&
  Array.isArray(n.employerKeys) && n.employerKeys.length <= 100 && n.employerKeys.every(key => typeof key === 'string' && employerKey.test(key));
const resolved = (n: Notice) => n.affectedIds.length > 0 || n.employerKeys.length > 0;
const validState = (s: JoaControl | null): s is JoaControl => !!s && Number.isSafeInteger(s.revision) && s.revision >= 0 &&
  ['unqualified','checking','ready','failed'].includes(s.phase) && !!s.seed && !!s.seed.cursors && JOA_REMOVAL_FEEDS.every(f => typeof s.seed.cursors[f] === 'string') &&
  Array.isArray(s.seed.removed) && s.seed.removed.every(id => typeof id === 'string' && uuid.test(id)) &&
  Array.isArray(s.notices) && s.notices.every(validNotice);

function inWindow(state: JoaControl, now: number) {
  if (state.phase !== 'ready' || !time(now) || !time(state.startedAt) || !time(state.completedAt) || state.completedAt < state.startedAt ||
    state.completedAt > state.startedAt + JOA_CHECK_DEADLINE_MS || now < state.completedAt || now - state.startedAt >= JOA_HARD_SERVE_WINDOW_MS) return false;
  return JOA_REMOVAL_FEEDS.every(f => {
    const t = Date.parse(state.seed.cursors[f].split('|')[0]); return Number.isFinite(t) && t <= state.completedAt!;
  });
}

export function joaPreviewMayRespond(state: JoaControl | null, job: { supplierId: string; employerKey: string }, now: number) {
  if (!validState(state) || !inWindow(state, now) || !uuid.test(job.supplierId) || !employerKey.test(job.employerKey)) return false;
  const id = job.supplierId.toLowerCase();
  if (state.seed.removed.some(x => x.toLowerCase() === id)) return false;
  return !state.notices.some(n => !resolved(n) || n.receivedAt > now || n.affectedIds.some(x => x.toLowerCase() === id) || n.employerKeys.includes(job.employerKey));
}

export async function applyJoaPreviewRemovalNotice(store: JoaPreviewStore, evidence: TrustedRemovalEvidence, now: number) {
  // Only an operator-authenticated record can call this. Never call it on the strength of a From header or pasted mail text.
  if (evidence.authority !== 'operator-verified-joa' || evidence.account !== 'carvio' || !validNotice(evidence) || !time(now) || evidence.receivedAt > now) throw Error('Unverified removal notice');
  for (let i = 0; i < 10; i++) {
    const old = await store.read();
    if (!validState(old)) throw Error('Missing removal control');
    const prior = old.notices.find(n => n.messageId === evidence.messageId);
    if (prior && prior.receivedAt !== evidence.receivedAt) throw Error('Notice identity conflict');
    const next = { messageId:evidence.messageId, receivedAt:evidence.receivedAt,
      affectedIds:lower([...(prior?.affectedIds ?? []), ...evidence.affectedIds]),
      employerKeys:lower([...(prior?.employerKeys ?? []), ...evidence.employerKeys]) };
    if (!validNotice(next)) throw Error('Removal scope out of bounds');
    if (prior && JSON.stringify(prior) === JSON.stringify(next)) return false;
    const notices = [...old.notices.filter(n => n.messageId !== next.messageId), next];
    // A verified but unmapped notice holds the entire JOA slice until an operator resolves its scope.
    if (await store.replace(old.revision, { ...old, revision:old.revision + 1, notices })) return true;
  }
  throw Error('Could not commit the removal notice');
}

export async function runJoaPreviewHourlyCheck(store:JoaPreviewStore, readPage:JoaReadPage, readClock:()=>number) {
  const startedAt = readClock();
  for (let i = 0; ; i++) {
    const old = await store.read();
    if (!validState(old) || !time(startedAt) || (old.startedAt !== null && startedAt <= old.startedAt)) throw Error('Missing or out-of-order removal run');
    if (old.phase === 'checking' && time(old.startedAt) && startedAt - old.startedAt <= JOA_CHECK_DEADLINE_MS) throw Error('Another check is still running');
    if (await store.replace(old.revision, {...old, revision:old.revision + 1, phase:'checking', startedAt, completedAt:null})) break;
    if (i >= 9) throw Error('Could not claim removal check');
  }
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), JOA_CHECK_DEADLINE_MS);
  function requireTime() {
    const now = readClock();
    if (abort.signal.aborted || !time(now) || now < startedAt || now >= startedAt + JOA_CHECK_DEADLINE_MS) throw Error('Removal check timed out');
    return now;
  }
  async function finish(phase: 'ready'|'failed', completedAt: number|null, seed?: RemovalSeed) {
    for (let i = 0; i < 10; i++) {
      const old = await store.read();
      if (!validState(old) || old.phase !== 'checking' || old.startedAt !== startedAt) throw Error('Removal run superseded');
      if (phase === 'ready') requireTime();
      // Carry any email notices recorded after this run started. Never replace them from a stale read.
      const next = {...old, revision: old.revision + 1, phase, completedAt, seed:seed ?? old.seed};
      if (await store.replace(old.revision,next)) return;
    }
    throw Error('Could not finish the removal check');
  }
  try {
    const claimed = await store.read();
    if (!validState(claimed) || claimed.phase !== 'checking' || claimed.startedAt !== startedAt) throw Error('Removal run superseded');
    const checkpoint = await reconcileJoaRemovals(claimed.seed, async (feed, query) => {
      requireTime();
      const page = await readPage(feed, query, abort.signal);
      requireTime();
      return page;
    }, startedAt);
    const completedAt = requireTime();
    if (JOA_REMOVAL_FEEDS.some(feed => Date.parse(checkpoint.cursors[feed].split('|')[0]) > completedAt)) throw Error('Removal cursor is ahead of check');
    await finish('ready', completedAt, {cursors:checkpoint.cursors,removed:checkpoint.removed});
    return true;
  } catch (err) {
    try { await finish('failed', null); } catch { /* Checking and superseded states are already denied. */ }
    throw err;
  } finally { clearTimeout(timer); }
}
