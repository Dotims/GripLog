// Serves the browser build the way a plain file host would, and opens it in a real browser:
// the app has to isolate itself, open its database and show the sample training, at phone and
// desktop size. Usage: node scripts/static-demo-check.mjs <folder of the build> [/BasePath]
// Given an address instead of a folder, it asks the published copy the same questions.
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";

import { chromium } from "@playwright/test";

const published = /^https?:/.test(process.argv[2] ?? "") ? new URL(process.argv[2]) : undefined;
const root = path.resolve(process.argv[2] ?? "dist");
const base = (published?.pathname ?? process.argv[3] ?? "/GripLog").replace(/\/+$/, "");

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".wasm": "application/wasm",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".ttf": "font/ttf",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
};

/** Files under the base path, 404.html for the rest, and no header beyond the type: a file host. */
const server = createServer((request, response) => {
  const { pathname } = new URL(request.url, "http://file-host");
  const inside = pathname === base || pathname.startsWith(`${base}/`);
  let file = inside ? path.join(root, decodeURIComponent(pathname.slice(base.length))) : "";
  if (file && existsSync(file) && statSync(file).isDirectory())
    file = path.join(file, "index.html");
  const found = file.startsWith(root) && existsSync(file) && statSync(file).isFile();
  const served = found ? file : path.join(root, "404.html");
  response.writeHead(found ? 200 : 404, {
    "content-type": TYPES[path.extname(served)] ?? "application/octet-stream",
  });
  createReadStream(served).pipe(response);
});
if (!published) await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const origin = published?.origin ?? `http://127.0.0.1:${server.address().port}`;

const failures = [];
function expect(what, passed, detail) {
  console.log(`${passed ? "ok  " : "FAIL"} ${what}`);
  if (!passed) failures.push({ what, detail });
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
  await desktop.close();
} finally {
  await browser.close();
  server.close();
}

if (failures.length > 0) {
  console.error(JSON.stringify(failures, null, 2).slice(0, 4000));
  process.exit(1);
}
