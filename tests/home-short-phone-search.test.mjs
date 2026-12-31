import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const css = readFileSync(new URL("../components/home-short-phone.css", import.meta.url), "utf8");
const searchForm = readFileSync(new URL("../components/public-search-form.tsx", import.meta.url), "utf8");
const home = readFileSync(new URL("../components/home-public-search.tsx", import.meta.url), "utf8");

function shortPhoneBlock() {
  const start = css.indexOf("@media (max-width: 767px) and (max-height: 740px)");
  assert.notEqual(start, -1, "the short-phone rule must exist");
  const open = css.indexOf("{", start);
  let depth = 0;
  for (let index = open; index < css.length; index += 1) {
    if (css[index] === "{") depth += 1;
    if (css[index] === "}") {
      depth -= 1;
      if (depth === 0) return css.slice(open, index + 1);
    }
  }
  throw new Error("unterminated short-phone rule");
}

test("the short-phone stylesheet is loaded by the home search", () => {
  assert.match(home, /import '\.\/home-short-phone\.css';/);
});

test("short phones reserve room for the fixed bottom bar", () => {
  const block = shortPhoneBlock();
  assert.match(block, /\.carvio-welcome\[lang\]\s*\{[^}]*padding-bottom:\s*calc\(4\.75rem \+ env\(safe-area-inset-bottom\)\)/);
});

test("the climber keeps its design size on short phones", () => {
  const block = shortPhoneBlock();
  const climb = block.match(/\.carvio-welcome\[lang\] \.hero-climb\s*\{[^}]*\}/);
  assert.ok(climb, "the short-phone rule must set the climber width explicitly");
  assert.match(climb[0], /width:\s*clamp\(11rem,\s*44vw,\s*13rem\)/);
  // globals.css still shrinks the illustration to 6.5rem; these rules must win over it.
  assert.doesNotMatch(block, /6\.5rem/);
  assert.match(block, /\.carvio-welcome\[lang\]/);
});

test("the resume chip is one line on short phones and carries a stable hook", () => {
  const block = shortPhoneBlock();
  assert.match(block, /\[data-resume-search\]\s*\{[^}]*display:\s*flex/);
  assert.match(block, /\[data-resume-search\]\s*\{[^}]*margin-bottom:\s*\.4rem/);
  assert.match(searchForm, /data-resume-search/);
});

test("the search button stays a 42px touch target on short phones", () => {
  const block = shortPhoneBlock();
  assert.match(block, /button\.welcome-search-primary\s*\{\s*min-height:\s*42px/);
});
