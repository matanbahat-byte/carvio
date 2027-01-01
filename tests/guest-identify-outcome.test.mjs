import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// A signup that could not be attributed to a guest left no trace anywhere: the identify branch
// answered {linked:false} or 403 and wrote nothing, so the failure was invisible for days.
// These pins keep every outcome of that branch countable.

const route = await readFile(new URL('../app/api/guest-events/route.ts', import.meta.url), 'utf8');
const branch = route.slice(route.indexOf('if(Object.hasOwn(input,"action"))'), route.indexOf('if(!Array.isArray(input.events)'));

test('every identify outcome is logged with a stable event name', () => {
  assert.match(branch, /event:"carvio\.guest_identify"/);
  for (const outcome of ['disabled', 'not_signed_in', 'no_user_token', 'no_guest_cookie', 'collector_refused']) {
    assert.match(branch, new RegExp(`outcome\\("${outcome}"\\)`), `${outcome} outcome not logged`);
  }
  assert.match(branch, /outcome\(linked\?"linked":result\.rotate\?"rotate":"limited"\)/);
});

test('the log line carries no address, cookie or account id', () => {
  const logLine = branch.match(/console\.log\(JSON\.stringify\(\{[^}]*\}\)\)/)?.[0] ?? '';
  assert.ok(logLine.length > 0, 'log line not found');
  for (const forbidden of ['user.id', 'userToken', 'visitor.value', 'x-vercel-forwarded-for', 'email']) {
    assert.ok(!logLine.includes(forbidden), `log line must not include ${forbidden}`);
  }
});

test('logging never changes the response the client sees', () => {
  assert.match(branch, /return reply\(200,\{linked:false,skipped:"no-guest-cookie"\}\)/);
  assert.match(branch, /const linked=!result\.rotate&&!result\.limited;/);
  assert.match(branch, /const response=reply\(result\.limited\?429:200,\{linked,collector:result\}\)/);
});
