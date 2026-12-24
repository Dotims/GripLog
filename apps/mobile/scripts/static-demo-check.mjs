// Serves the browser build the way a plain file host would, and opens it in a real browser:
// the app has to isolate itself, open its database and show the sample training, at phone and
// desktop size. Usage: node scripts/static-demo-check.mjs <folder of the build> [/BasePath]
// Given an address instead of a folder, it asks the published copy the same questions.
import path from "node:path";

import { chromium } from "@playwright/test";

import { fileHost } from "./file-host.mjs";

const published = /^https?:/.test(process.argv[2] ?? "") ? new URL(process.argv[2]) : undefined;
const root = path.resolve(process.argv[2] ?? "dist");
const base = (published?.pathname ?? process.argv[3] ?? "/GripLog").replace(/\/+$/, "");

const host = published ? undefined : await fileHost(root, base);
const origin = published?.origin ?? host.origin;

const failures = [];
function expect(what, passed, detail) {
  console.log(`${passed ? "ok  " : "FAIL"} ${what}`);
  if (!passed) failures.push({ what, detail });
}

// A label is cut when the tab bar leaves its line less height than the text needs.
function cutTabLabels(scope) {
  return scope.getByRole("tab").evaluateAll((tabs) =>
    tabs
      .flatMap((tab) => [...tab.querySelectorAll("*")])
      .filter((node) => node.children.length === 0 && node.textContent.trim())
      .filter((node) => node.scrollHeight > node.clientHeight + 1)
      .map((node) => node.textContent),
  );
}

const browser = await chromium.launch();
try {
  // A phone: the address is the app itself.
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await phone.newPage();
  const asked = [];
  page.on("request", (request) => asked.push(request.url()));
  await page.goto(`${origin}${base}/`);
  const start = page.getByTestId("start-workout");
  await start.waitFor({ state: "visible", timeout: 120_000 }).catch(() => {});
  expect("phone: the page isolated itself", await page.evaluate(() => crossOriginIsolated));
  expect(
    "phone: the sample training is on the home screen",
    await start.isVisible(),
    await page.locator("body").innerText(),
  );

  const cutOnPhone = await cutTabLabels(page);
  expect("phone: no tab label is cut", cutOnPhone.length === 0, cutOnPhone);

  // Exercise pictures come from another site, which is why the isolation is "credentialless".
  // Reported, not required: that site being slow is no reason to hold a deployment back.
  const pictures = await page.evaluate(
    () => [...document.images].filter((image) => image.naturalWidth > 0).length,
  );
  console.log(`note ${pictures} pictures had loaded on the home screen`);

  // Without a server there is nothing to sign in to, and nothing is asked of one.
  await page.goto(`${origin}${base}/account`);
  const explained = page.getByText("This copy runs without a server");
  await explained.waitFor({ state: "visible", timeout: 60_000 }).catch(() => {});
  expect(
    "phone: the account page says there is no server",
    await explained.isVisible(),
    await page.locator("body").innerText(),
  );
  const ofAServer = asked.filter((url) => /\/(api\/auth|graphql|sync)(\/|$|\?)/.test(url));
  expect("phone: no server was asked for anything", ofAServer.length === 0, ofAServer);
  await phone.close();

  // A desktop window: the frame page, with the app inside it.
  const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const wide = await desktop.newPage();
  await wide.goto(`${origin}${base}/`);
  await wide.waitForURL(/frame\.html/, { timeout: 60_000 }).catch(() => {});
  expect(
    "desktop: a wide window lands on the frame page",
    wide.url().includes("frame.html"),
    wide.url(),
  );
  const framed = wide.frameLocator("#app").getByTestId("start-workout");
  await framed.waitFor({ state: "visible", timeout: 120_000 }).catch(() => {});
  expect("desktop: the frame page isolated itself", await wide.evaluate(() => crossOriginIsolated));
  expect(
    "desktop: the app runs inside the frame",
    await framed.isVisible(),
    await wide
      .frameLocator("#app")
      .locator("body")
      .innerText()
      .catch((error) => String(error)),
  );
  const cutInFrame = await cutTabLabels(wide.frameLocator("#app"));
  expect("desktop: no tab label is cut in the frame", cutInFrame.length === 0, cutInFrame);

  // The first tab holds the database file for as long as it is open.
  const second = await desktop.newPage();
  const errors = [];
  second.on("pageerror", (error) => errors.push(String(error)));
  await second.goto(`${origin}${base}/`);
  const secondApp = second.frameLocator("#app");
  const secondStart = secondApp.getByTestId("start-workout");
  await secondStart.waitFor({ state: "visible", timeout: 60_000 }).catch(() => {});
  expect(
    "desktop: a second tab runs next to the first",
    await secondStart.isVisible(),
    await secondApp
      .locator("body")
      .innerText()
      .catch((error) => String(error)),
  );
  await secondStart.click().catch(() => {});
  const finish = secondApp.getByTestId("finish-workout");
  await finish.waitFor({ state: "visible", timeout: 30_000 }).catch(() => {});
  expect("desktop: a workout starts in the second tab", await finish.isVisible());
  expect("desktop: the second tab reports no error", errors.length === 0, errors);
  await desktop.close();
} finally {
  await browser.close();
  host?.close();
}

if (failures.length > 0) {
  console.error(JSON.stringify(failures, null, 2).slice(0, 4000));
  process.exit(1);
}
