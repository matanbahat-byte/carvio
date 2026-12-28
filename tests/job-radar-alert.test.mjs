import test from 'node:test';
import assert from 'node:assert/strict';
import {claimRadarAlert, radarAlertSubject, radarAlertText, sendRadarWatchdogAlert, RADAR_ALERT_KIND} from '../lib/job-radar-alert.ts';

const facts = {day: '2026-12-28', outcome: 'missed_trigger', dueToday: 14, liveDispatchRows: 0, unresolvedDue: 14};

// Fake supabase client for the guard insert: the first call wins, the second sees a unique violation.
function guardClient(state = {inserted: false}) {
  return {
    state,
    from(table) {
      assert.equal(table, 'radar_alerts');
      return {
        insert(row) {
          assert.equal(row.kind, RADAR_ALERT_KIND);
          return {
            select: async () => {
              if (state.inserted) return {data: null, error: {code: '23505', message: 'duplicate key'}};
              state.inserted = true;
              return {data: [{day: row.day}], error: null};
            },
          };
        },
      };
    },
  };
}

// Fake Gmail: token, identity, then send. Records the message it was asked to deliver.
function gmailFetch(sent) {
  return async (url, init) => {
    if (url.startsWith('https://oauth2.googleapis.com/token')) {
      return {ok: true, json: async () => ({access_token: 'tok', expires_in: 3600})};
    }
    if (url.startsWith('https://openidconnect.googleapis.com/v1/userinfo')) {
      return {ok: true, json: async () => ({email: 'carvio.team@gmail.com', email_verified: true})};
    }
    if (url.startsWith('https://gmail.googleapis.com/gmail/v1/users/me/messages/send')) {
      sent.push(JSON.parse(init.body));
      return {ok: true, json: async () => ({id: 'msg-1'})};
    }
    throw new Error('unexpected_url ' + url);
  };
}

const credentials = {clientId: 'id', clientSecret: 'secret', refreshToken: 'refresh'};

test('alert text is aggregate only and names the day and verdict', () => {
  const text = radarAlertText(facts);
  assert.match(text, /2026-12-28/);
  assert.match(text, /missed_trigger/);
  assert.match(text, /subscribers due: 14/);
  assert.equal(text.includes('@'), false, 'no addresses in the body');
  assert.match(radarAlertSubject(facts), /missed_trigger/);
});

test('one alert a day: the guard row is the lock', async () => {
  const state = {inserted: false};
  const client = guardClient(state);
  assert.equal(await claimRadarAlert(client, '2026-12-28'), true);
  assert.equal(await claimRadarAlert(client, '2026-12-28'), false);
});

test('a missed day sends exactly one email, a second watchdog tick sends none', async () => {
  const state = {inserted: false};
  const client = guardClient(state);
  const sent = [];
  const fetchImpl = gmailFetch(sent);
  assert.equal(await sendRadarWatchdogAlert(client, credentials, 'matanbahat@gmail.com', facts, fetchImpl), 'sent');
  assert.equal(await sendRadarWatchdogAlert(client, credentials, 'matanbahat@gmail.com', facts, fetchImpl), 'already_sent');
  assert.equal(sent.length, 1);
  const raw = Buffer.from(sent[0].raw, 'base64url').toString('utf8');
  assert.match(raw, /To: matanbahat@gmail.com/);
  // The body is base64 per MIME; decode the text part before asserting on its content.
  const decoded = raw
    .split('\r\n')
    .filter(line => /^[A-Za-z0-9+/=]{16,}$/.test(line))
    .map(line => { try { return Buffer.from(line, 'base64').toString('utf8'); } catch { return ''; } })
    .join('\n');
  assert.match(decoded, /2026-12-28/);
  assert.match(decoded, /missed_trigger/);
});

test('no alert address or no credentials means no email and no guard row burned', async () => {
  const state = {inserted: false};
  const client = guardClient(state);
  assert.equal(await sendRadarWatchdogAlert(client, credentials, '', facts, gmailFetch([])), 'skipped');
  assert.equal(await sendRadarWatchdogAlert(client, null, 'matanbahat@gmail.com', facts, gmailFetch([])), 'skipped');
  assert.equal(state.inserted, false);
});

test('a Gmail failure is reported, not thrown, and keeps the day claimed', async () => {
  const state = {inserted: false};
  const client = guardClient(state);
  const failing = async url => {
    if (url.startsWith('https://oauth2.googleapis.com/token')) return {ok: false, json: async () => ({})};
    throw new Error('should_not_reach');
  };
  assert.equal(await sendRadarWatchdogAlert(client, credentials, 'matanbahat@gmail.com', facts, failing), 'failed');
  assert.equal(state.inserted, true);
});

test('an unavailable guard table never sends blindly', async () => {
  const broken = {from: () => ({insert: () => ({select: async () => ({data: null, error: {code: '42P01'}})})})};
  const sent = [];
  assert.equal(await sendRadarWatchdogAlert(broken, credentials, 'matanbahat@gmail.com', facts, gmailFetch(sent)), 'failed');
  assert.equal(sent.length, 0);
});
