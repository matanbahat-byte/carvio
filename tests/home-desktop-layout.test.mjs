import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const css = readFileSync(new URL("../components/home-desktop-layout.css", import.meta.url), "utf8");
const dashboard = readFileSync(new URL("../app/_workspace/Dashboard.tsx", import.meta.url), "utf8");

test("the desktop layout stylesheet is loaded by the landing", () => {
  assert.match(dashboard, /import "@\/components\/home-desktop-layout\.css";/);
});

test("the two-column hero only applies above 1024px", () => {
  assert.match(css, /@media \(min-width: 1024px\) \{/);
  const block = css.slice(css.indexOf("@media (min-width: 1024px)"));
  assert.match(block, /\.carvio-welcome\[lang\] \.welcome-hero \{[^}]*display: grid/);
  assert.match(block, /grid-template-columns: minmax\(0, 1\.05fr\) minmax\(19rem, \.95fr\)/);
  // Phone and tablet rules must not be touched: no bare .welcome-hero rule outside the query.
  assert.doesNotMatch(css.slice(0, css.indexOf("@media (min-width: 1024px)")).replace(/\/\*[\s\S]*?\*\//g, "").trim(), /\.welcome-hero/);
});

test("the copy keeps the reading column and the art sits beside it", () => {
  const block = css.slice(css.indexOf("@media (min-width: 1024px)"));
  assert.match(block, /\.carvio-welcome\[lang\] \.welcome-copy \{ grid-column: 1; grid-row: 1 \/ span 2; max-width: 40rem; \}/);
  assert.match(block, /\.carvio-art-landing \{[^}]*grid-column: 2; grid-row: 1/);
  assert.match(block, /\.welcome-career-tools \{[^}]*grid-column: 2; grid-row: 2/);
});

test("the flex fallback in globals.css is overridden without !important", () => {
  const block = css.slice(css.indexOf("@media (min-width: 1024px)"));
  assert.doesNotMatch(block, /!important/);
  // [lang] gives the rules the extra specificity they need over `.carvio-welcome .welcome-hero`.
  assert.match(block, /\.carvio-welcome\[lang\]/);
});
