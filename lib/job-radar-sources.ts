// Internal worker helper, never a browser endpoint. Empty approval list blocks all live calls.
import { publicBoardEndpoint, type PublicJob } from './free-job-sources.ts';
import { APPROVED_RADAR_BOARDS, type ApprovedRadarBoard, type RadarSnapshot } from './job-radar-selection.ts';

// Preserve the existing stream/time caps and batching. WalkMe may spend one extra
// request per collector (one worker run), never one extra request per recipient.
const MAX_SOURCE_BYTES = 12_000_000;
const SOURCE_TIMEOUT_MS = 8_000;
const SUCCESS_CACHE_MS = 35_000;
const FAILURE_BACKOFF_MS = 5 * 60_000;
const MAX_BOARDS = Math.max(20, APPROVED_RADAR_BOARDS.length);
const DEFAULT_RETRY_DELAY_MS = 250;
const MAX_RETRY_DELAY_MS = 1_000;
type Stage = 'initial' | 'revalidate';
type FailureCode = 'timeout' | 'transport_error' | 'redirect_rejected' | 'bad_content_type' | 'oversized_body' | 'missing_body' | 'invalid_json' | 'invalid_payload' | `http_${number}`;
type Failure = { code: FailureCode; retryMs?: number };
type ReadResult = { snapshot: RadarSnapshot } | { failure: Failure };
export type RadarSourceHealth = { board: string; stage: Stage; event: FailureCode | 'retry_scheduled' | 'retry_recovered'; count: number };

function retryDelay(response: Response): number | undefined {
  const status = response.status;
  if (status !== 408 && status !== 429 && (status < 500 || status > 599)) return undefined;
  const header = response.headers.get('retry-after');
  if (header === null) return status === 429 ? undefined : DEFAULT_RETRY_DELAY_MS;
  const isHttpDate = /^(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun), \d{2} [A-Za-z]{3} \d{4} \d{2}:\d{2}:\d{2} GMT$/.test(header);
  const milliseconds = /^\d+$/.test(header) ? Number(header) * 1_000 : isHttpDate ? Date.parse(header) - Date.now() : NaN;
  if (!Number.isFinite(milliseconds) || milliseconds > MAX_RETRY_DELAY_MS) return undefined;
  // Allow an elapsed HTTP date, but don't hammer the host with an immediate retry.
  return Math.max(DEFAULT_RETRY_DELAY_MS, milliseconds);
}

