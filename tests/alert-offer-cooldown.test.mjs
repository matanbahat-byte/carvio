import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { ALERT_OFFER_KEY, readAlertOffer, shouldOfferAlert, alertOfferDeclinedValue } from '../lib/alert-offer-guard.ts';

// "No thanks" used to change component state only, so the same person was asked again on the very
// next search. The brief is explicit that the search must not be nagged.

const memory = () => {
  const store = new Map();
  return { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value), store };
};

test('a fresh device is offered the alert', () => {
  assert.equal(shouldOfferAlert(readAlertOffer(memory())), true);
});

test('a decline silences the offer, and the cooldown ends it', () => {
  const store = memory();
  store.setItem(ALERT_OFFER_KEY, alertOfferDeclinedValue(1_000_000));
  const record = readAlertOffer(store);
  assert.equal(shouldOfferAlert(record, 1_000_000 + 86_400_000), false, 'asked again the next day');
  assert.equal(shouldOfferAlert(record, 1_000_000 + 31 * 86_400_000), true, 'never offered again');
});

test('corrupt or hostile storage never hides the offer forever', () => {
  const store = memory();
  store.setItem(ALERT_OFFER_KEY, '{not json');
  assert.equal(shouldOfferAlert(readAlertOffer(store)), true);
  store.setItem(ALERT_OFFER_KEY, JSON.stringify({ declinedAt: "soon" }));
  assert.equal(shouldOfferAlert(readAlertOffer(store)), true);
  store.setItem(ALERT_OFFER_KEY, 'x'.repeat(500));
  assert.equal(shouldOfferAlert(readAlertOffer(store)), true);
  // A clock that went backwards must not lock it away either.
  store.setItem(ALERT_OFFER_KEY, alertOfferDeclinedValue(Date.now() + 5 * 86_400_000));
  assert.equal(shouldOfferAlert(readAlertOffer(store)), true);
});

test('the component records the decline and respects it', async () => {
  const component = await readFile(new URL('../components/job-radar.tsx', import.meta.url), 'utf8');
  assert.match(component, /window\.localStorage\.setItem\(ALERT_OFFER_KEY, alertOfferDeclinedValue\(\)\)/);
  assert.match(component, /const contextVisible = contextOffer && ready && !active && !offerSuppressed && contextChoice !== "closed"/);
  assert.match(component, /setOfferSuppressed\(!shouldOfferAlert\(readAlertOffer\(window\.localStorage\)\)\)/);
});
