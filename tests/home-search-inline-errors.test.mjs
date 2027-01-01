import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync(new URL("../components/home-public-search.tsx", import.meta.url), "utf8");

test("both home search fields suppress the browser's own validation bubble", () => {
  // The native bubble speaks the browser's language; on the Hebrew home it answered an empty
  // role with "Please fill out this field." in English.
  assert.match(source, /onInvalid=\{event => \{ event\.preventDefault\(\); setNeedRole\(true\); \}\}/);
  assert.match(source, /onInvalid=\{event => \{ event\.preventDefault\(\); setNeedCountry\(true\); \}\}/);
});

test("each field carries its own inline message in the page language", () => {
  assert.match(source, /id="home-role-error" role="alert"/);
  assert.match(source, /id="home-country-error" role="alert"/);
  assert.match(source, /כתבו תפקיד כדי להתחיל לחפש/);
  assert.match(source, /Type a role to start searching/);
  assert.match(source, /בחרו מדינה כדי להתחיל לחפש/);
  assert.match(source, /Choose a country to start searching/);
});

test("the messages are tied to the fields and announced", () => {
  assert.match(source, /aria-describedby=\{needRole \? 'home-role-error' : undefined\}/);
  assert.match(source, /aria-describedby=\{needCountry \? 'home-country-error' : undefined\}/);
  assert.match(source, /aria-invalid=\{needRole \|\| undefined\}/);
  assert.match(source, /aria-invalid=\{needCountry \|\| undefined\}/);
});

test("the country message is not duplicated at the bottom of the section", () => {
  const occurrences = source.split("בחרו מדינה כדי להתחיל לחפש").length - 1;
  assert.equal(occurrences, 1);
});

test("the message and the field both carry a visible error style", () => {
  assert.match(source, /className="mt-1 block text-\[\.78rem\] font-\[650\] leading-\[1\.3\] text-\[#a3271f\]"/);
  assert.match(source, /className=\{needRole \? 'border-\[#a3271f\]' : undefined\}/);
  assert.match(source, /className=\{needCountry \? 'border-\[#a3271f\]' : undefined\}/);
});
