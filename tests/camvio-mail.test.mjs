import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CAMVIO_SENDER, camvioMailMode, camvioSender, messageProblem, sendCamvioMail, validRecipient } from '../lib/camvio-mail.ts';
import { alertEligible, hasCamvioTag, validConsent, withdrawConsent } from '../lib/camvio-account.ts';

const alert = { to: 'student@example.com', subject: '3 new roles', text: 'body', kind: 'alert', unsubscribeUrl: 'https://camvio.example/u/1' };

test('mail stays off, dry or live by four independent switches', () => {
  assert.equal(camvioMailMode({}).mode, 'off');
  assert.equal(camvioMailMode({ CAMVIO_MAIL_ENABLED: 'true' }).mode, 'dry-run');
  assert.equal(camvioMailMode({ CAMVIO_MAIL_ENABLED: 'true', CAMVIO_MAIL_LIVE: 'true' }).mode, 'dry-run');
  assert.equal(camvioMailMode({ CAMVIO_MAIL_ENABLED: 'true', CAMVIO_MAIL_LIVE: 'true', CAMVIO_MAIL_APPROVAL: 'x' }).mode, 'dry-run');
  assert.equal(camvioMailMode({ CAMVIO_MAIL_ENABLED: 'true', CAMVIO_MAIL_LIVE: 'true', CAMVIO_MAIL_APPROVAL: 'x', MAILEROO_API_KEY: 'k' }).mode, 'live');
});

test('a dry run never calls the transport', async () => {
  let called = 0;
  const transport = async () => { called += 1; return { id: 'x' }; };
  const off = await sendCamvioMail(alert, {}, transport);
  assert.deepEqual([off.sent, called], [false, 0]);
  const dry = await sendCamvioMail(alert, { CAMVIO_MAIL_ENABLED: 'true' }, transport);
  assert.deepEqual([dry.sent, called], [false, 0]);
  assert.match(dry.reason, /live sending is off/);
  const live = await sendCamvioMail(alert, { CAMVIO_MAIL_ENABLED: 'true', CAMVIO_MAIL_LIVE: 'true', CAMVIO_MAIL_APPROVAL: 'x', MAILEROO_API_KEY: 'k' }, transport);
  assert.deepEqual([live.sent, called], [true, 1]);
});

test('the sender must be on the verified domain', () => {
  assert.equal(camvioSender().address, CAMVIO_SENDER);
  assert.equal(camvioSender().name, 'CAMVIO');
  assert.throws(() => camvioSender('hello@gmail.com'), /verified_domain/);
});

test('a message is refused when it could annoy or mislead', async () => {
  assert.equal(validRecipient('student@example.com'), true);
  assert.equal(validRecipient('student@example.com\r\nBcc: x@y.z'), false);
  assert.match(messageProblem({ ...alert, unsubscribeUrl: '' }), /unsubscribe/);
  assert.match(messageProblem({ ...alert, to: 'nope' }), /recipient/);
  assert.match(messageProblem({ ...alert, subject: 'a\nb' }), /subject/);
  const blocked = await sendCamvioMail({ ...alert, unsubscribeUrl: '' }, { CAMVIO_MAIL_ENABLED: 'true', CAMVIO_MAIL_LIVE: 'true', CAMVIO_MAIL_APPROVAL: 'x', MAILEROO_API_KEY: 'k' }, async () => ({ id: 'x' }));
  assert.equal(blocked.sent, false);
  assert.equal(fs.readFileSync('lib/camvio-mail.ts', 'utf8').includes('CAMVIO_SENDER_DOMAIN'), true);
});

test('a CAMVIO email needs the tag and a CAMVIO consent', () => {
  const tags = [{ userId: 'u1', product: 'camvio', taggedAt: '2027-01-02T00:00:00Z' }];
  assert.equal(hasCamvioTag(tags, 'u1'), true);
  assert.equal(hasCamvioTag(tags, 'u2'), false);
  const consent = { userId: 'u1', product: 'camvio', consent: true, at: '2027-01-02T00:00:00Z', source: 'signup' };
  assert.deepEqual(alertEligible(tags, [consent], 'u1'), { eligible: true, reason: 'ok' });
  assert.equal(alertEligible(tags, [], 'u1').eligible, false);
  assert.equal(alertEligible([], [consent], 'u1').eligible, false);
  // A CARVIO consent never counts for CAMVIO.
  assert.equal(alertEligible(tags, [{ ...consent, product: 'carvio' }], 'u1').eligible, false);
  assert.equal(validConsent({ ...consent, consent: false }).ok, false);
  assert.equal(validConsent({ ...consent, source: 'imported' }).ok, false);
  const withdrawn = withdrawConsent('u1', '2027-01-03T00:00:00Z');
  assert.equal(alertEligible(tags, [consent, withdrawn], 'u1').eligible, false);
});

test('the transport adapter refuses to build without credentials', async () => {
  const { mailerooTransport, smtpConfigFromEnv } = await import('../lib/camvio-mail-transport.ts');
  assert.equal(smtpConfigFromEnv({}), null);
  assert.throws(() => mailerooTransport({}), /smtp_credentials_missing/);
  const config = smtpConfigFromEnv({ CAMVIO_SMTP_USER: 'u@a.maileroo.net', CAMVIO_SMTP_PASS: 'p' });
  assert.deepEqual([config.host, config.port], ['smtp.maileroo.com', 587]);
});

test('signup validates the address and never reveals whether an account exists', async () => {
  const { signupRequest, signupStatus, SIGNUP_ANSWER } = await import('../lib/camvio-signup.ts');
  assert.equal(signupRequest({ email: '' }).ok, false);
  assert.equal(signupRequest({ email: 'not-an-email' }).ok, false);
  const ok = signupRequest({ email: ' Student@Example.com ', consent: true });
  assert.deepEqual([ok.ok, ok.email, ok.consent], [true, 'student@example.com', true]);
  assert.deepEqual(ok.data, { camvio: true, product: 'camvio' });
  // The same sentence for every address, and consent defaults to false.
  assert.match(SIGNUP_ANSWER, /If that address can be used/);
  assert.equal(signupRequest({ email: 'student@example.com' }).consent, false);
  assert.equal(signupStatus(true).status, 202);
  assert.equal(signupStatus(false).status, 503);
});