export function createRadarSourceCollector(request: typeof fetch = fetch, approved: readonly ApprovedRadarBoard[] = APPROVED_RADAR_BOARDS) {
  const cache = new Map<string, { snapshot?: RadarSnapshot; retryAt: number }>();
  const pending = new Map<string, Promise<RadarSnapshot | null>>();
  const extraAttemptUsed = new Set<string>();
  const health = new Map<string, RadarSourceHealth>();
  function record(source: ApprovedRadarBoard, stage: Stage, event: RadarSourceHealth['event']) {
    const {provider, token, region} = source.board;
    const board = `${provider}:${token.toLowerCase()}:${region || 'global'}`;
    const id = `${board}:${stage}:${event}`;
    const item = health.get(id);
    if (item) item.count++;
    else health.set(id, {board, stage, event, count: 1});
  }
  async function readSnapshot(source: ApprovedRadarBoard, endpoint: string): Promise<ReadResult> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), SOURCE_TIMEOUT_MS);
    let body: Response['body'] = null;
    try {
      // Inspect redirect status for diagnosis; still never follow any Location.
      const response = await request(endpoint, { signal: controller.signal, redirect: 'manual', headers: { Accept: 'application/json' }, cache: 'no-store' });
      body = response.body;
      if (response.status >= 300 && response.status < 400) return {failure: {code: 'redirect_rejected'}};
      if (!response.ok) return {failure: {code: `http_${response.status}`, retryMs: retryDelay(response)}};
      if (!response.headers.get('content-type')?.includes('application/json')) return {failure: {code: 'bad_content_type'}};
      if (Number(response.headers.get('content-length')) > MAX_SOURCE_BYTES) return {failure: {code: 'oversized_body'}};
      if (!body) return {failure: {code: 'missing_body'}};
      const reader = body.getReader();
      const chunks: Uint8Array[] = [];
      let size = 0;
      try {
        while (true) {
          const chunk = await reader.read();
          if (chunk.done) break;
          size += chunk.value.byteLength;
          if (size > MAX_SOURCE_BYTES) return {failure: {code: 'oversized_body'}};
          chunks.push(chunk.value);
        }
      } finally {
        reader.releaseLock();
      }
      const bytes = new Uint8Array(size);
      let offset = 0;
      for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
      let payload: unknown;
      try { payload = JSON.parse(new TextDecoder().decode(bytes)); }
      catch { return {failure: {code: 'invalid_json'}}; }
      const records = source.board.provider === 'greenhouse' ? (payload as {jobs?:unknown})?.jobs : payload;
      if (!Array.isArray(records)) return {failure: {code: 'invalid_payload'}};
      return {snapshot: {board: source.board, fetchedAt: new Date().toISOString(), payload}};
    } catch {
      return {failure: {code: controller.signal.aborted ? 'timeout' : 'transport_error', retryMs: DEFAULT_RETRY_DELAY_MS}};
    } finally {
      clearTimeout(timer);
      // Release unread error or oversized bodies. Neither exception objects nor
      // response bodies, URLs, headers or subscriber data enter telemetry.
      if (body && !body.locked) void body.cancel().catch(() => {});
    }
  }
  async function readBoard(source: ApprovedRadarBoard, revalidate: boolean): Promise<RadarSnapshot | string> {
    if (!source.permissionReference.trim()) return 'permission_reference_required';
    let endpoint: string;
    try { endpoint = publicBoardEndpoint(source.board); } catch { return 'invalid_board'; }
    if (source.board.provider === 'greenhouse') endpoint += '?content=true';
    const cached = cache.get(endpoint);
    if (cached && cached.retryAt > Date.now() && (!revalidate || !cached.snapshot)) return cached.snapshot ?? `source_backoff:${source.board.token}`;
    let task = pending.get(endpoint);
    if (!task) {
      const stage = revalidate ? 'revalidate' : 'initial';
      task = (async () => {
        try {
          let current = await readSnapshot(source, endpoint);
          if ('failure' in current) {
            record(source, stage, current.failure.code);
            const retryMs = current.failure.retryMs;
            if (endpoint === 'https://api.lever.co/v0/postings/walkme?mode=json' && retryMs !== undefined && !extraAttemptUsed.has(endpoint)) {
              extraAttemptUsed.add(endpoint);
              record(source, stage, 'retry_scheduled');
              await new Promise<void>(resolve => setTimeout(resolve, retryMs));
              current = await readSnapshot(source, endpoint);
              record(source, stage, 'failure' in current ? current.failure.code : 'retry_recovered');
            }
          }
          if ('snapshot' in current) {
            cache.set(endpoint, {snapshot: current.snapshot, retryAt: Date.now() + SUCCESS_CACHE_MS});
            return current.snapshot;
          }
          // Never reuse a last-known snapshot when a new check failed.
          cache.set(endpoint, {retryAt: Date.now() + FAILURE_BACKOFF_MS});
          return null;
        } finally { pending.delete(endpoint); }
      })();
      pending.set(endpoint, task);
    }
    return (await task) ?? `source_unavailable:${source.board.token}`;
  }
  async function collect(jobIds?: readonly string[]): Promise<{ snapshots: RadarSnapshot[]; blockers: string[] }> {
    const snapshots: RadarSnapshot[] = [];
    const blockers: string[] = [];
    if (!approved.length) return { snapshots, blockers: ['no_authorized_source'] };
    const limit = approved === APPROVED_RADAR_BOARDS ? MAX_BOARDS : 20;
    const selectedBoards = jobIds && new Set(jobIds.map(id => id.split(':', 2).join(':')));
    const sources = approved.slice(0, limit).filter(({ board }) => !selectedBoards || selectedBoards.has(`${board.provider}:${board.token}`));
    for (let start = 0; start < sources.length; start += 6) {
      for (const result of await Promise.all(sources.slice(start, start + 6).map(source => readBoard(source, Boolean(selectedBoards))))) {
        if (typeof result === 'string') blockers.push(result);
        else snapshots.push(result);
      }
    }
    return { snapshots, blockers };
  }
  return Object.assign(collect, { healthSummary: () => [...health.values()].map(item => ({...item})) });
}

// Recheck only the approved ATS host and the exact board-native posting path.
// Do not fetch arbitrary employer URLs, follow redirects or read the full document.
export async function verifyRadarApplication(job: PublicJob, request: typeof fetch): Promise<string | null> {
  const [provider, board, id, ...extra] = job.id.split(':');
  if (provider !== job.provider || extra.length || !/^[a-z0-9_-]+$/i.test(board || '') || !/^[a-z0-9_-]+$/i.test(id || '')) return null;
  try {
    const host = provider === 'greenhouse' ? 'job-boards.greenhouse.io' : new URL(job.url).hostname;
    if (provider !== 'greenhouse' && (provider !== 'lever' || !['jobs.lever.co','jobs.eu.lever.co'].includes(host))) return null;
    const url = `https://${host}/${board}${provider === 'greenhouse' ? '/jobs/' : '/'}${id}`;
    const response = await request(url, {cache:'no-store', redirect:'manual', signal:AbortSignal.timeout(5000), headers:{Accept:'text/html'}});
    const mediaType = response.headers.get('content-type');
    if (response.status !== 200 || (mediaType && !/^text\/html(?:;|$)/i.test(mediaType))) {
      if (response.body) void response.body.cancel().catch(() => {});
      return null;
    }
    const reader = response.body?.getReader();
    if (!reader) return null;
    try {
      const {value} = await reader.read();
      const prefix = value ? new TextDecoder().decode(value.subarray(0,4096)) : '';
      return /^\s*(?:<!doctype html\b|<html\b)/i.test(prefix) ? url : null;
    } finally {
      void reader.cancel().catch(() => {});
    }
  } catch { return null; }
}
