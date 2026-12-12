// Reproducible single-file build of the radar-live Edge Function for Dashboard deployment.
// The reviewed sources (supabase/functions/radar-live + lib/) are bundled with a pinned
// esbuild; the script prints the bundle to stdout and its sha256 to stderr, so the exact
// artifact pasted into the Dashboard editor can be verified byte-for-byte.
// Usage: node scripts/build-radar-live-bundle.mjs > /tmp/radar-live-bundle.js
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';

const ESBUILD_VERSION = '0.25.0';
const out = execFileSync(
  'npx',
  ['-y', `esbuild@${ESBUILD_VERSION}`, 'supabase/functions/radar-live/index.ts', '--bundle', '--format=esm', '--platform=node', '--log-level=warning'],
  {encoding: 'buffer', maxBuffer: 64 * 1024 * 1024},
);
process.stderr.write(`esbuild ${ESBUILD_VERSION} sha256 ${createHash('sha256').update(out).digest('hex')}\n`);
process.stdout.write(out);
