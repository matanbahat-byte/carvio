import test from 'node:test';
import assert from 'node:assert/strict';
import { mailtoHref, outreachMessage, outreachSubject, whatsappHref } from '../lib/outreach-links.ts';

test('the message names the person, the company and the sender, in the page language', () => {
  const he = outreachMessage({ name: 'דנה', company: 'Honeycomb', senderName: 'מתן', language: 'he' });
  assert.match(he.body, /^שלום דנה,/);
  assert.match(he.body, /Honeycomb/);
  assert.match(he.body, /מתן$/);
  const en = outreachMessage({ name: 'Dana', role: 'Backend Developer', language: 'en' });
  assert.match(en.body, /^Hi Dana,/);
  assert.match(en.body, /Backend Developer/);
});

test('a missing name still opens with a usable greeting', () => {
  assert.match(outreachMessage({ company: 'Autofleet', language: 'en' }).body, /^Hi,/);
});

test('mailto carries subject and body encoded, never a bare address', () => {
  const href = mailtoHref({ email: 'dana@example.com', subject: outreachSubject({ company: 'Honeycomb', language: 'he' }), body: outreachMessage({ language: 'he' }).body });
  assert.ok(href.startsWith('mailto:dana%40example.com?subject='));
  assert.ok(href.includes('&body='));
  assert.ok(!/[\n\r]/.test(href), 'a raw newline would break the link');
});

test('whatsapp uses digits only, and keeps the text when the number is unusable', () => {
  assert.equal(whatsappHref({ phone: '052-679-5362', text: 'hi' }).startsWith('https://wa.me/526795362?text=hi'), true);
  assert.equal(whatsappHref({ phone: '', text: 'hi' }), 'https://wa.me/?text=hi');
});
