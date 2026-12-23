// Supply a local CARVIO build with the isolated cloud fixture and guest analytics enabled.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "playwright";
import { WHATSAPP_BANNER_COPY, WHATSAPP_CHANNEL_LINK, WHATSAPP_SHARE_LINK } from "../lib/whatsapp-channel-copy.ts";
import { WHATSAPP_BANNER_STORAGE_KEY } from "../lib/whatsapp-channel-banner.ts";

const base = process.env.CARVIO_BASE_URL || "http://127.0.0.1:3120";
assert.equal(new URL(base).hostname, "127.0.0.1", "Use an isolated local build, never production");
const output = process.env.CARVIO_WHATSAPP_ARTIFACTS || "artifacts/whatsapp-banner";
await mkdir(output, { recursive: true });
const executablePath = process.env.CARVIO_CHROME;
const browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}) });
const A = "11111111-1111-4111-8111-111111111111";
const expire = Math.floor(Date.now() / 1000) + 3600;
const b64 = (v) => Buffer.from(JSON.stringify(v)).toString("base64url");
const token = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: A, role: "authenticated", aud: "authenticated", exp: expire })}.fixture`;
const day = 86_400_000;
const settle = async (page, events, expected) => {
  await page.waitForFunction(() => Boolean(document.querySelector(".hero-cloud-button")));
  if (expected) {
    const card = page.locator("[data-whatsapp-banner]");
    await card.waitFor({ state: "visible" });
    await card.evaluate(node => node.scrollIntoView({ block: "center", behavior: "instant" }));
    if (expected !== "without-analytics") {
      const expectedViews = typeof expected === "number" ? expected : 1;
      const views = () => names(events).filter(name => name === "whatsapp_banner_view").length;
      for (let attempt = 0; views() < expectedViews && attempt < 30; attempt++) await page.waitForTimeout(50);
      assert.equal(views(), expectedViews);
    }
  } else {
    await page.waitForTimeout(400);
    assert.equal(await page.locator("[data-whatsapp-banner]").count(), 0);
  }
  assert.ok(events.every(event => Object.keys(event).join() === "whatsappBanner"));
};

async function device({ language = "he", width = 390, welcome = false, signed = true, dnt = false, entry } = {}) {
  const context = await browser.newContext({ viewport: { width, height: width < 700 ? 880 : 1000 }, locale: language === "he" ? "he-IL" : "en-US" });
  const user = { id: A, email: "fixture-user@example.test", aud: "authenticated", role: "authenticated", created_at: new Date(Date.now() - (welcome ? 60_000 : 90 * day)).toISOString(), app_metadata: { provider: "email" }, user_metadata: {} };
  if (signed) {
    const session = { access_token: token, refresh_token: "fixture-refresh", expires_at: expire, expires_in: 3600, token_type: "bearer", user };
    await context.addCookies([{ name: "sb-cloud-fixture-auth-token", value: "base64-" + b64(session), url: base, sameSite: "Lax" }]);
  }
  await context.addCookies([{ name: "carvio_guest", value: "existing-guest-fixture", url: base }]);
  if (dnt) await context.addInitScript(() => Object.defineProperty(navigator, "doNotTrack", { get: () => "1" }));
  await context.route("https://cloud-fixture.invalid/**", async (route) => {
    const request = route.request();
    const headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "GET,POST,PATCH,OPTIONS", "content-type": "application/json" };
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    if (request.url().endsWith("/auth/v1/user")) return route.fulfill({ json: user, headers });
    if (request.url().includes("/product_events") && request.method() === "POST") {
      assert.ok(request.postDataJSON().every(row => !row.event_name?.startsWith("whatsapp_")), "Account analytics must never link banner interactions to a user");
    }
    return route.fulfill({ json: [], headers });
  });
  await context.route(/https:\/\/(whatsapp\.com|wa\.me)\//, (route) => route.fulfill({ body: "WhatsApp fixture" }));
  const events = [];
  await context.route("**/api/guest-events", async (route) => {
    const request = route.request(), payload = request.postDataJSON();
    if (payload.whatsappBanner) {
      const headers = await request.allHeaders();
      assert.equal(headers.cookie, undefined);
      assert.equal(headers.authorization, undefined);
      assert.equal(headers.referer, undefined);
      events.push(payload);
    }
    await route.fulfill({ status: 200, json: { accepted: true } });
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  const workspace = `/?workspace=1&lang=${language}${welcome ? "&cloud=connected" : ""}`;
  await page.goto(`${base}${entry ?? workspace}`);
  return { context, page, events, errors, workspace };
}

const names = (events) => events.map((payload) => payload.whatsappBanner);
try {
  for (const { language, width, welcome } of [
    { language: "he", width: 390, welcome: true },
    { language: "he", width: 1440, welcome: false },
    { language: "en", width: 320, welcome: false },
    { language: "en", width: 1440, welcome: true },
  ]) {
    const { context, page, events, errors } = await device({ language, width, welcome });
    const text = WHATSAPP_BANNER_COPY[language];
    const card = page.locator("#dashboard [data-whatsapp-banner]");
    await settle(page, events, true);
    assert.equal(await card.getAttribute("data-whatsapp-banner"), welcome ? "welcome" : "regular");
    assert.equal(await card.getAttribute("dir"), language === "he" ? "rtl" : "ltr");
    assert.equal(await card.locator("p").textContent(), text.body);
    assert.equal(await card.getByRole("link", { name: text.join, exact: true }).getAttribute("href"), WHATSAPP_CHANNEL_LINK);
    assert.equal(await card.getByRole("link", { name: text.share, exact: true }).getAttribute("href"), WHATSAPP_SHARE_LINK);
    assert.equal(await card.evaluate(e => e.getBoundingClientRect().width <= innerWidth && document.documentElement.scrollWidth <= innerWidth), true);
    await page.screenshot({ path: join(output, `${language}-${width}.png`), scale: "css" });
    for (const link of [text.join, text.share]) {
      const opened = page.waitForEvent("popup");
      await card.getByRole("link", { name: link, exact: true }).click();
      await (await opened).close();
    }
    await card.getByRole("button", { name: welcome ? text.skip : text.dismiss }).click();
    await card.waitFor({ state: "detached" });
    assert.deepEqual(names(events).sort(), ["whatsapp_banner_click", "whatsapp_banner_dismiss", "whatsapp_banner_view", "whatsapp_share_click"]);
    await page.reload();
    await settle(page, events, false);
    assert.equal(names(events).length, 4);
    assert.deepEqual(errors, []);
    await context.close();
  }
  const regular = await device();
  await settle(regular.page, regular.events, true);
  await regular.page.reload();
  await settle(regular.page, regular.events, false);
  await regular.page.evaluate(({ key, day }) => localStorage.setItem(key, JSON.stringify({ seenAt: Date.now() - 7 * day - 500 })), { key: WHATSAPP_BANNER_STORAGE_KEY, day });
  await regular.page.reload();
  await settle(regular.page, regular.events, 2);
  assert.deepEqual(names(regular.events), ["whatsapp_banner_view", "whatsapp_banner_view"]);
  await regular.context.close();

  for (const options of [{ signed: false }, { entry: "/?workspace=1&demo=1" }]) {
    const fixture = await device(options);
    await fixture.page.locator("#dashboard").waitFor();
    await fixture.page.waitForTimeout(350);
    assert.equal(await fixture.page.locator("[data-whatsapp-banner]").count(), 0);
    assert.deepEqual(fixture.events, []);
    await fixture.context.close();
  }
  const landing = await device({ entry: "/?welcome=1&lang=he" });
  await landing.page.locator(".carvio-welcome").waitFor();
  assert.equal(await landing.page.locator("[data-whatsapp-banner]").count(), 0);
  assert.deepEqual(landing.events, []);
  await landing.context.close();
  const dnt = await device({ dnt: true });
  await settle(dnt.page, dnt.events, "without-analytics");
  await dnt.page.locator("[data-whatsapp-banner] button").click();
  assert.deepEqual(dnt.events, []);
  await dnt.context.close();
  console.log("PASS: HE/EN at desktop/mobile sizes, signed-in/welcome/guest/demo/landing, links, dismiss and reload, week cap, privacy, four events");
} finally { await browser.close(); }
