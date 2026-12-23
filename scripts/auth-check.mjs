import { existsSync } from "node:fs";
import { chromium } from "@playwright/test";

const edgePath = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const browser = await chromium.launch({
  headless: true,
  ...(existsSync(edgePath) ? { executablePath: edgePath } : {}),
});
const options = {
  viewport: { width: 390, height: 844 },
  permissions: ["geolocation", "microphone"],
  geolocation: { latitude: 12.9716, longitude: 77.5946 },
};
try {
  const firstContext = await browser.newContext(options);
  const firstPage = await firstContext.newPage();
  const phone = String(7000000000 + Math.floor(Math.random() * 99999999));
  const name = `Random Member ${Date.now()}`;
  await firstPage.goto("http://127.0.0.1:5173/?demo=1");
  await firstPage.getByLabel("Mobile number").fill(phone);
  await firstPage.getByRole("button", { name: "Send code" }).click();
  const code = firstPage.locator(".sms-banner b");
  await code.waitFor();
  if (!/^\d{6}$/.test(await code.innerText())) {
    throw new Error("Demo SMS did not show a six-digit random code.");
  }
  await firstPage
    .getByRole("heading", { name: /Join your Community/ })
    .waitFor({ timeout: 15000 });
  await firstPage.getByLabel("Full name").fill(name);
  await firstPage.getByLabel("House number").fill("19");
  await firstPage.getByRole("button", { name: "Join community" }).click();
  await firstPage
    .getByText(`Hi, ${name.split(" ")[0]}`)
    .waitFor({ timeout: 15000 });
  console.log("random OTP, auto-fill, and registration: passed");

  const state = await firstContext.storageState();
  const secondContext = await browser.newContext({
    ...options,
    storageState: state,
  });
  try {
    const returningPage = await secondContext.newPage();
    await returningPage.goto("http://127.0.0.1:5173/?demo=1");
    await returningPage.getByLabel("Mobile number").fill(phone);
    await returningPage.getByRole("button", { name: "Send code" }).click();
    await returningPage
      .getByText(`Hi, ${name.split(" ")[0]}`)
      .waitFor({ timeout: 15000 });
    if (
      await returningPage
        .getByRole("heading", { name: /Join your Community/ })
        .count()
    ) {
      throw new Error("Returning phone unexpectedly opened registration.");
    }
    console.log("returning phone login in a second browser context: passed");
  } finally {
    await secondContext.close();
  }
  await firstContext.close();
} finally {
  await browser.close();
}
