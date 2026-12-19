import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
});
const page = await context.newPage();
const failures = [];
async function check(screen) {
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  console.log(`${screen}: ${result.violations.length} violations`);
  for (const violation of result.violations) {
    failures.push(
      `${screen}: ${violation.id} (${violation.nodes.map((node) => node.target.join(" ")).join(", ")})`,
    );
  }
}
try {
  await page.goto("http://127.0.0.1:5173/", { waitUntil: "domcontentloaded" });
  await page.getByLabel("Mobile number").waitFor();
  await check("sign in");
  const phone = String(7000000000 + Math.floor(Math.random() * 99999999));
  await page.getByLabel("Mobile number").fill(phone);
  await page.getByRole("button", { name: "Send code" }).click();
  await page
    .getByRole("heading", { name: /Join your Community/ })
    .waitFor({ timeout: 20000 });
  await page.getByLabel("Full name").fill(`Accessibility ${Date.now()}`);
  await page.getByLabel("House number").fill("1");
  await page.getByRole("button", { name: "Join community" }).click();
  await page.getByText("Hi, Accessibility").waitFor();
  await check("home");
  await page.goto("http://127.0.0.1:5173/#/alerts", {
    waitUntil: "domcontentloaded",
  });
  await page.getByRole("heading", { name: /Community Alerts/ }).waitFor();
  await check("alerts");
  await page.goto("http://127.0.0.1:5173/#/sos", {
    waitUntil: "domcontentloaded",
  });
  await page.getByRole("button", { name: "SOS" }).waitFor();
  await check("SOS");
  await page.goto("http://127.0.0.1:5173/#/chats", {
    waitUntil: "domcontentloaded",
  });
  await page.getByRole("heading", { name: /Private Chats/ }).waitFor();
  await check("chats");
  for (const [route, label] of [
    ["lost-found", "Lost and found"],
    ["hazards", "Hazard map"],
    ["water", "Water supply"],
    ["cctv", "CCTV registry"],
    ["announcements", "Announcements"],
  ]) {
    await page.goto(`http://127.0.0.1:5173/#/${route}`);
    await page.getByRole("button", { name: `Add ${label}` }).click();
    await check(`${route} form`);
  }
  await page.goto("http://127.0.0.1:5173/#/escort");
  await page.getByRole("button", { name: "New Walk together request" }).click();
  await check("escort request form");
  await page.goto("http://127.0.0.1:5173/#/child-safety");
  await page.getByRole("button", { name: "New Child safety request" }).click();
  await check("restricted child report form");
  await page.goto("http://127.0.0.1:5173/#/moderation");
  await check("moderation queue");
  await page.goto("http://127.0.0.1:5173/#/call-history");
  await check("call history");
  await page.goto("http://127.0.0.1:5173/#/settings");
  await page.getByLabel("Theme").selectOption("light");
  await page.getByLabel("Text size").selectOption("1.5");
  await page.goto("http://127.0.0.1:5173/#/water");
  await page.getByRole("button", { name: "Add Water supply" }).click();
  await check("water form, light theme, extra large text");
  if (failures.length) {
    console.error(failures.join("\n"));
    process.exitCode = 1;
  }
} finally {
  await browser.close();
}
