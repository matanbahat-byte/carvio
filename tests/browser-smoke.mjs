import { chromium, devices } from "playwright";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";

const base = process.env.CARVIO_BASE_URL || "https://carvio-pi.vercel.app/?workspace=1";
const output = "artifacts/browser-smoke";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true });
const smokeOrigin = new URL(base).origin;

async function enforceReadOnlySmoke(context) {
  // Enable privacy in the page as well as on requests. The network gate is
  // independent of that preference and runs before the first navigation.
  await context.addInitScript(() => {
    Object.defineProperty(navigator, "doNotTrack", { configurable: true, get: () => "1" });
  });
  await context.routeWebSocket(/.*/, (socket) => socket.close());
  await context.route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== smokeOrigin) return route.abort("blockedbyclient");
    // Never call an application API (including telemetry and GET handlers that
    // may change state), an auth callback, or a non-read HTTP method.
    if (url.pathname.startsWith("/api/") || url.pathname === "/api") {
      return route.abort("blockedbyclient");
    }
    const allowedPath = url.pathname === "/" || url.pathname === "/find" ||
      url.pathname.startsWith("/_next/static/") || url.pathname === "/favicon.ico" ||
      /^\/(?:carvio-[a-z0-9-]+\.(?:png|jpe?g|webp|webm|mp4)|people\/[a-z0-9-]+\.jpg)$/.test(url.pathname);
    if (!allowedPath || !["GET", "HEAD"].includes(request.method())) {
      return route.abort("blockedbyclient");
    }
    // Do not let a redirect escape the gate. Playwright may otherwise call a
    // route handler only for the initial URL in a redirect chain.
    const response = await route.fetch({ maxRedirects: 0 });
    if (response.status() >= 300 && response.status() < 400 && response.headers().location) {
      return route.abort("blockedbyclient");
    }
    return route.fulfill({ response });
  });
}

