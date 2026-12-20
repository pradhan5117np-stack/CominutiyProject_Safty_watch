import { chromium } from "@playwright/test";
const browser = await chromium.launch({
  headless: true,
  args: [
    "--use-fake-ui-for-media-stream",
    "--use-fake-device-for-media-stream",
    "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding",
  ],
});
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  permissions: ["geolocation", "microphone"],
  geolocation: { latitude: 12.9716, longitude: 77.5946 },
});
const a = await context.newPage();
const b = await context.newPage();
for (const page of [a, b])
  page.on("pageerror", (error) => console.error("browser error:", error.stack));
const nameA = `Member ${Date.now()}`;
const nameB = `Volunteer ${Date.now()}`;
const phoneA = String(7000000000 + Math.floor(Math.random() * 99999999));
const phoneB = String(8000000000 + Math.floor(Math.random() * 99999999));
async function register(page, phone, name, role, street = "Street A") {
  await page.goto("http://127.0.0.1:5173/", {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  await page.getByLabel("Mobile number").fill(phone);
  await page.getByRole("button", { name: "Send code" }).first().click();
  await page
    .getByRole("heading", { name: /Join your Community/ })
    .waitFor({ timeout: 20000 });
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Street").selectOption(street);
  await page
    .getByLabel("House number")
    .fill(String(Math.floor(Math.random() * 99) + 1));
  await page.getByLabel("Role").selectOption(role);
  await page.getByRole("button", { name: "Join community" }).click();
  await page.getByText(`Hi, ${name.split(" ")[0]}`).waitFor({ timeout: 20000 });
}
try {
  await register(a, phoneA, nameA, "Resident");
  await a.getByRole("link", { name: "Find a neighbor" }).waitFor();
  if (
    !(await a
      .locator(".tabbar")
      .evaluate((bar) => bar.scrollWidth <= bar.clientWidth))
  )
    throw new Error("Main navigation overflows the phone viewport.");
  await a.screenshot({ path: "docs/screenshots/home.png" });
  await a.goto("http://127.0.0.1:5173/#/settings", {
    waitUntil: "domcontentloaded",
  });
  await a.getByRole("link", { name: /Manage members/ }).waitFor();
  console.log("first member admin: passed");
  await register(b, phoneB, nameB, "Emergency volunteer", "SIT 23rd");
  await a.getByRole("link", { name: "More", exact: true }).click();
  await a.getByRole("link", { name: "Directory", exact: true }).click();
  await a.getByText(nameB).waitFor({ timeout: 10000 });
  console.log("directory live: passed");
  await a.goto("http://127.0.0.1:5173/#/help", {
    waitUntil: "domcontentloaded",
  });
  await a.getByRole("button", { name: "New help request" }).click();
  await a.getByPlaceholder("What do you need?").fill("Need bottled water");
  await a.getByPlaceholder("Details").fill("Please bring a spare bottle");
  await a.getByRole("button", { name: "Share request" }).click();
  await b.goto("http://127.0.0.1:5173/#/help", {
    waitUntil: "domcontentloaded",
  });
  await b.getByText("Need bottled water").waitFor({ timeout: 5000 });
  await a.getByRole("button", { name: "Mark closed" }).click();
  await b.getByText(/closed/).waitFor({ timeout: 5000 });
  console.log("help request lifecycle: passed");
  for (const [route, label, title] of [
    ["lost-found", "Lost and found", "Found a blue umbrella"],
    ["hazards", "Hazard map", "Uneven pavement"],
    ["drainage", "Drainage reports", "Blocked drain"],
    ["announcements", "Announcements", "Community meeting"],
  ]) {
    await a.goto(`http://127.0.0.1:5173/#/${route}`);
    await a.getByRole("button", { name: `Add ${label}` }).click();
    await a.getByLabel("Title", { exact: true }).fill(title);
    await a
      .getByLabel("Details", { exact: true })
      .fill("Near the main gate. Please contact me for details.");
    if (route === "hazards") {
      await a.getByRole("button", { name: "Use my current location" }).click();
      await a
        .getByText("Location added to this report.", { exact: false })
        .waitFor();
    }
    await a.getByRole("button", { name: "Save update" }).click();
    await a.getByRole("heading", { name: title, exact: true }).waitFor();
    await b.goto(`http://127.0.0.1:5173/#/${route}`);
    await b
      .getByRole("heading", { name: title, exact: true })
      .waitFor({ timeout: 5000 });
    if (route !== "announcements") {
      await a.getByRole("button", { name: "Mark resolved" }).first().click();
      await b.getByRole("button", { name: "Resolved", exact: true }).click();
      await b.getByRole("heading", { name: title, exact: true }).waitFor();
    }
    console.log(`${route} live lifecycle: passed`);
  }
  await b.goto("http://127.0.0.1:5173/#/hazards");
  await b
    .getByRole("heading", { name: "Drainage: Blocked drain", exact: true })
    .waitFor();
  await a.goto("http://127.0.0.1:5173/#/water");
  await a.getByRole("button", { name: "Add Water supply" }).click();
  await a.getByLabel("Start time").fill("2027-01-01T08:00");
  await a.getByLabel("End time").fill("2027-01-01T09:00");
  await a.getByLabel("Source", { exact: true }).selectOption("Official");
  await a.getByRole("button", { name: "Save update" }).click();
  await b.goto("http://127.0.0.1:5173/#/water");
  await b.getByText("Official", { exact: true }).waitFor();
  console.log("water schedule live: passed");
  await a.goto("http://127.0.0.1:5173/#/cctv");
  await a.getByRole("button", { name: "Add CCTV registry" }).click();
  await a.getByLabel("Camera coverage").fill("Public main gate");
  await a.getByRole("button", { name: "Save update" }).click();
  await a.getByText("Public main gate", { exact: true }).waitFor();
  await b.goto("http://127.0.0.1:5173/#/cctv");
  await b.getByRole("button", { name: "Request footage", exact: true }).click();
  await b
    .getByLabel("Reason and time period")
    .fill("Please review the gate at noon on January 1");
  await b.getByRole("button", { name: "Send request", exact: true }).click();
  await b.getByLabel("Reason and time period").waitFor({ state: "hidden" });
  await a.goto("http://127.0.0.1:5173/#/footage-requests");
  await a.getByRole("button", { name: "Approve for 24 hours" }).click();
  await b.goto("http://127.0.0.1:5173/#/footage-requests");
  await b.getByText("approved", { exact: true }).waitFor();
  console.log("camera request owner approval: passed");
  await a.getByLabel("Upload approved footage").setInputFiles({
    name: "gate.webm",
    mimeType: "video/webm",
    buffer: Buffer.from("test video access"),
  });
  await a.getByRole("button", { name: "Open approved footage" }).waitFor();
  await b.reload();
  await b.getByRole("button", { name: "Open approved footage" }).click();
  await b.locator('video[aria-label="Approved camera footage"]').waitFor();
  console.log("approved footage shared privately: passed");
  await a.goto("http://127.0.0.1:5173/#/escort");
  await a.getByRole("button", { name: "New Walk together request" }).click();
  await a
    .getByLabel("Public meeting point and time")
    .fill("Public gate at noon");
  await a.getByLabel("Details").fill("Walk to the bus stop together.");
  await a.getByRole("button", { name: "Share escort request" }).click();
  await b.goto("http://127.0.0.1:5173/#/escort");
  await b.getByRole("button", { name: "Offer to accompany" }).click();
  await a.getByRole("button", { name: "Complete walk" }).click();
  await a.getByRole("button", { name: "All", exact: true }).click();
  await a.getByText("completed", { exact: false }).waitFor();
  await b.goto("http://127.0.0.1:5173/#/child-safety");
  await b.getByRole("button", { name: "New Child safety request" }).click();
  await b.getByLabel("Brief concern").fill("Crossing concern");
  await b.getByLabel("Details").fill("Cars speed near the public crossing.");
  await b.getByRole("button", { name: "Send restricted report" }).click();
  await a.goto("http://127.0.0.1:5173/#/child-safety");
  await a.getByRole("heading", { name: "Crossing concern" }).waitFor();
  console.log("escort and restricted child report: passed");
  await a.goto("http://127.0.0.1:5173/#/alerts/new", {
    waitUntil: "domcontentloaded",
  });
  await a.getByRole("button", { name: "Fire", exact: true }).click();
  await a.screenshot({ path: "docs/screenshots/new-alert.png" });
  await a.getByRole("button", { name: "Continue" }).click();
  await a.getByPlaceholder("What happened?").fill("Smoke near the main gate");
  await a
    .getByPlaceholder("Add details that would help neighbors")
    .fill("Smoke is visible near the main gate. Please keep a safe distance.");
  await a.getByLabel("Photo (optional)").setInputFiles("public/icon-192.png");
  await a.getByRole("button", { name: "Review alert" }).click();
  await a.getByRole("button", { name: "Publish alert" }).click();
  await a.getByRole("heading", { name: /Community Alerts/ }).waitFor();
  await a.screenshot({ path: "docs/screenshots/alerts.png" });
  console.log("alert creation: passed");
  await a.getByText("Smoke near the main gate", { exact: true }).click();
  await a.getByRole("img", { name: "Alert photo" }).waitFor();
  await a
    .getByRole("img", { name: "Alert photo" })
    .evaluate((image) => image.decode());
  console.log("alert photo: passed");
  await a.goto("http://127.0.0.1:5173/#/");
  await a.getByRole("link", { name: /Emergency SOS/ }).click();
  await a.screenshot({ path: "docs/screenshots/sos.png" });
  await a.getByRole("button", { name: "SOS" }).click();
  await a.getByRole("button", { name: "TAP AGAIN" }).click();
  await a.getByText("Your emergency").waitFor({ timeout: 10000 });
  await b
    .getByRole("alertdialog", { name: "Emergency SOS" })
    .waitFor({ timeout: 10000 });
  console.log("live SOS: passed");
  await b.getByRole("link", { name: "View and respond" }).click();
  await b
    .getByRole("link", { name: "Open in maps" })
    .waitFor({ timeout: 10000 });
  console.log("live location: passed");
  await b.getByRole("button", { name: "Acknowledge" }).click();
  await a.getByText("acknowledged").first().waitFor({ timeout: 5000 });
  console.log("acknowledgement: passed");
  await a.goto("http://127.0.0.1:5173/#/directory", {
    waitUntil: "domcontentloaded",
  });
  await a.getByRole("link", { name: `Chat with ${nameB}` }).click();
  console.log("chat route:", a.url());
  await a.getByRole("textbox", { name: "Message" }).fill("Checking in");
  await a.getByRole("button", { name: "Send message" }).click();
  await b.goto("http://127.0.0.1:5173/#/chats", {
    waitUntil: "domcontentloaded",
  });
  await b.getByText("Checking in").waitFor({ timeout: 5000 });
  console.log("live chat: passed");
  await b.screenshot({ path: "docs/screenshots/chats.png" });
  await b.getByText("Checking in").click();
  await a.getByText(/Read/).waitFor({ timeout: 5000 });
  console.log("read receipt: passed");
  await a
    .getByLabel("Attach photo", { exact: true })
    .setInputFiles("public/icon-192.png");
  await b
    .getByRole("img", { name: "Shared photo", exact: true })
    .waitFor({ timeout: 10000 });
  await b
    .getByRole("img", { name: "Shared photo", exact: true })
    .evaluate((image) => image.decode());
  console.log("chat photo live: passed");
  await a.getByText("Privacy and safety", { exact: true }).click();
  await a.getByRole("button", { name: "Block member", exact: true }).click();
  await a
    .getByRole("button", { name: "Unblock member", exact: true })
    .waitFor();
  if (
    !(await a
      .getByRole("textbox", { name: "Message", exact: true })
      .isDisabled())
  )
    throw new Error("Blocking did not disable the composer.");
  await b
    .getByRole("textbox", { name: "Message", exact: true })
    .fill("Blocked test message");
  await b.getByRole("button", { name: "Send message", exact: true }).click();
  await b
    .getByText("Messages are unavailable for this conversation.", {
      exact: true,
    })
    .waitFor();
  await a.getByRole("button", { name: "Unblock member", exact: true }).click();
  await a.getByRole("button", { name: "Report member", exact: true }).click();
  await a
    .getByLabel("Reason for report")
    .fill("Review unwanted messages in this test conversation.");
  await a.getByRole("button", { name: "Send report", exact: true }).click();
  await a.getByText("Report sent to community administrators.").waitFor();
  const chatRoute = a.url();
  await a.goto("http://127.0.0.1:5173/#/moderation");
  await a.getByRole("button", { name: "Mark reviewed", exact: true }).click();
  await a.getByRole("button", { name: "Reviewed", exact: true }).click();
  await a
    .getByText("Review unwanted messages in this test conversation.", {
      exact: true,
    })
    .waitFor();
  await a.goto(chatRoute);
  console.log("blocking and moderation review: passed");
  await a.screenshot({ path: "docs/screenshots/chat-thread.png" });
  await a.getByRole("button", { name: "Call" }).click();
  await b
    .getByRole("alertdialog", { name: "Incoming audio call" })
    .waitFor({ timeout: 8000 });
  console.log("call ringing: passed");
  await b.getByRole("button", { name: "Accept" }).click();
  await a.getByText(/Connected/).waitFor({ timeout: 30000 });
  await b.getByText(/Connected/).waitFor({ timeout: 30000 });
  console.log("call connected: passed");
  await a.screenshot({ path: "docs/screenshots/call.png" });
  await a.getByRole("button", { name: "End" }).click();
  await a.goto("http://127.0.0.1:5173/#/call-history");
  await a.getByRole("heading", { name: nameB }).waitFor();
  console.log("call history: passed");
  await a.goto("http://127.0.0.1:5173/#/members", {
    waitUntil: "domcontentloaded",
  });
  await a.getByLabel(`Role for ${nameB}`).selectOption("street_admin");
  await b.goto("http://127.0.0.1:5173/#/settings", {
    waitUntil: "domcontentloaded",
  });
  await b
    .getByRole("link", { name: /Manage members/ })
    .waitFor({ timeout: 5000 });
  console.log("admin promotion: passed");
  await a.goto("http://127.0.0.1:5173/#/settings", {
    waitUntil: "domcontentloaded",
  });
  await a.getByRole("button", { name: "Sign out / switch account" }).click();
  await a.getByLabel("Mobile number").fill(phoneA);
  await a.getByRole("button", { name: "Send code" }).first().click();
  await a.getByText(`Hi, ${nameA.split(" ")[0]}`).waitFor({ timeout: 20000 });
  await a.getByRole("link", { name: "More", exact: true }).click();
  await a.getByRole("link", { name: "Directory", exact: true }).click();
  await a.getByText(nameB).waitFor();
  console.log("returning member login: passed");
  await a.goto("http://127.0.0.1:5173/#/settings");
  await a.getByLabel("Language").selectOption("hi");
  await a.goto("http://127.0.0.1:5173/#/");
  await a.getByText("समुदाय का अवलोकन").waitFor();
  await a.goto("http://127.0.0.1:5173/#/settings");
  await a.getByLabel("भाषा").selectOption("kn");
  await a.goto("http://127.0.0.1:5173/#/");
  await a.getByText("ಸಮುದಾಯದ ಅವಲೋಕನ").waitFor();
  await a.goto("http://127.0.0.1:5173/#/settings");
  await a.getByLabel("ಭಾಷೆ").selectOption("en");
  console.log("Hindi and Kannada interface switch: passed");
  await a.setViewportSize({ width: 1440, height: 900 });
  await a.goto("http://127.0.0.1:5173/#/");
  await a.locator(".workspace-sidebar").waitFor();
  await a.screenshot({ path: "docs/screenshots/desktop-home.png" });
  console.log("desktop workspace: passed");
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await browser.close();
}
