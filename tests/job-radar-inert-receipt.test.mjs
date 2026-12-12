import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

test('standalone Radar receipt only runs a constant echo on explicit dispatch',async()=>{
 const definition=await readFile(new URL('../.github/workflows/job-radar-timer-receipt.yml', import.meta.url),'utf8');
 assert.deepEqual(definition.trim().split('\n'),[
  'name: CARVIO Radar timer receipt (no sends)',
  'on:',
  '  workflow_dispatch:',
  'permissions: {}',
  'jobs:',
  '  receipt:',
  '    runs-on: ubuntu-24.04',
  '    timeout-minutes: 2',
  '    steps:',
  '      - name: Record inert timer receipt',
  "        run: echo 'Radar timer receipt only. No subscriber or mail access.'",
 ]);
});
