import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import ts from "typescript";

const source = readFileSync(new URL("../lib/career-card.tsx", import.meta.url), "utf8");
const dir = mkdtempSync(join(tmpdir(), "cc-"));
const file = join(dir, "career-card.mjs");
writeFileSync(file, ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText);
const lib = await import(file);

const input = { name: "דנה כהן", roles: "מנהלת מוצר, אנליסטית", about: "ניסיון בניהול פרויקטים, עבודה עם נתונים", city: "תל אביב", photo: "", lang: "he" };

test("generates a card with nickname, roles and skills from few inputs", () => {
  const card = lib.generateCard(input);
  assert.equal(card.roles.length, 2);
  assert.ok(card.nickname.length > 3);
  assert.ok(card.skills.length >= 3 && card.skills.length <= 5);
  assert.equal(card.cvShared, false);
  assert.equal(card.theme, "trading");
});

test("empty about still produces a summary and no purple-free surprises", () => {
  const card = lib.generateCard({ ...input, about: "" });
  assert.ok(card.about.length > 10);
});

test("share link round-trips and never carries the CV unless switched on", () => {
  const card = { ...lib.generateCard(input), cvUrl: "https://example.com/cv.pdf", cvShared: false };
  assert.equal(lib.decodeCard(lib.encodeCard(card)).cvUrl, "");
  const on = lib.decodeCard(lib.encodeCard({ ...card, cvShared: true }));
  assert.equal(on.cvUrl, "https://example.com/cv.pdf");
  assert.equal(on.name, "דנה כהן");
});

test("rejects unsafe CV links and broken payloads", () => {
  assert.equal(lib.safeHttpUrl("javascript:alert(1)"), "");
  assert.equal(lib.safeHttpUrl("example.com/cv"), "https://example.com/cv");
  assert.equal(lib.decodeCard("not-a-card"), null);
});

test("photo must be a small jpeg data url", () => {
  const card = lib.generateCard({ ...input, photo: "data:text/html;base64,AAAA" });
  assert.equal(card.photo, "");
});

test("another archetype changes the nickname", () => {
  assert.notEqual(lib.nicknameFor(0, "he"), lib.nicknameFor(1, "he"));
});
