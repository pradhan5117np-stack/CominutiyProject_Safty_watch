import { launchBrowser } from "./browser.mjs";

const browser = await launchBrowser();
const options = {
  viewport: { width: 390, height: 844 },
  permissions: [
    "geolocation",
    "microphone",
    "clipboard-read",
    "clipboard-write",
  ],
  geolocation: { latitude: 12.9716, longitude: 77.5946 },
};
try {
  const firstContext = await browser.newContext(options);
  const firstPage = await firstContext.newPage();
  const phone = String(7000000000 + Math.floor(Math.random() * 99999999));
  const name = `Random Member ${Date.now()}`;
  await firstPage.goto("http://127.0.0.1:5173/?demo=1");
  await firstPage.getByLabel("Mobile number").fill(phone);
  await firstPage.getByLabel("Full name").fill(name);
  await firstPage.getByLabel("House number").fill("19");
  await firstPage.getByRole("button", { name: "Join community" }).click();
  await firstPage
    .getByText(`Hi, ${name.split(" ")[0]}`)
    .waitFor({ timeout: 15000 });
  console.log("one-screen phone registration: passed");

  const state = await firstContext.storageState();
  const secondContext = await browser.newContext({
    ...options,
    storageState: state,
  });
  try {
    const returningPage = await secondContext.newPage();
    await returningPage.goto("http://127.0.0.1:5173/?demo=1");
    await returningPage.getByLabel("Mobile number").fill(phone);
    await returningPage.getByRole("button", { name: "Join community" }).click();
    await returningPage
      .getByText(`Hi, ${name.split(" ")[0]}`)
      .waitFor({ timeout: 15000 });
    const savedProfiles = await returningPage.evaluate(() => {
      const db = JSON.parse(localStorage.getItem("safety-watch-db-v1") || "{}");
      return db.profiles || [];
    });
    if (savedProfiles.length !== 1 || savedProfiles[0].name !== name) {
      throw new Error("Returning phone created or opened a duplicate profile.");
    }
    if (
      await returningPage
        .getByRole("heading", { name: /Join your Community/ })
        .count()
    ) {
      throw new Error("Existing phone opened a duplicate registration form.");
    }
    console.log("returning phone opens its existing member profile: passed");

    await returningPage.goto("http://127.0.0.1:5173/#/settings");
    await returningPage
      .getByRole("link", { name: "Pre-demo self-check" })
      .click();
    await returningPage
      .getByRole("heading", { name: /Device check/ })
      .waitFor();
    await returningPage.locator(".check-row").nth(8).waitFor();
    const checkText = (
      await returningPage.locator(".check-list").innerText()
    ).replaceAll("\n", " ");
    if (
      !checkText.includes("Self-message round trip") ||
      !checkText.includes("Language switch works") ||
      !checkText.includes("calls may fail across different networks")
    ) {
      throw new Error(
        "The self-check page did not report expected live checks.",
      );
    }
    await returningPage.getByRole("button", { name: "Copy results" }).click();
    await returningPage
      .getByRole("status")
      .filter({ hasText: "Results copied" })
      .waitFor();
    const copiedResults = await returningPage.evaluate(() =>
      navigator.clipboard.readText(),
    );
    if (!copiedResults.includes("Self-message round trip"))
      throw new Error("Copied report did not include the self-message result.");
    console.log(
      "/check reports local pass and fix statuses and copies results: passed",
    );

    await returningPage.setViewportSize({ width: 900, height: 900 });
    await returningPage.goto("http://127.0.0.1:5173/#/");
    await returningPage.locator(".demo-panel").waitFor({ state: "visible" });
    await returningPage
      .locator(".demo-panel")
      .getByRole("link", { name: "Pre-demo self-check" })
      .click();
    await returningPage
      .getByRole("heading", { name: /Device check/ })
      .waitFor();
    console.log("desktop Demo controls link opens /check: passed");
  } finally {
    await secondContext.close();
  }
  await firstContext.close();
} finally {
  await browser.close();
}
