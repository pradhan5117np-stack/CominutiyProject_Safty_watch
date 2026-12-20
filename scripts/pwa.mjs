import { chromium, expect } from "@playwright/test";

const url =
  process.argv[2] || "http://127.0.0.1:4173/CominutiyProject_Safty_watch/";
const browser = await chromium.launch({ headless: true });
try {
  const context = await browser.newContext({ serviceWorkers: "allow" });
  const page = await context.newPage();
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForFunction(
    () => navigator.serviceWorker.controller !== null,
    null,
    { timeout: 30000 },
  );
  const manifestUrl = await page
    .locator('link[rel="manifest"]')
    .getAttribute("href");
  const manifestResponse = await context.request.get(
    new URL(manifestUrl, url).href,
  );
  expect(manifestResponse.ok()).toBeTruthy();
  const manifest = await manifestResponse.json();
  expect(manifest.display).toBe("standalone");
  expect(manifest.icons.some((icon) => icon.sizes === "192x192")).toBeTruthy();
  expect(manifest.icons.some((icon) => icon.sizes === "512x512")).toBeTruthy();
  console.log("PWA manifest and controlling service worker: passed");
  await context.setOffline(true);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page
    .getByLabel("Mobile number")
    .or(page.getByRole("button", { name: "Join live demo" }))
    .first()
    .waitFor({ timeout: 10000 });
  console.log("Offline PWA shell: passed");
} finally {
  await browser.close();
}
