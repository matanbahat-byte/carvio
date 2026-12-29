import test from 'node:test';
import assert from 'node:assert/strict';
import { requisitionKey, verifiedCarryOvers } from '../lib/carried-job-verification.ts';

const job = (id, extra = {}) => ({ id, title: 'Engineer', company: 'NVIDIA', location: 'Yokneam, Israel', url: 'https://example.com/' + id.replaceAll(':','-'), provider: id.split(':')[0], postedAt: null, ...extra });

test('only a requisition another provider still lists is verified', () => {
  const now = '2026-12-29T18:00:00.000Z';
  const carried = [job('workday:nvidia:JR100'), job('workday:nvidia:JR200'), job('workday:kla:2644170')];
  const fresh = [job('eightfold:nvidia:JR100')];
  const result = verifiedCarryOvers(carried, fresh, now);
  assert.deepEqual(result.map(r => [r.id, r.verifiedAt ?? null]), [
    ['workday:nvidia:JR100', now],
    ['workday:nvidia:JR200', null],
    ['workday:kla:2644170', null],
  ]);
});

test('the same provider does not verify itself, and other companies never match', () => {
  const carried = [job('workday:nvidia:JR100'), job('workday:nvidia:JR300')];
  const fresh = [job('workday:nvidia:JR100'), job('eightfold:kla:JR300')];
  assert.deepEqual(verifiedCarryOvers(carried, fresh, '2026-12-29T18:00:00.000Z').map(j => j.verifiedAt ?? null), [null, null]);
});

test('requisition keys are provider-agnostic per employer', () => {
  assert.equal(requisitionKey({ id: 'workday:nvidia:JR2026783' }), 'nvidia:JR2026783');
  assert.equal(requisitionKey({ id: 'eightfold:nvidia:jr2026783' }), 'nvidia:JR2026783');
  assert.equal(requisitionKey({ id: 'comeet:abra:123' }), null);
});
