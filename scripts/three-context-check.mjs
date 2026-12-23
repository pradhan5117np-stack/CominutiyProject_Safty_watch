import { launchBrowser } from "./browser.mjs";

const origin = "http://127.0.0.1:5173/";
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
const browser = await launchBrowser();
const phone = () => String(7000000000 + Math.floor(Math.random() * 99999999));
const uniqueName = (role) =>
  `${role} ${Date.now()} ${Math.floor(Math.random() * 1000)}`;

async function register(page, number, name, role = "Resident") {
  await page.goto(`${origin}?demo=1`, { waitUntil: "domcontentloaded" });
  await page.getByLabel("Mobile number").fill(number);
  await page.getByRole("button", { name: "Send code" }).click();
  const displayedCode = page.locator(".sms-banner b");
  await displayedCode.waitFor();
  if (!/^\d{6}$/.test(await displayedCode.innerText()))
    throw new Error("A random six-digit demo OTP was not displayed.");
  await page.getByRole("heading", { name: /Join your Community/ }).waitFor();
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Street").selectOption("SIT 23rd");
  await page
    .getByLabel("House number")
    .fill(String(Math.floor(Math.random() * 99) + 1));
  await page.getByLabel("Role").selectOption(role);
  await page.getByRole("button", { name: "Join community" }).click();
  await page.getByText(`Hi, ${name.split(" ")[0]}`).waitFor({ timeout: 15000 });
}

async function copyLocalDb(source, target) {
  const value = await source.evaluate(() =>
    localStorage.getItem("safety-watch-db-v1"),
  );
  if (!value) throw new Error("The local demo database was empty.");
  await target.evaluate((db) => {
    localStorage.setItem("safety-watch-db-v1", db);
    window.dispatchEvent(new Event("storage"));
  }, value);
}

const adminContext = await browser.newContext(options);
let residentContext;
let returningContext;
try {
  const admin = await adminContext.newPage();
  const adminName = uniqueName("Organizer");
  const residentName = uniqueName("Resident");
  const adminPhone = phone();
  const residentPhone = phone();

  await register(admin, adminPhone, adminName);
  await admin.goto(`${origin}#/settings`);
  await admin.getByRole("link", { name: /Manage members/ }).waitFor();
  residentContext = await browser.newContext({
    ...options,
    storageState: await adminContext.storageState(),
  });
  const resident = await residentContext.newPage();
  await register(resident, residentPhone, residentName);
  await copyLocalDb(resident, admin);
  await admin.goto(`${origin}#/directory`);
  await admin.getByText(residentName).waitFor();
  console.log("two random OTP registrations and shared Directory view: passed");

  returningContext = await browser.newContext({
    ...options,
    storageState: await residentContext.storageState(),
  });
  const returning = await returningContext.newPage();
  await returning.goto(`${origin}?demo=1`, { waitUntil: "domcontentloaded" });
  await returning.getByLabel("Mobile number").fill(residentPhone);
  await returning.getByRole("button", { name: "Send code" }).click();
  await returning.locator(".sms-banner b").waitFor();
  await returning
    .getByText(`Hi, ${residentName.split(" ")[0]}`)
    .waitFor({ timeout: 15000 });
  console.log("returning phone in isolated third context: passed");

  await resident.goto(`${origin}#/sos`);
  await resident.getByLabel("Share location").check();
  await resident.getByRole("button", { name: "SOS" }).click();
  await resident.getByRole("button", { name: "TAP AGAIN" }).click();
  await resident.getByText("Your emergency").waitFor({ timeout: 10000 });
  await resident.waitForFunction(
    () => {
      const db = JSON.parse(localStorage.getItem("safety-watch-db-v1") || "{}");
      return (db.locations || []).length > 0;
    },
    null,
    { timeout: 10000 },
  );
  await copyLocalDb(resident, admin);
  await admin.goto(`${origin}#/`);
  await admin
    .getByRole("alertdialog", { name: "Emergency SOS" })
    .waitFor({ timeout: 10000 });
  await admin.getByRole("link", { name: "View and respond" }).click();
  await admin
    .getByRole("link", { name: "Open in maps" })
    .waitFor({ timeout: 10000 });
  await admin.getByRole("button", { name: "Acknowledge" }).click();
  await copyLocalDb(admin, resident);
  await resident
    .getByRole("heading", { name: "acknowledged" })
    .waitFor({ timeout: 10000 });
  console.log("two-context SOS, location, and acknowledgement: passed");

  await admin.goto(`${origin}#/directory`);
  await admin.getByRole("link", { name: `Chat with ${residentName}` }).click();
  const chatUrl = admin.url();
  const adminId = await admin.evaluate(() =>
    sessionStorage.getItem("safety-watch-user"),
  );
  await admin
    .getByRole("textbox", { name: "Message" })
    .fill("I can see your demo SOS location.");
  await admin.getByRole("button", { name: "Send message" }).click();
  await copyLocalDb(admin, resident);
  const sentState = await resident.evaluate(() => ({
    user: sessionStorage.getItem("safety-watch-user"),
    messages: JSON.parse(localStorage.getItem("safety-watch-db-v1") || "{}")
      .messages,
  }));
  if (
    !sentState.messages?.some(
      (message) => message.body === "I can see your demo SOS location.",
    )
  )
    throw new Error(
      `Chat message did not reach resident context: ${JSON.stringify(sentState)}`,
    );
  await resident.goto(`${origin}#/chat/${adminId}`);
  await resident.getByText("I can see your demo SOS location.").waitFor();
  await resident
    .getByRole("textbox", { name: "Message" })
    .fill("I see the acknowledgement. Thank you.");
  await resident.getByRole("button", { name: "Send message" }).click();
  await copyLocalDb(resident, admin);
  await admin.getByText("I see the acknowledgement. Thank you.").waitFor();
  console.log(
    "private chat exchanged across two isolated user contexts: passed",
  );

  await returning.goto(`${origin}#/settings`);
  await returning.getByRole("link", { name: "Pre-demo self-check" }).click();
  await returning.getByRole("heading", { name: /Device check/ }).waitFor();
  await returning.locator(".check-row").nth(8).waitFor();
  console.log("third-context returning login and /check: passed");
} finally {
  await returningContext?.close();
  await residentContext?.close();
  await adminContext.close();
  await browser.close();
}
