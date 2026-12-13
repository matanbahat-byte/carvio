// Internal worker helper, never a browser endpoint. Empty approval list blocks all live calls.
import { publicBoardEndpoint } from './free-job-sources.ts';
import { APPROVED_RADAR_BOARDS, type ApprovedRadarBoard, type RadarSnapshot } from './job-radar-selection.ts';

export function createRadarSourceCollector(request: typeof fetch = fetch, approved: readonly ApprovedRadarBoard[] = APPROVED_RADAR_BOARDS) {
  const cache = new Map<string, { snapshot?: RadarSnapshot; retryAt: number }>();
  const pending = new Map<string, Promise<RadarSnapshot | null>>();
  // Large approved boards need headroom: Welo Global's Lever feed is ~7.3MB (2026-12-09)
  // and a fast runner still needs more than 5s to stream it. Fail closed above 12MB.
  const MAX_SOURCE_BYTES = 12_000_000;
  const SOURCE_TIMEOUT_MS = 8_000;
  const MAX_BOARDS = Math.max(20, APPROVED_RADAR_BOARDS.length);
  async function readBoard(source: ApprovedRadarBoard, revalidate: boolean): Promise<RadarSnapshot | string> {
      if (!source.permissionReference.trim()) return 'permission_reference_required';
      let endpoint: string;
      try { endpoint = publicBoardEndpoint(source.board); } catch { return 'invalid_board'; }
      if (source.board.provider === 'greenhouse') endpoint += '?content=true';
      const now = Date.now();
      const cached = cache.get(endpoint);
      if (cached && cached.retryAt > now && (!revalidate || !cached.snapshot)) return cached.snapshot ?? `source_backoff:${source.board.token}`;
      let task = pending.get(endpoint);
      if (!task) {
        task = (async () => {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), SOURCE_TIMEOUT_MS);
          try {
            const response = await request(endpoint, { signal: controller.signal, redirect: 'error', headers: { Accept: 'application/json' }, cache: 'no-store' });
            if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) throw new Error('Source unavailable');
            if (Number(response.headers.get('content-length')) > MAX_SOURCE_BYTES || !response.body) throw new Error('Oversized source');
            const reader = response.body.getReader();
            const chunks: Uint8Array[] = [];
            let size = 0;
            while (true) {
              const chunk = await reader.read();
              if (chunk.done) break;
              size += chunk.value.byteLength;
              if (size > MAX_SOURCE_BYTES) { await reader.cancel(); throw new Error('Oversized source'); }
              chunks.push(chunk.value);
            }
            const bytes = new Uint8Array(size);
            let offset = 0;
            for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
            const payload: unknown = JSON.parse(new TextDecoder().decode(bytes));
            const records = source.board.provider === 'greenhouse' ? (payload as {jobs?:unknown})?.jobs : payload;
            if (!Array.isArray(records)) throw new Error('Invalid source payload');
            const snapshot: RadarSnapshot = { board: source.board, fetchedAt: new Date().toISOString(), payload };
            cache.set(endpoint, { snapshot, retryAt: Date.now() + 35_000 });
            return snapshot;
          } catch {
            cache.set(endpoint, { retryAt: Date.now() + 5 * 60_000 });
            return null;
          } finally { clearTimeout(timer); pending.delete(endpoint); }
        })();
        pending.set(endpoint, task);
      }
      return (await task) ?? `source_unavailable:${source.board.token}`;
  }

  return async function collect(jobIds?: readonly string[]): Promise<{ snapshots: RadarSnapshot[]; blockers: string[] }> {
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
  };
}
