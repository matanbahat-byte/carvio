import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {isInAppWebView, InAppBrowserHint} from '../components/in-app-browser-hint.ts';

const IPHONE_SAFARI = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const ANDROID_CHROME = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';
const LINKEDIN = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 LinkedInApp';
const FACEBOOK = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/440.0.0.0.0;]';
const INSTAGRAM = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.0.0 Mobile Safari/537.36 Instagram 315.0.0.0.0 Android';

test('UA detection flags in-app webviews and leaves regular browsers alone', () => {
  for (const ua of [LINKEDIN, FACEBOOK, INSTAGRAM]) assert.ok(isInAppWebView(ua), ua.slice(0, 40));
  for (const ua of [IPHONE_SAFARI, ANDROID_CHROME]) assert.ok(!isInAppWebView(ua), ua.slice(0, 40));
});

test('hint renders guidance in both languages inside a webview, nothing in a regular browser', () => {
  for (const language of ['he', 'en']) {
    const shown = renderToStaticMarkup(createElement(InAppBrowserHint, {language, ua: LINKEDIN}));
    assert.ok(shown.includes(language === 'he' ? 'פתיחה בדפדפן' : 'Open in browser'), language);
    const hidden = renderToStaticMarkup(createElement(InAppBrowserHint, {language, ua: IPHONE_SAFARI}));
    assert.equal(hidden, '', language);
  }
});