let failed = false;
try {
  for (const [name, options] of [
    ["desktop", { viewport: { width: 1440, height: 900 } }],
    ["mobile", { ...devices["Pixel 7"] }],
  ]) {
    const context = await browser.newContext({
      ...options,
      serviceWorkers: "block",
      extraHTTPHeaders: { DNT: "1" },
    });
    await enforceReadOnlySmoke(context);
    const page = await context.newPage();
    const exceptions = [];
    page.on("pageerror", (error) => exceptions.push(error.message));
    const response = await page.goto(base, { waitUntil: "domcontentloaded", timeout: 45000 });
    assert.ok(response, name + ": no HTTP response");
    assert.ok(response.status() < 400, name + ": HTTP " + response.status());
    await page.locator("body").waitFor({ state: "visible", timeout: 15000 });
    await page.waitForTimeout(2500);
    const body = await page.locator("body").innerText();
    assert.ok(body.trim().length > 80, name + ": page has too little visible content");
    assert.ok(/carvio/i.test(body + " " + (await page.title())), name + ": CARVIO branding missing");
    assert.ok(!/application error: a client-side exception has occurred/i.test(body), name + ": Next.js client error");
    assert.deepEqual(exceptions, [], name + ": uncaught browser exceptions");
    // Exercise the public search flow without opening external sites or writing user data.
    const searchEntry = page.locator(".home-search-first-cta, .first-job-decision-actions button").filter({ hasText: /search|לחיפוש|חיפוש/i });
    if (await searchEntry.count() && await searchEntry.first().isVisible()) {
      const homeForm = page.locator(".home-search-first-form");
      if (await homeForm.count()) {
        // Search-first Home: the form is on the page itself (no intermediate click).
        await homeForm.locator("input").first().fill("Supply Chain Manager");
        // The stable value is Israel in both Hebrew and English.
        await homeForm.locator("select").first().selectOption({ value: "Israel" });
        assert.ok(await searchEntry.first().isEnabled(), name + ": home search CTA disabled after valid role and country");
        await searchEntry.first().click();
      } else {
        await searchEntry.first().click();
        const roleInput = page.locator('input[list="carvio-role-options"]');
        await roleInput.waitFor({ state: "visible", timeout: 10000 });
        await roleInput.fill("Supply Chain Manager");
        const searchCountry = page.locator(".search-form-grid select").first();
        await searchCountry.selectOption({ value: "Israel" });
        const launch = page.locator(".search-launch-button");
        assert.ok(await launch.isEnabled(), name + ": search launch disabled after valid role and country");
        await launch.click();
      }
      const searchCards = page.locator("a[href*='linkedin.com'], a[href*='indeed.com'], a[href*='google.com']");
      await searchCards.first().waitFor({ state: "attached", timeout: 10000 });
      const destinations = await searchCards.evaluateAll((links) => links.map((a) => a.href));
      const isHost = (url, host) => {
        try {
          const parsed = new URL(url);
          return parsed.protocol === "https:" && (parsed.hostname === host || parsed.hostname.endsWith("." + host));
        } catch {
          return false;
        }
      };
      assert.ok(destinations.some((url) => isHost(url, "linkedin.com")), name + ": LinkedIn search link missing");
      assert.ok(destinations.some((url) => isHost(url, "google.com") || isHost(url, "indeed.com")), name + ": alternative search source missing");
      assert.ok(destinations.every((url) => url.startsWith("https://")), name + ": search sources must use HTTPS");
      assert.ok(destinations.every((url) => ["linkedin.com", "google.com", "indeed.com"].some((host) => isHost(url, host))), name + ": unexpected or deceptive search source hostname");
      // Source links need discernible labels for keyboard and screen-reader users.
      const sourceLabels = await searchCards.evaluateAll((links) => links.map((a) =>
        (a.getAttribute("aria-label") || a.innerText || a.textContent || a.getAttribute("title") || "").trim()
      ));
      assert.ok(sourceLabels.every((label) => label.length > 0), name + ": unlabeled external search link");
      // Returning to CARVIO after visiting an external search source must preserve a usable workspace.
      // Simulate the return with a reload; do not navigate to providers or write user data.
      const reloadResponse = await page.reload({ waitUntil: "domcontentloaded", timeout: 45000 });
      assert.ok(reloadResponse, name + ": no HTTP response on search return");
      assert.ok(reloadResponse.status() < 400, name + ": search return HTTP " + reloadResponse.status());
      await page.locator("body").waitFor({ state: "visible", timeout: 15000 });
      await page.waitForTimeout(2500);
      const returnedBody = await page.locator("body").innerText();
      assert.ok(returnedBody.trim().length > 80, name + ": empty workspace after returning from search");
      assert.ok(!/application error: a client-side exception has occurred/i.test(returnedBody), name + ": client error after search return");
      assert.deepEqual(exceptions, [], name + ": browser exception after search return");
      const returnEntry = page.locator(".first-job-decision-actions button, .home-search-first-cta").filter({ hasText: /search|לחיפוש/i });
      const returnRole = page.locator('input[list="carvio-role-options"]');
      // After a reload the app resumes the saved search on /find: the search summary with its source links stays usable.
      const returnResults = page.locator("a[data-search-provider]");
      assert.ok(
        (await returnEntry.count() > 0 && await returnEntry.first().isVisible()) ||
        (await returnRole.count() > 0 && await returnRole.first().isVisible()) ||
        (await returnResults.count() > 0 && await returnResults.first().isVisible()),
        name + ": search is no longer accessible after reload"
      );
      console.log("PASS " + name + " search return | workspace usable after reload");
      console.log("PASS " + name + " search | sources " + destinations.length);
    } else {
      throw new Error(name + ": search entry missing; refusing to silently skip the search journey");
    }
    await page.screenshot({ path: output + "/" + name + ".png", fullPage: true });
    console.log("PASS " + name + " | HTTP " + response.status() + " | title: " + await page.title());
    await context.close();
  }
} catch (error) {
  failed = true;
  console.error("FAIL browser smoke:", error);
} finally {
  await browser.close();
}
if (failed) process.exitCode = 1;
