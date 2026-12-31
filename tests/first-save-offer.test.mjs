import assert from "node:assert/strict";
import test from "node:test";

import {
  FIRST_SAVE_OFFER_KEY,
  firstSaveOfferCopy,
  firstSaveOfferState,
  readFirstSaveOfferDismissed,
  rememberFirstSaveOfferDismissed,
} from "../lib/first-save-offer.ts";

const base = { signedIn: false, configured: true, dismissed: false, role: "HR Business Partner", company: "Pagaya" };

function memoryStorage(initial = {}) {
  const data = { ...initial };
  return { getItem: (key) => (key in data ? data[key] : null), setItem: (key, value) => { data[key] = String(value); }, data };
}

test("the offer is shown once for a guest's first save and hidden from a signed-in visitor", () => {
  assert.equal(firstSaveOfferState(base), "offer");
  assert.equal(firstSaveOfferState({ ...base, signedIn: true }), "hidden");
});

test("a decline is remembered as the quiet sync line, not as another offer", () => {
  assert.equal(firstSaveOfferState({ ...base, dismissed: true }), "quiet");
});

test("no offer without a real saved job or without a way to sign in", () => {
  assert.equal(firstSaveOfferState({ ...base, company: "  " }), "hidden");
  assert.equal(firstSaveOfferState({ ...base, role: "" }), "hidden");
  assert.equal(firstSaveOfferState({ ...base, configured: false }), "hidden");
});

test("the card names the real company and job in both languages", () => {
  const he = firstSaveOfferCopy({ language: "he", role: "HR Business Partner", company: "Pagaya" });
  assert.equal(he.saved, "המשרה בPagaya נשמרה בהצלחה!");
  assert.equal(he.role, "HR Business Partner");
  assert.match(he.value, /מהטלפון וגם מהמחשב/);
  const en = firstSaveOfferCopy({ language: "en", role: "Product Designer", company: "Monday" });
  assert.equal(en.saved, "Your job at Monday has been saved!");
  assert.match(en.value, /on any device/);
});

test("a missing company degrades to a plain confirmation instead of a broken sentence", () => {
  assert.equal(firstSaveOfferCopy({ language: "he", role: "Analyst", company: " " }).saved, "המשרה נשמרה בהצלחה!");
  assert.equal(firstSaveOfferCopy({ language: "en", role: "Analyst", company: "" }).saved, "Your job has been saved!");
});

test("the decline survives a reload on this browser and never throws when storage is blocked", () => {
  const storage = memoryStorage();
  assert.equal(readFirstSaveOfferDismissed(storage), false);
  assert.equal(rememberFirstSaveOfferDismissed(storage), true);
  assert.equal(storage.data[FIRST_SAVE_OFFER_KEY], "dismissed");
  assert.equal(readFirstSaveOfferDismissed(storage), true);
  const blocked = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } };
  assert.equal(readFirstSaveOfferDismissed(blocked), false);
  assert.equal(rememberFirstSaveOfferDismissed(blocked), false);
  assert.equal(readFirstSaveOfferDismissed(null), false);
});
