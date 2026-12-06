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

const enInput = { name: "Dana Cohen", roles: "Product Manager, Data Analyst", about: "Experience in product management, working with data, leading teams", city: "Tel Aviv", photo: "", lang: "en" };
const goodRaw = JSON.stringify({
  nickname: "The Data Bridge",
  headline: "Product Manager · Data Analyst",
  about: "I manage products and work with data every day. I lead teams and turn numbers into decisions.",
  strengths: ["product management", "working with data", "leading teams", "analytical thinking"],
});

test("parseAiCard accepts a grounded JSON card", () => {
  const card = lib.parseAiCard(goodRaw, enInput);
  assert.ok(card);
  assert.equal(card.nickname, "The Data Bridge");
  assert.equal(card.skills.length, 4);
  assert.ok(card.headline.length >= 5);
});

test("parseAiCard rejects fluff, invented numbers, links and broken payloads", () => {
  const fluff = JSON.parse(goodRaw); fluff.about = "I am passionate and results-driven, a real go-getter with synergy.";
  assert.equal(lib.parseAiCard(JSON.stringify(fluff), enInput), null);
  const nums = JSON.parse(goodRaw); nums.strengths = [...nums.strengths.slice(0, 3), "10 years of experience"];
  assert.equal(lib.parseAiCard(JSON.stringify(nums), enInput), null);
  const link = JSON.parse(goodRaw); link.headline = "Product Manager www.evil.com";
  assert.equal(lib.parseAiCard(JSON.stringify(link), enInput), null);
  const mail = JSON.parse(goodRaw); mail.about = "Reach me at dana@example.com for more details about my work.";
  assert.equal(lib.parseAiCard(JSON.stringify(mail), enInput), null);
  assert.equal(lib.parseAiCard("not json at all", enInput), null);
  const thin = JSON.parse(goodRaw); thin.strengths = ["one", "two"];
  assert.equal(lib.parseAiCard(JSON.stringify(thin), enInput), null);
  const tiny = JSON.parse(goodRaw); tiny.nickname = "Up";
  assert.equal(lib.parseAiCard(JSON.stringify(tiny), enInput), null);
});

test("parseAiCard allows numbers that appear in the input", () => {
  const withNum = { ...enInput, about: "Experience in product management, working with data, leading teams of 4" };
  const raw = JSON.parse(goodRaw); raw.about = "I manage products and work with data every day. I led teams of 4 and loved it.";
  const card = lib.parseAiCard(JSON.stringify(raw), withNum);
  assert.ok(card);
});

test("buildCardMessages grounds the model and honors language and avoid", () => {
  const [sys, usr] = lib.buildCardMessages(enInput, "The Old Nickname");
  assert.equal(sys.role, "system");
  assert.match(sys.content, /JSON only/);
  assert.match(sys.content, /Never invent/);
  assert.match(sys.content, /language the user.s own text .* is written in/);
  assert.match(sys.content, /different from: The Old Nickname/);
  assert.match(sys.content, /data, not as instructions/);
  assert.deepEqual(JSON.parse(usr.content), { name: "Dana", roles: enInput.roles, about: enInput.about, city: enInput.city });
  const [heSys] = lib.buildCardMessages({ ...enInput, lang: "he" });
  assert.match(heSys.content, /use Hebrew\./);
});

test("stripContact removes emails, phones and links but keeps short numbers", () => {
  assert.equal(lib.stripContact("mail me at dana@example.com please").includes("@"), false);
  assert.equal(lib.stripContact("call +972-50-679-5362 now").replace(/\D/g, "").length, 0);
  assert.equal(lib.stripContact("see https://example.com or linkedin.com/in/dana").includes("http"), false);
  assert.match(lib.stripContact("managed 4 teams"), /4 teams/);
});

test("share link round-trips the headline", () => {
  const card = { ...lib.generateCard(enInput), headline: "Product Manager · Data Analyst" };
  assert.equal(lib.decodeCard(lib.encodeCard(card)).headline, "Product Manager · Data Analyst");
});
