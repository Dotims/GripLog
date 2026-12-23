// Walks the main screens of the browser build and runs axe on each: WCAG 2.2, levels A and AA.
// A screen that cannot be reached fails too, so the walk cannot quietly get shorter.
// Usage: node scripts/accessibility-check.mjs <folder of the build> [/BasePath]
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

import { chromium } from "@playwright/test";

import { fileHost } from "./file-host.mjs";

const root = path.resolve(process.argv[2] ?? "dist");
const base = (process.argv[3] ?? "/GripLog").replace(/\/+$/, "");
const axe = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
// Tabs stay mounted behind the active one, hidden from screen readers: the same text exists twice.
const LIVE = 'xpath=//*[not(ancestor-or-self::*[@aria-hidden="true"])]';

const host = await fileHost(root, base);
const browser = await chromium.launch();
const failures = [];

try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.goto(`${host.origin}${base}/`);
  await page.getByTestId("start-workout").first().waitFor({ timeout: 120_000 });

  const shown = (locator) => locator.and(page.locator(LIVE)).filter({ visible: true }).first();
  const tab = (name) => shown(page.locator(`a[href$="/${name}"]`));
  const back = async () => {
    await page.goBack();
    await page.waitForTimeout(600);
  };

  async function screen(name, open) {
    try {
      await open?.();
      // Entering animations fade text in: colours are judged once they have settled.
      await page.waitForTimeout(1000);
      await page.evaluate(axe);
      const { violations } = await page.evaluate(
        (tags) => window.axe.run(document, { runOnly: { type: "tag", values: tags } }),
        TAGS,
      );
      console.log(`${violations.length === 0 ? "ok  " : "FAIL"} ${name}`);
      for (const violation of violations) {
        failures.push({
          screen: name,
          rule: violation.id,
          help: violation.help,
          elements: violation.nodes.slice(0, 3).map((node) => node.html.slice(0, 200)),
        });
      }
    } catch (error) {
      console.log(`FAIL ${name}`);
      failures.push({ screen: name, rule: "not reached", help: String(error).split("\n")[0] });
    }
  }

  await screen("home");
  await screen("home, friends", () => shown(page.getByRole("tab", { name: "Friends" })).click());
  await shown(page.getByRole("tab", { name: "You" })).click();

  await screen("exercises", () => tab("exercises").click());
  await screen("exercise", () =>
    shown(page.getByText("Barbell Bench Press - Medium Grip", { exact: true })).click(),
  );
  await screen("exercise, history", () =>
    shown(page.getByRole("tab", { name: "History" })).click(),
  );
  await screen("exercise, how to", () => shown(page.getByRole("tab", { name: "How to" })).click());
  await back();

  await screen("profile", () => tab("profile").click());
  await screen("goals", () => shown(page.getByText(/% there/)).click());
  await back();
  await screen("settings", () => shown(page.getByLabel("Settings")).click());
  await back();

  await screen("routines", () => tab("routines").click());
  await screen("new routine", () => shown(page.getByText("New routine", { exact: true })).click());
  await screen("exercise picker", () => shown(page.getByText(/Add exercise/)).click());
  await back();
  await back();
  await screen("routine", () => shown(page.getByText("Upper A", { exact: true })).click());
  await screen("active workout", async () => {
    await shown(page.getByRole("button", { name: /Start routine/ })).click();
    await shown(page.locator('[data-testid^="complete-"]')).click();
  });
  await screen("finish dialog", () => shown(page.getByTestId("finish-workout")).click());
  await screen("workout summary", async () => {
    const dialog = page.locator('[role="alertdialog"]').filter({ visible: true }).last();
    await dialog.getByRole("button", { name: "Finish", exact: true }).click();
    await shown(page.getByTestId("summary-done")).waitFor({ timeout: 15_000 });
  });
  await shown(page.getByTestId("summary-done")).click();
  await screen("workout", () => shown(page.getByText("Lower A", { exact: true })).click());
} finally {
  await browser.close();
  host.close();
}

if (failures.length > 0) {
  console.error(JSON.stringify(failures, null, 2).slice(0, 6000));
  process.exit(1);
}
