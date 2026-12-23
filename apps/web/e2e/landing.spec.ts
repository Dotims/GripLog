import http from "node:http";

import { demo } from "./env";
import { expect, expectNoA11yViolations, test } from "./fixtures";

/** The Location header of one request, sent with whatever Host the caller names. */
function locationOf(baseURL: string, path: string, host: string) {
  const { hostname, port } = new URL(baseURL);
  return new Promise<string | undefined>((resolve, reject) => {
    http
      .get({ hostname, port, path, headers: { Host: host } }, (response) => {
        response.resume();
        resolve(response.headers.location);
      })
      .on("error", reject);
  });
}

test("the signed-out root is the landing, isolated so the phone app can run in it", async ({
  page,
}) => {
  const failed: string[] = [];
  page.on("requestfailed", (request) => failed.push(request.url()));
  page.on("response", (response) => {
    if (response.status() >= 400) failed.push(`${response.status()} ${response.url()}`);
  });

  const response = await page.goto("/");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("A workout log");
  expect(response?.headers()["cross-origin-opener-policy"]).toBe("same-origin");
  expect(response?.headers()["cross-origin-embedder-policy"]).toBe("credentialless");
  expect(await page.evaluate(() => window.crossOriginIsolated)).toBe(true);

  // The numbers come from the seeded demo account, through the public API.
  await expect(page.getByText(/^\d+ workouts ·/)).toBeVisible();
  const poster = page.getByRole("img", { name: /^The phone app in the middle of a workout/ });
  await expect(poster).toBeVisible();
  expect(await poster.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  // Isolation must not cost the page its own fonts, scripts or pictures.
  await page.waitForLoadState("networkidle");
  expect(await page.evaluate(() => document.fonts.check("700 16px Onest"))).toBe(true);
  expect(failed).toEqual([]);
});

test("the landing passes WCAG 2.2 AA and fits a 360 px screen", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText(/^\d+ workouts ·/)).toBeVisible();
  await expectNoA11yViolations(page);

  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/");
  await expect(page.getByText(/^\d+ workouts ·/)).toBeVisible();
  await expectNoA11yViolations(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
});

test("the demo action opens the dashboard with the demo account's data", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Open the dashboard demo" }).click();

  await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText(demo.name).first()).toBeVisible();
  await expect(page.getByRole("article").first()).toBeVisible();
  await expect(page.getByText(/^This is the shared demo account\./)).toBeVisible();
  await expect(page.getByRole("table", { name: /^Best set for each exercise/ })).toBeVisible();

  // Signed in, the root is the dashboard, and that page is not isolated.
  const response = await page.reload();
  expect(response?.headers()["cross-origin-embedder-policy"]).toBeUndefined();
  await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
});

test("the landing has one address and redirects never leave the site", async ({ baseURL }) => {
  if (!baseURL) throw new Error("baseURL is not configured");
  // Behind a gateway the Host header is the gateway's own, so a Location must not repeat it.
  const host = "something-else.example";

  expect(await locationOf(baseURL, "/welcome", host)).toBe("/");
  expect(await locationOf(baseURL, "/progress?exercise=Barbell_Squat", host)).toBe(
    "/login?next=%2Fprogress%3Fexercise%3DBarbell_Squat",
  );
});
