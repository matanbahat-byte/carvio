import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {HomeIndexHeroLink} from '../components/home-index-hero-link.ts';

// The hero link must stay useful before/without the market API response:
// no counts, but a working, honest link to the jobs index in both languages.
test('hero index entry renders the fallback link in Hebrew and English', () => {
  for (const language of ['he', 'en']) {
    const html = renderToStaticMarkup(createElement(HomeIndexHeroLink, {language}));
    assert.ok(html.includes(`href="/israel-jobs?lang=${language}"`), language);
    assert.ok(html.includes(language === 'he' ? 'משרות ישירות ממעסיקים' : 'Direct from employers'), language);
    const visibleText = html.replace(/<[^>]+>/g, '');
    assert.ok(!/\d/.test(visibleText), 'no invented counts before stats load');
  }
});
